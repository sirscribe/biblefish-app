/**
 * Scripture reference parsing.
 *
 * This runs on every model response before it reaches a user, so it has two jobs
 * that pull in opposite directions: find every reference the model wrote (in any
 * of the dozen ways people write them), and refuse to invent one that is not there.
 * When in doubt it fails closed — an unparsed reference is dropped, never guessed at.
 *
 * See docs/GUARDRAILS.md section 2.
 */

import { BOOKS, bookByOsis, findBook, SINGLE_CHAPTER_OSIS, type Book } from "./canon";

/** A contiguous span of Scripture. A single verse has start and end equal. */
export interface PassageRef {
  readonly osis: string;
  readonly book: string;
  readonly startChapter: number;
  /** Undefined means the whole chapter (e.g. "1 Corinthians 13"). */
  readonly startVerse?: number;
  readonly endChapter: number;
  readonly endVerse?: number;
}

/** A reference found in a block of text, with its position so we can rewrite it. */
export interface FoundRef {
  readonly ref: PassageRef;
  /** The text exactly as the model wrote it. */
  readonly raw: string;
  readonly start: number;
  readonly end: number;
}

export interface ParseFailure {
  readonly raw: string;
  readonly start: number;
  readonly end: number;
  readonly reason: "unknown-book" | "chapter-out-of-range" | "malformed-range";
}

export interface ParseResult {
  readonly refs: readonly FoundRef[];
  /** Things that looked like references but are not valid. These are the interesting ones. */
  readonly failures: readonly ParseFailure[];
}

/**
 * The book-name alternation, generated from the canon so it cannot drift out of
 * sync with it.
 *
 * Matching against the real vocabulary rather than a generic "capitalized word"
 * pattern fixes a bug that matters in practice: in "Read 1 Corinthians 13", a
 * generic pattern matches "Read 1" first and swallows the numeral, leaving
 * "Corinthians 13" to fail as an unknown book. Models write that phrasing
 * constantly.
 */
const BOOK_ALTERNATION: string = (() => {
  const keys = new Set<string>();
  for (const b of BOOKS) {
    keys.add(b.name);
    keys.add(b.osis);
    for (const a of b.aliases) keys.add(a);
  }
  return [...keys]
    // Longest first so "1 John" wins over "John" and "Song of Songs" over "Song".
    .sort((a, b) => b.length - a.length)
    .map((k) =>
      k
        .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
        // A leading numeral may be written with or without a space: "1 Cor", "1Cor".
        .replace(/^([123])\s+/, "$1\\s*")
        .replace(/\s+/g, "\\s+"),
    )
    .join("|");
})();

/**
 * Roman and spelled-out ordinals ("II Tim", "Second Timothy") pair with a bare
 * book stem, which never appears alone in the alias lists because "Timothy" by
 * itself is ambiguous. These stems are only valid behind an ordinal, and
 * `normalizeBookName` folds the result back to "2 tim" for lookup.
 */
const NUMBERED_STEMS = [
  "Samuel", "Sam", "Sa",
  "Kings", "Kgs", "Ki",
  "Chronicles", "Chron", "Chr", "Ch",
  "Corinthians", "Cor", "Co",
  "Thessalonians", "Thess", "Thes", "Th",
  "Timothy", "Tim", "Ti",
  "Peter", "Pet", "Pe", "Pt",
  "John", "Jhn", "Jn", "Joh", "Jo",
].join("|");

const ORDINAL_PREFIX = `(?:I{1,3}|First|Second|Third)\\s+(?:${NUMBERED_STEMS})`;

const REFERENCE_RE = new RegExp(
  `\\b((?:${ORDINAL_PREFIX})|(?:${BOOK_ALTERNATION}))\\.?` +
    `\\s*(\\d{1,3})(?:\\s*[:.]\\s*(\\d{1,3}))?` +
    `(?:\\s*[-–—]\\s*(\\d{1,3})(?:\\s*[:.]\\s*(\\d{1,3}))?)?`,
  "gi",
);

/**
 * Two-letter aliases ("is", "am", "ti", "ob") collide with ordinary English, so
 * they only count as a citation in explicit chapter:verse form. Without this,
 * "I am 3 years old" parses as Amos 3.
 */
const SHORT_ALIAS_MAX = 2;

/**
 * Catches citation-shaped text whose book is *not* in the canon — "Hezekiah
 * 3:12", "Thessalonians 4:2". These are the hallucinations we most need to
 * report rather than silently ignore, and the canon-derived matcher above will
 * never see them. The explicit chapter:verse form keeps ordinary prose out.
 */
const CITATION_SHAPED_RE =
  /\b((?:[123]\s*|I{1,3}\s+|First\s+|Second\s+|Third\s+)?[A-Z][A-Za-z]{2,}(?:\s+of\s+[A-Z][a-z]+)?)\.?\s*(\d{1,3})\s*[:.]\s*(\d{1,3})/g;

function toInt(s: string | undefined): number | undefined {
  if (s === undefined) return undefined;
  const n = Number.parseInt(s, 10);
  return Number.isNaN(n) ? undefined : n;
}

/**
 * Find every Scripture reference in a block of text.
 *
 * Handles: "John 3:16", "Jn 3:16", "1 Cor 13", "Genesis 1:1-2:3", "Psalm 23:1-6",
 * "II Timothy 2.15", "Jude 4" (single-chapter books), "Romans 8".
 */
export function parseReferences(text: string): ParseResult {
  const refs: FoundRef[] = [];
  const failures: ParseFailure[] = [];

  // An explicit exec loop rather than matchAll, because the short-alias guard
  // below has to rewind the scan position. matchAll gives no access to it.
  const scan = new RegExp(REFERENCE_RE.source, REFERENCE_RE.flags);
  for (let m = scan.exec(text); m !== null; m = scan.exec(text)) {
    const [raw, bookText, c1, v1, c2, v2] = m;
    const start = m.index;
    if (bookText === undefined) continue;

    const book = findBook(bookText);
    const span = { raw, start, end: start + raw.length };

    // The alternation is built from the canon, so a match always resolves.
    if (!book) continue;

    // "is 3", "am 9" — too collision-prone to count without a verse.
    if (bookText.replace(/[^a-z0-9]/gi, "").length <= SHORT_ALIAS_MAX && v1 === undefined) {
      /*
       * Rewind to just past the alias instead of past the whole match.
       *
       * The match swallowed the chapter number as well, and in "the verse is
       * 1 Timothy 6:10" that number is the *next* reference's ordinal. Skipping
       * the whole span left "Timothy 6:10", which is not a book on its own, so
       * the citation disappeared with no ref and no failure — the worst
       * outcome, because nothing downstream could tell it had happened.
       *
       * This is ADR-011's bug exactly, caused the second time by the canon's
       * own two-letter aliases rather than by a generic word pattern. "is" and
       * "am" sit in front of a citation constantly in ordinary English.
       *
       * lastIndex still advances strictly (bookText is at least one character),
       * so the loop cannot stall.
       */
      scan.lastIndex = start + bookText.length;
      continue;
    }

    const parsed = buildRef(book, toInt(c1), toInt(v1), toInt(c2), toInt(v2));
    if (typeof parsed === "string") {
      failures.push({ ...span, reason: parsed });
      continue;
    }
    refs.push({ ref: parsed, ...span });
  }

  // Second pass: citation-shaped text naming a book that does not exist.
  const covered = (i: number) =>
    refs.some((r) => i >= r.start && i < r.end) ||
    failures.some((f) => i >= f.start && i < f.end);

  for (const m of text.matchAll(CITATION_SHAPED_RE)) {
    const start = m.index;
    const bookText = m[1];
    if (start === undefined || bookText === undefined) continue;
    if (covered(start)) continue;
    if (findBook(bookText)) continue;

    failures.push({
      raw: m[0],
      start,
      end: start + m[0].length,
      reason: "unknown-book",
    });
  }

  failures.sort((a, b) => a.start - b.start);
  return { refs, failures };
}

function buildRef(
  book: Book,
  n1: number | undefined,
  n2: number | undefined,
  n3: number | undefined,
  n4: number | undefined,
): PassageRef | "chapter-out-of-range" | "malformed-range" {
  if (n1 === undefined) return "malformed-range";

  const isSingleChapter = SINGLE_CHAPTER_OSIS.has(book.osis);

  // In a one-chapter book, "Jude 4" means chapter 1 verse 4.
  let startChapter: number;
  let startVerse: number | undefined;
  let endChapter: number;
  let endVerse: number | undefined;

  if (isSingleChapter && n2 === undefined) {
    startChapter = 1;
    startVerse = n1;
    endChapter = 1;
    endVerse = n3 ?? n1;
  } else {
    startChapter = n1;
    startVerse = n2;
    if (n4 !== undefined) {
      // "Genesis 1:1-2:3"
      endChapter = n3 ?? n1;
      endVerse = n4;
    } else if (n3 !== undefined) {
      // "John 3:16-18" (verse range) or "Romans 5-8" (chapter range)
      if (startVerse !== undefined) {
        endChapter = startChapter;
        endVerse = n3;
      } else {
        endChapter = n3;
        endVerse = undefined;
      }
    } else {
      endChapter = startChapter;
      endVerse = startVerse;
    }
  }

  if (startChapter < 1 || startChapter > book.chapters) return "chapter-out-of-range";
  if (endChapter < 1 || endChapter > book.chapters) return "chapter-out-of-range";
  if (endChapter < startChapter) return "malformed-range";
  if (
    endChapter === startChapter &&
    startVerse !== undefined &&
    endVerse !== undefined &&
    endVerse < startVerse
  ) {
    return "malformed-range";
  }

  return {
    osis: book.osis,
    book: book.name,
    startChapter,
    startVerse,
    endChapter,
    endVerse,
  };
}

/** Canonical human-readable form: "John 3:16", "Genesis 1:1-2:3", "Romans 8". */
export function formatRef(ref: PassageRef): string {
  const { book, startChapter, startVerse, endChapter, endVerse } = ref;

  if (startVerse === undefined) {
    return endChapter === startChapter
      ? `${book} ${startChapter}`
      : `${book} ${startChapter}-${endChapter}`;
  }
  if (endChapter !== startChapter) {
    return `${book} ${startChapter}:${startVerse}-${endChapter}:${endVerse ?? ""}`;
  }
  if (endVerse !== undefined && endVerse !== startVerse) {
    return `${book} ${startChapter}:${startVerse}-${endVerse}`;
  }
  return `${book} ${startChapter}:${startVerse}`;
}

/**
 * A bible.com deep link, which opens the passage in the reader's own YouVersion
 * app. This is how we show copyrighted translations without ever touching them
 * (hard constraint 1), so a broken link here breaks the only route we have to
 * any translation but the BSB.
 *
 * The book code is USFM, which is **not** the OSIS id uppercased. That was the
 * original implementation and it shipped: LUKE.16.9 and 1TIM.6.10 both 404,
 * where LUK.16.9 and 1TI.6.10 resolve. Only 21 of the 66 ids happen to
 * coincide, so 45 of 66 books produced a dead link.
 *
 * `versionId` 3034 is the Berean Standard Bible.
 */
export function bibleComUrl(ref: PassageRef, versionId = 3034): string {
  const chapter = ref.startChapter;
  const verse = ref.startVerse !== undefined ? `.${ref.startVerse}` : "";
  // Falls back to the OSIS id only if the canon is somehow missing the code,
  // which the canon test makes impossible.
  const code = bookByOsis(ref.osis)?.usfm ?? ref.osis.toUpperCase();
  return `https://www.bible.com/bible/${versionId}/${code}.${chapter}${verse}`;
}
