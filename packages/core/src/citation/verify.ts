/**
 * The citation verifier.
 *
 * Nothing the model writes about Scripture reaches a user until it has been
 * through this. The rule it enforces is simple and absolute: the model may emit
 * *references*, and our database supplies the *words*. A quotation that does not
 * match the stored text is not a style issue, it is a defect.
 *
 * Context for why this exists: YouVersion's CEO has said publicly that the best
 * AI models misquote Scripture at least 15% of the time, and some as much as 60%.
 * That is the single biggest trust problem in this category, and it is the reason
 * this module was written before any UI.
 *
 * See docs/GUARDRAILS.md section 2 and docs/STRATEGY.md section 3.
 */

import {
  formatRef,
  parseReferences,
  type FoundRef,
  type ParseFailure,
  type PassageRef,
} from "@biblefish/bible";

/**
 * Supplies verse text. Backed by SQLite now, Postgres later, a Map in tests.
 *
 * Three outcomes rather than two. Verse-level existence lives here rather than
 * in the parser because versification varies between translations, and a verse
 * one translation omits is a different thing from a verse nobody has.
 */
export type ResolvedPassage =
  | { readonly status: "found"; readonly text: string }
  | { readonly status: "omitted"; readonly note: string }
  | { readonly status: "not-found" };

export interface TextResolver {
  getPassage(ref: PassageRef): Promise<ResolvedPassage>;
}

export type CitationStatus =
  /** Reference resolves; any quoted text matches the stored verse. */
  | "verified"
  /** Reference resolves and no text was quoted. Safe to render. */
  | "reference-only"
  /**
   * A real reference that this translation deliberately leaves empty, such as
   * Acts 8:37. Not an error and not a hallucination — the UI shows the note and
   * must NOT render any text the model attached, because nothing can verify it.
   */
  | "omitted-in-translation"
  /** The book or chapter does not exist. Almost always a hallucination. */
  | "unresolvable"
  /** The reference is real but the quoted words are not what it says. */
  | "misquoted";

export interface VerifiedCitation {
  readonly status: CitationStatus;
  readonly ref: PassageRef | null;
  readonly raw: string;
  readonly start: number;
  readonly end: number;
  /** The authoritative text from our database, when the reference resolved. */
  readonly canonicalText?: string;
  /** Explanation to show in place of text, for an omitted verse. */
  readonly note?: string;
  /** What the model claimed the verse says, when it quoted. */
  readonly quotedText?: string;
  readonly reason?: string;
}

export interface VerificationReport {
  readonly citations: readonly VerifiedCitation[];
  /** True when nothing in this response misquotes or invents Scripture. */
  readonly ok: boolean;
  readonly counts: Readonly<Record<CitationStatus, number>>;
}

/**
 * Normalize for comparison. We are checking whether the model reproduced the
 * verse faithfully, not whether it matched our punctuation byte for byte, so
 * quotation marks, whitespace and surrounding punctuation are not held against
 * it. Wording is.
 */
export function normalizeForComparison(s: string): string {
  return s
    .toLowerCase()
    .replace(/[‘’“”]/g, (c) => (c === "‘" || c === "’" ? "'" : '"'))
    .replace(/[–—]/g, "-")
    .replace(/[^a-z0-9'\- ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Find a quotation attached to a reference. Matches text in double or smart
 * quotes within `window` characters on either side — the two shapes models
 * actually produce: `"..." (John 3:16)` and `John 3:16 says, "..."`.
 */
export function findAttachedQuote(
  text: string,
  found: FoundRef,
  window = 320,
): string | undefined {
  const before = text.slice(Math.max(0, found.start - window), found.start);
  const after = text.slice(found.end, found.end + window);

  const quoteRe = /["“]([^"“”]{8,})["”]/g;

  const afterMatches = [...after.matchAll(quoteRe)];
  const first = afterMatches[0];
  if (first?.[1] !== undefined && after.slice(0, first.index ?? 0).trim().length <= 24) {
    return first[1];
  }

  const beforeMatches = [...before.matchAll(quoteRe)];
  const last = beforeMatches[beforeMatches.length - 1];
  if (last?.[1] !== undefined) {
    const tail = before.slice((last.index ?? 0) + last[0].length);
    if (tail.trim().length <= 24) return last[1];
  }

  return undefined;
}

const FAILURE_REASONS: Record<ParseFailure["reason"], string> = {
  "unknown-book": "No such book in the canon.",
  "chapter-out-of-range": "That chapter does not exist in that book.",
  "malformed-range": "The verse range is not coherent.",
};

/** Verify every Scripture citation in a block of model output. */
export async function verifyCitations(
  text: string,
  resolver: TextResolver,
): Promise<VerificationReport> {
  const { refs, failures } = parseReferences(text);
  const citations: VerifiedCitation[] = [];

  for (const failure of failures) {
    citations.push({
      status: "unresolvable",
      ref: null,
      raw: failure.raw,
      start: failure.start,
      end: failure.end,
      reason: FAILURE_REASONS[failure.reason],
    });
  }

  for (const found of refs) {
    const resolved = await resolver.getPassage(found.ref);

    if (resolved.status === "not-found") {
      citations.push({
        status: "unresolvable",
        ref: found.ref,
        raw: found.raw,
        start: found.start,
        end: found.end,
        reason: `${formatRef(found.ref)} was not found in the stored text.`,
      });
      continue;
    }

    if (resolved.status === "omitted") {
      citations.push({
        status: "omitted-in-translation",
        ref: found.ref,
        raw: found.raw,
        start: found.start,
        end: found.end,
        note: resolved.note,
        // Recorded for review only. Never rendered — see CitationStatus.
        ...(findAttachedQuote(text, found) !== undefined
          ? { quotedText: findAttachedQuote(text, found) }
          : {}),
      });
      continue;
    }

    const canonicalText = resolved.text;
    const quotedText = findAttachedQuote(text, found);
    if (quotedText === undefined) {
      citations.push({
        status: "reference-only",
        ref: found.ref,
        raw: found.raw,
        start: found.start,
        end: found.end,
        canonicalText,
      });
      continue;
    }

    const claim = normalizeForComparison(quotedText);
    const truth = normalizeForComparison(canonicalText);
    /*
     * The quote has to be contained in the stored verse. Checking the other
     * direction too — the quote contains the verse — would accept a faithful
     * quotation with a fabricated clause appended, and that clause would stay
     * on screen because a "verified" citation is not stripped. A partial quote
     * is fine. Extra words are not.
     */
    const matches = claim.length > 0 && truth.includes(claim);

    citations.push({
      status: matches ? "verified" : "misquoted",
      ref: found.ref,
      raw: found.raw,
      start: found.start,
      end: found.end,
      canonicalText,
      quotedText,
      ...(matches ? {} : { reason: `Quoted text does not match ${formatRef(found.ref)}.` }),
    });
  }

  citations.sort((a, b) => a.start - b.start);

  const counts: Record<CitationStatus, number> = {
    verified: 0,
    "reference-only": 0,
    "omitted-in-translation": 0,
    unresolvable: 0,
    misquoted: 0,
  };
  for (const c of citations) counts[c.status] += 1;

  return {
    citations,
    ok: counts.unresolvable === 0 && counts.misquoted === 0,
    counts,
  };
}

/**
 * Split text into sentence spans, keeping absolute offsets. A period inside a
 * reference ("Phil. 4:13") must not end a sentence, so a period is only a
 * boundary when it is not between two digits and not part of a short
 * abbreviation followed by a capitalised word.
 */
function sentenceSpans(text: string): { start: number; end: number }[] {
  const spans: { start: number; end: number }[] = [];
  const CLOSERS = /["')\]”’]/;
  let start = 0;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (ch !== "." && ch !== "!" && ch !== "?" && ch !== "\n") continue;

    if (ch === ".") {
      // A decimal or a chapter.verse separator: "4.13".
      if (/\d/.test(text[i - 1] ?? "") && /\d/.test(text[i + 1] ?? "")) continue;

      // An abbreviated book followed by numbers: "Tim. 2.15", "Phil. 4:13".
      const abbrev = /([A-Za-z]{1,5})$/.exec(text.slice(Math.max(0, i - 5), i));
      const ahead = /^\s*(\S)/.exec(text.slice(i + 1))?.[1] ?? "";
      if (abbrev && /^[A-Z]/.test(abbrev[1]!) && /\d/.test(ahead)) continue;
    }

    // The terminator may sit inside closing quotes or brackets: `...life."`
    let j = i + 1;
    while (j < text.length && CLOSERS.test(text[j]!)) j++;

    const after = text[j] ?? "";
    if (ch !== "\n" && after && !/\s/.test(after)) continue;

    let end = j;
    while (end < text.length && /\s/.test(text[end]!)) end++;
    spans.push({ start, end });
    start = end;
  }
  if (start < text.length) spans.push({ start, end: text.length });
  return spans;
}

/**
 * Last line of defence. When a response still fails verification after a
 * regeneration attempt, drop the whole sentence containing each failure.
 *
 * Removing only the reference token is not enough, and is actively harmful: it
 * strips "Philippians 4:13" but leaves the misquoted words behind, so a false
 * rendering of Scripture is now presented as our own prose with no citation to
 * check it against. Dropping the sentence is blunt, but it is the honest
 * behaviour — if we could not verify the claim, we do not make it.
 *
 * A response that says less is always better than one that misquotes Scripture.
 */
export function stripFailedCitations(text: string, report: VerificationReport): string {
  const bad = report.citations.filter(
    (c) => c.status === "unresolvable" || c.status === "misquoted",
  );
  if (bad.length === 0) return text;

  const kept = sentenceSpans(text).filter(
    (s) => !bad.some((c) => c.start < s.end && c.end > s.start),
  );

  return kept
    .map((s) => text.slice(s.start, s.end))
    .join("")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}
