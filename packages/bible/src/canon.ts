/**
 * The 66-book Protestant canon, with chapter counts and the abbreviations people
 * and language models actually write.
 *
 * Chapter counts let us reject structurally impossible references ("Genesis 51:1")
 * without a database round-trip. Verse-level existence is NOT validated here on
 * purpose: versification differs between translations, so the stored text is the
 * only honest source of truth. See `resolveReference` in @biblefish/core.
 */

export type Testament = "OT" | "NT";

export interface Book {
  /** Canonical 1-based position, Genesis = 1. */
  readonly id: number;
  /** Preferred display name. */
  readonly name: string;
  /** OSIS identifier, the stable key used in our database. */
  readonly osis: string;
  /**
   * USFM book code — what bible.com deep links require.
   *
   * Stored rather than derived because it is genuinely irregular: JHN for John,
   * MRK for Mark, NAM for Nahum, PHP for Philippians, SNG for Song of Songs.
   * Only 21 of the 66 coincide with the OSIS id, so uppercasing `osis` produces
   * a working link for those and a 404 for the other 45. It did exactly that in
   * production — see `bibleComUrl` in reference.ts.
   */
  readonly usfm: string;
  readonly testament: Testament;
  readonly chapters: number;
  /** Lowercase alternates, without punctuation. `name` is matched automatically. */
  readonly aliases: readonly string[];
}

export const BOOKS: readonly Book[] = [
  { id: 1, name: "Genesis", osis: "Gen", usfm: "GEN", testament: "OT", chapters: 50, aliases: ["gen", "ge", "gn"] },
  { id: 2, name: "Exodus", osis: "Exod", usfm: "EXO", testament: "OT", chapters: 40, aliases: ["exod", "exo", "ex"] },
  { id: 3, name: "Leviticus", osis: "Lev", usfm: "LEV", testament: "OT", chapters: 27, aliases: ["lev", "le", "lv"] },
  { id: 4, name: "Numbers", osis: "Num", usfm: "NUM", testament: "OT", chapters: 36, aliases: ["num", "nu", "nm", "nb"] },
  { id: 5, name: "Deuteronomy", osis: "Deut", usfm: "DEU", testament: "OT", chapters: 34, aliases: ["deut", "deu", "dt"] },
  { id: 6, name: "Joshua", osis: "Josh", usfm: "JOS", testament: "OT", chapters: 24, aliases: ["josh", "jos", "jsh"] },
  { id: 7, name: "Judges", osis: "Judg", usfm: "JDG", testament: "OT", chapters: 21, aliases: ["judg", "jdg", "jg", "jdgs"] },
  { id: 8, name: "Ruth", osis: "Ruth", usfm: "RUT", testament: "OT", chapters: 4, aliases: ["rth", "ru"] },
  { id: 9, name: "1 Samuel", osis: "1Sam", usfm: "1SA", testament: "OT", chapters: 31, aliases: ["1 sam", "1sam", "1 sa", "1sa", "i samuel", "first samuel"] },
  { id: 10, name: "2 Samuel", osis: "2Sam", usfm: "2SA", testament: "OT", chapters: 24, aliases: ["2 sam", "2sam", "2 sa", "2sa", "ii samuel", "second samuel"] },
  { id: 11, name: "1 Kings", osis: "1Kgs", usfm: "1KI", testament: "OT", chapters: 22, aliases: ["1 kgs", "1kgs", "1 ki", "1ki", "i kings", "first kings"] },
  { id: 12, name: "2 Kings", osis: "2Kgs", usfm: "2KI", testament: "OT", chapters: 25, aliases: ["2 kgs", "2kgs", "2 ki", "2ki", "ii kings", "second kings"] },
  { id: 13, name: "1 Chronicles", osis: "1Chr", usfm: "1CH", testament: "OT", chapters: 29, aliases: ["1 chr", "1chr", "1 ch", "1ch", "i chronicles", "first chronicles"] },
  { id: 14, name: "2 Chronicles", osis: "2Chr", usfm: "2CH", testament: "OT", chapters: 36, aliases: ["2 chr", "2chr", "2 ch", "2ch", "ii chronicles", "second chronicles"] },
  { id: 15, name: "Ezra", osis: "Ezra", usfm: "EZR", testament: "OT", chapters: 10, aliases: ["ezr"] },
  { id: 16, name: "Nehemiah", osis: "Neh", usfm: "NEH", testament: "OT", chapters: 13, aliases: ["neh", "ne"] },
  { id: 17, name: "Esther", osis: "Esth", usfm: "EST", testament: "OT", chapters: 10, aliases: ["esth", "est", "es"] },
  { id: 18, name: "Job", osis: "Job", usfm: "JOB", testament: "OT", chapters: 42, aliases: ["jb"] },
  { id: 19, name: "Psalms", osis: "Ps", usfm: "PSA", testament: "OT", chapters: 150, aliases: ["psalm", "ps", "psa", "pss", "psalms"] },
  { id: 20, name: "Proverbs", osis: "Prov", usfm: "PRO", testament: "OT", chapters: 31, aliases: ["prov", "pro", "pr", "prv"] },
  { id: 21, name: "Ecclesiastes", osis: "Eccl", usfm: "ECC", testament: "OT", chapters: 12, aliases: ["eccl", "ecc", "ec", "qoheleth"] },
  { id: 22, name: "Song of Songs", osis: "Song", usfm: "SNG", testament: "OT", chapters: 8, aliases: ["song", "song of solomon", "sos", "canticles", "cant", "ss"] },
  { id: 23, name: "Isaiah", osis: "Isa", usfm: "ISA", testament: "OT", chapters: 66, aliases: ["isa", "is"] },
  { id: 24, name: "Jeremiah", osis: "Jer", usfm: "JER", testament: "OT", chapters: 52, aliases: ["jer", "je", "jr"] },
  { id: 25, name: "Lamentations", osis: "Lam", usfm: "LAM", testament: "OT", chapters: 5, aliases: ["lam", "la"] },
  { id: 26, name: "Ezekiel", osis: "Ezek", usfm: "EZK", testament: "OT", chapters: 48, aliases: ["ezek", "eze", "ezk"] },
  { id: 27, name: "Daniel", osis: "Dan", usfm: "DAN", testament: "OT", chapters: 12, aliases: ["dan", "da", "dn"] },
  { id: 28, name: "Hosea", osis: "Hos", usfm: "HOS", testament: "OT", chapters: 14, aliases: ["hos", "ho"] },
  { id: 29, name: "Joel", osis: "Joel", usfm: "JOL", testament: "OT", chapters: 3, aliases: ["jol", "jl"] },
  { id: 30, name: "Amos", osis: "Amos", usfm: "AMO", testament: "OT", chapters: 9, aliases: ["am"] },
  { id: 31, name: "Obadiah", osis: "Obad", usfm: "OBA", testament: "OT", chapters: 1, aliases: ["obad", "oba", "ob"] },
  { id: 32, name: "Jonah", osis: "Jonah", usfm: "JON", testament: "OT", chapters: 4, aliases: ["jon", "jnh"] },
  { id: 33, name: "Micah", osis: "Mic", usfm: "MIC", testament: "OT", chapters: 7, aliases: ["mic", "mc"] },
  { id: 34, name: "Nahum", osis: "Nah", usfm: "NAM", testament: "OT", chapters: 3, aliases: ["nah", "na"] },
  { id: 35, name: "Habakkuk", osis: "Hab", usfm: "HAB", testament: "OT", chapters: 3, aliases: ["hab", "hb"] },
  { id: 36, name: "Zephaniah", osis: "Zeph", usfm: "ZEP", testament: "OT", chapters: 3, aliases: ["zeph", "zep", "zp"] },
  { id: 37, name: "Haggai", osis: "Hag", usfm: "HAG", testament: "OT", chapters: 2, aliases: ["hag", "hg"] },
  { id: 38, name: "Zechariah", osis: "Zech", usfm: "ZEC", testament: "OT", chapters: 14, aliases: ["zech", "zec", "zc"] },
  { id: 39, name: "Malachi", osis: "Mal", usfm: "MAL", testament: "OT", chapters: 4, aliases: ["mal", "ml"] },
  { id: 40, name: "Matthew", osis: "Matt", usfm: "MAT", testament: "NT", chapters: 28, aliases: ["matt", "mat", "mt"] },
  { id: 41, name: "Mark", osis: "Mark", usfm: "MRK", testament: "NT", chapters: 16, aliases: ["mrk", "mk", "mr"] },
  { id: 42, name: "Luke", osis: "Luke", usfm: "LUK", testament: "NT", chapters: 24, aliases: ["luk", "lk"] },
  { id: 43, name: "John", osis: "John", usfm: "JHN", testament: "NT", chapters: 21, aliases: ["joh", "jhn", "jn"] },
  { id: 44, name: "Acts", osis: "Acts", usfm: "ACT", testament: "NT", chapters: 28, aliases: ["act", "ac", "acts of the apostles"] },
  { id: 45, name: "Romans", osis: "Rom", usfm: "ROM", testament: "NT", chapters: 16, aliases: ["rom", "ro", "rm"] },
  { id: 46, name: "1 Corinthians", osis: "1Cor", usfm: "1CO", testament: "NT", chapters: 16, aliases: ["1 cor", "1cor", "1 co", "1co", "i corinthians", "first corinthians"] },
  { id: 47, name: "2 Corinthians", osis: "2Cor", usfm: "2CO", testament: "NT", chapters: 13, aliases: ["2 cor", "2cor", "2 co", "2co", "ii corinthians", "second corinthians"] },
  { id: 48, name: "Galatians", osis: "Gal", usfm: "GAL", testament: "NT", chapters: 6, aliases: ["gal", "ga"] },
  { id: 49, name: "Ephesians", osis: "Eph", usfm: "EPH", testament: "NT", chapters: 6, aliases: ["eph", "ephes"] },
  { id: 50, name: "Philippians", osis: "Phil", usfm: "PHP", testament: "NT", chapters: 4, aliases: ["phil", "php", "pp"] },
  { id: 51, name: "Colossians", osis: "Col", usfm: "COL", testament: "NT", chapters: 4, aliases: ["col", "co"] },
  { id: 52, name: "1 Thessalonians", osis: "1Thess", usfm: "1TH", testament: "NT", chapters: 5, aliases: ["1 thess", "1thess", "1 th", "1th", "i thessalonians", "first thessalonians"] },
  { id: 53, name: "2 Thessalonians", osis: "2Thess", usfm: "2TH", testament: "NT", chapters: 3, aliases: ["2 thess", "2thess", "2 th", "2th", "ii thessalonians", "second thessalonians"] },
  { id: 54, name: "1 Timothy", osis: "1Tim", usfm: "1TI", testament: "NT", chapters: 6, aliases: ["1 tim", "1tim", "1 ti", "1ti", "i timothy", "first timothy"] },
  { id: 55, name: "2 Timothy", osis: "2Tim", usfm: "2TI", testament: "NT", chapters: 4, aliases: ["2 tim", "2tim", "2 ti", "2ti", "ii timothy", "second timothy"] },
  { id: 56, name: "Titus", osis: "Titus", usfm: "TIT", testament: "NT", chapters: 3, aliases: ["tit", "ti"] },
  { id: 57, name: "Philemon", osis: "Phlm", usfm: "PHM", testament: "NT", chapters: 1, aliases: ["phlm", "phm", "pm", "philem"] },
  { id: 58, name: "Hebrews", osis: "Heb", usfm: "HEB", testament: "NT", chapters: 13, aliases: ["heb", "hb"] },
  { id: 59, name: "James", osis: "Jas", usfm: "JAS", testament: "NT", chapters: 5, aliases: ["jas", "jm"] },
  { id: 60, name: "1 Peter", osis: "1Pet", usfm: "1PE", testament: "NT", chapters: 5, aliases: ["1 pet", "1pet", "1 pe", "1pe", "1 pt", "i peter", "first peter"] },
  { id: 61, name: "2 Peter", osis: "2Pet", usfm: "2PE", testament: "NT", chapters: 3, aliases: ["2 pet", "2pet", "2 pe", "2pe", "2 pt", "ii peter", "second peter"] },
  { id: 62, name: "1 John", osis: "1John", usfm: "1JN", testament: "NT", chapters: 5, aliases: ["1 jn", "1jn", "1 jo", "1jo", "1 joh", "i john", "first john"] },
  { id: 63, name: "2 John", osis: "2John", usfm: "2JN", testament: "NT", chapters: 1, aliases: ["2 jn", "2jn", "2 jo", "2jo", "2 joh", "ii john", "second john"] },
  { id: 64, name: "3 John", osis: "3John", usfm: "3JN", testament: "NT", chapters: 1, aliases: ["3 jn", "3jn", "3 jo", "3jo", "3 joh", "iii john", "third john"] },
  { id: 65, name: "Jude", osis: "Jude", usfm: "JUD", testament: "NT", chapters: 1, aliases: ["jud", "jd"] },
  { id: 66, name: "Revelation", osis: "Rev", usfm: "REV", testament: "NT", chapters: 22, aliases: ["rev", "re", "the revelation", "revelation of john", "apocalypse"] },
];

/** Books with exactly one chapter, where "Jude 4" means verse 4, not chapter 4. */
export const SINGLE_CHAPTER_OSIS: ReadonlySet<string> = new Set(
  BOOKS.filter((b) => b.chapters === 1).map((b) => b.osis),
);

/**
 * Normalize a book name for lookup: lowercase, strip punctuation, collapse
 * whitespace, and turn Roman/ordinal prefixes into digits so that
 * "II Cor.", "Second Corinthians" and "2cor" all converge.
 */
export function normalizeBookName(raw: string): string {
  let s = raw.toLowerCase().trim();
  s = s.replace(/[.’']/g, "");
  s = s.replace(/\s+/g, " ");
  s = s.replace(/^(i{1,3})\s+/, (_m, r: string) => `${r.length} `);
  s = s.replace(/^(first|1st)\s+/, "1 ");
  s = s.replace(/^(second|2nd)\s+/, "2 ");
  s = s.replace(/^(third|3rd)\s+/, "3 ");
  s = s.replace(/^([123])\s*/, "$1 ");
  return s.trim();
}

const LOOKUP: ReadonlyMap<string, Book> = (() => {
  const m = new Map<string, Book>();
  for (const book of BOOKS) {
    const keys = [book.name, book.osis, ...book.aliases];
    for (const key of keys) {
      const norm = normalizeBookName(key);
      if (!m.has(norm)) m.set(norm, book);
    }
  }
  return m;
})();

/** Resolve a written book name to a canonical Book, or undefined if it is not in the canon. */
export function findBook(raw: string): Book | undefined {
  return LOOKUP.get(normalizeBookName(raw));
}

export function bookByOsis(osis: string): Book | undefined {
  return BOOKS.find((b) => b.osis.toLowerCase() === osis.toLowerCase());
}
