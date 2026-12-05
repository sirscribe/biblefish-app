import { describe, expect, it } from "vitest";
import { BOOKS, findBook, normalizeBookName } from "./canon";
import { bibleComUrl, formatRef, parseReferences } from "./reference";

const one = (text: string) => {
  const { refs } = parseReferences(text);
  expect(refs).toHaveLength(1);
  return refs[0]!.ref;
};

describe("normalizeBookName", () => {
  it("collapses the ways people write numbered books", () => {
    for (const v of ["1 Corinthians", "1Corinthians", "I Corinthians", "First Corinthians"]) {
      expect(findBook(v)?.osis).toBe("1Cor");
    }
  });

  it("ignores punctuation and case", () => {
    expect(normalizeBookName("  Matt.  ")).toBe("matt");
    expect(findBook("mt")?.name).toBe("Matthew");
    expect(findBook("SONG OF SOLOMON")?.osis).toBe("Song");
  });

  it("rejects books that are not in the canon", () => {
    expect(findBook("Hezekiah")).toBeUndefined();
    expect(findBook("Maccabees")).toBeUndefined();
  });
});

describe("parseReferences", () => {
  it("parses a single verse", () => {
    expect(one("As John 3:16 says,")).toMatchObject({
      osis: "John",
      startChapter: 3,
      startVerse: 16,
      endVerse: 16,
    });
  });

  it("parses a whole chapter", () => {
    expect(one("Read 1 Corinthians 13 today.")).toMatchObject({
      osis: "1Cor",
      startChapter: 13,
      startVerse: undefined,
    });
  });

  it("parses a verse range", () => {
    expect(one("Psalm 23:1-6")).toMatchObject({
      osis: "Ps",
      startChapter: 23,
      startVerse: 1,
      endChapter: 23,
      endVerse: 6,
    });
  });

  it("parses a cross-chapter range", () => {
    expect(one("Genesis 1:1-2:3")).toMatchObject({
      startChapter: 1,
      startVerse: 1,
      endChapter: 2,
      endVerse: 3,
    });
  });

  it("parses a chapter range", () => {
    expect(one("Romans 5-8 is the heart of it")).toMatchObject({
      startChapter: 5,
      startVerse: undefined,
      endChapter: 8,
    });
  });

  it("treats a bare number in a one-chapter book as a verse", () => {
    expect(one("Jude 4 warns about this")).toMatchObject({
      osis: "Jude",
      startChapter: 1,
      startVerse: 4,
    });
    expect(one("3 John 2")).toMatchObject({ osis: "3John", startChapter: 1, startVerse: 2 });
  });

  it("accepts abbreviations and a period separator", () => {
    expect(one("II Tim. 2.15")).toMatchObject({ osis: "2Tim", startChapter: 2, startVerse: 15 });
    expect(one("Jn 3:16")).toMatchObject({ osis: "John" });
  });

  it("accepts en and em dashes in ranges", () => {
    expect(one("Matthew 5:3–12")).toMatchObject({ startVerse: 3, endVerse: 12 });
  });

  it("finds several references in one block", () => {
    const { refs } = parseReferences("Compare Exodus 16:4 with John 6:35 and Revelation 2:17.");
    expect(refs.map((r) => r.ref.osis)).toEqual(["Exod", "John", "Rev"]);
  });

  it("records positions so the text can be rewritten", () => {
    const text = "See John 3:16 here.";
    const { refs } = parseReferences(text);
    expect(text.slice(refs[0]!.start, refs[0]!.end)).toBe("John 3:16");
  });
});

describe("parseReferences: hostile input", () => {
  it("flags an invented book", () => {
    const { refs, failures } = parseReferences("As Hezekiah 3:12 tells us");
    expect(refs).toHaveLength(0);
    expect(failures[0]?.reason).toBe("unknown-book");
  });

  it("flags a chapter beyond the end of the book", () => {
    const { failures } = parseReferences("Genesis 51:1 says");
    expect(failures[0]?.reason).toBe("chapter-out-of-range");
    expect(parseReferences("Jude 2:1").failures[0]?.reason).toBe("chapter-out-of-range");
  });

  it("flags a backwards range", () => {
    expect(parseReferences("John 3:20-10").failures[0]?.reason).toBe("malformed-range");
  });

  it("does not invent references from ordinary prose", () => {
    const { refs } = parseReferences("In Chapter 3 we saw Table 2 and Figure 14.");
    expect(refs).toHaveLength(0);
  });

  it("does not treat a bare book name as a reference", () => {
    expect(parseReferences("The book of Ruth is short.").refs).toHaveLength(0);
  });

  // Regression: a generic "capitalized word + number" matcher grabs "Read 1"
  // first and swallows the numeral, leaving "Corinthians 13" to fail as an
  // unknown book. Models write this phrasing constantly.
  it("does not let a preceding word swallow a book numeral", () => {
    for (const text of [
      "Read 1 Corinthians 13 today.",
      "See 2 Samuel 12:7 for that.",
      "In 1 John 4:8 we find it.",
      "Consider 2 Timothy 3:16.",
    ]) {
      const { refs, failures } = parseReferences(text);
      expect(refs, text).toHaveLength(1);
      expect(failures, text).toHaveLength(0);
    }
  });

  // Regression: two-letter aliases collide with ordinary English.
  it("does not read short aliases out of ordinary prose", () => {
    for (const text of [
      "I am 3 years old.",
      "This is 2 of the same.",
      "We got 4 in total.",
    ]) {
      expect(parseReferences(text).refs, text).toHaveLength(0);
    }
  });

  it("still accepts a short alias in explicit chapter:verse form", () => {
    expect(one("Am 3:7")).toMatchObject({ osis: "Amos", startChapter: 3, startVerse: 7 });
  });

  // Regression: the same swallowed-numeral bug as above, but caused by a
  // rejected two-letter alias rather than by an ordinary word. "is" is Isaiah,
  // so "…is 1 Timothy 6:10" matched "is 1", was correctly rejected for having
  // no verse, and consumed the "1" on its way out. What remained was
  // "Timothy 6:10", which is not a book — so the citation vanished silently,
  // with nothing in refs and nothing in failures. Found in a real turn.
  it("does not let a rejected short alias swallow a book numeral", () => {
    for (const [text, expected] of [
      ["The line everyone half-remembers is 1 Timothy 6:10.", "1 Timothy 6:10"],
      ["The verse is 2 Corinthians 12:9, not the other one.", "2 Corinthians 12:9"],
      ["what I am 1 Peter 5:7 getting at", "1 Peter 5:7"],
      ["It is 1 John 4:8 that says it.", "1 John 4:8"],
      ["This is 3 John 1:4 in full.", "3 John 1:4"],
    ] as const) {
      const { refs, failures } = parseReferences(text);
      expect(refs, text).toHaveLength(1);
      expect(formatRef(refs[0]!.ref), text).toBe(expected);
      expect(failures, text).toHaveLength(0);
    }
  });

  // The rewind must not resurrect the collisions the guard exists to prevent.
  it("still rejects a short alias when the numeral is not a book ordinal", () => {
    for (const text of ["I am 3 years old.", "This is 2 of the same.", "We got 4 in total."]) {
      const { refs, failures } = parseReferences(text);
      expect(refs, text).toHaveLength(0);
      expect(failures, text).toHaveLength(0);
    }
  });
});

describe("formatRef", () => {
  const fmt = (s: string) => formatRef(one(s));

  it("round-trips to a canonical form", () => {
    expect(fmt("jn 3:16")).toBe("John 3:16");
    expect(fmt("1cor 13")).toBe("1 Corinthians 13");
    expect(fmt("Ps 23:1-6")).toBe("Psalms 23:1-6");
    expect(fmt("Gen 1:1-2:3")).toBe("Genesis 1:1-2:3");
    expect(fmt("Romans 5-8")).toBe("Romans 5-8");
  });
});

describe("bibleComUrl", () => {
  /*
   * Regression: this test used to assert JOHN.3.16 and 1COR.13, which is what
   * uppercasing the OSIS id produces and what bible.com answers with a 404.
   * The test encoded the bug, so the suite was green while 45 of the 66 books
   * produced a dead link. The expected values below were checked
   * against the live site, not derived from the same table they verify.
   */
  it("uses the USFM book code, not the OSIS id", () => {
    expect(bibleComUrl(one("John 3:16"))).toBe("https://www.bible.com/bible/3034/JHN.3.16");
    expect(bibleComUrl(one("1 Cor 13"))).toBe("https://www.bible.com/bible/3034/1CO.13");
    expect(bibleComUrl(one("Luke 16:9"))).toBe("https://www.bible.com/bible/3034/LUK.16.9");
    expect(bibleComUrl(one("1 Timothy 6:10"))).toBe("https://www.bible.com/bible/3034/1TI.6.10");
    expect(bibleComUrl(one("Mark 1:1"))).toBe("https://www.bible.com/bible/3034/MRK.1.1");
    expect(bibleComUrl(one("Nahum 1:7"))).toBe("https://www.bible.com/bible/3034/NAM.1.7");
    expect(bibleComUrl(one("Philippians 4:6"))).toBe("https://www.bible.com/bible/3034/PHP.4.6");
    expect(bibleComUrl(one("Song of Songs 2:1"))).toBe("https://www.bible.com/bible/3034/SNG.2.1");
    expect(bibleComUrl(one("Psalm 23:1"))).toBe("https://www.bible.com/bible/3034/PSA.23.1");
  });

  it("never falls back to the OSIS id", () => {
    // The fallback in bibleComUrl exists so a missing code cannot throw at a
    // reader. This asserts it is unreachable: every book carries a USFM code,
    // all 66 are distinct, and each is a 3-letter code or a digit plus two.
    const codes = new Set<string>();
    for (const b of BOOKS) {
      expect(b.usfm, b.name).toMatch(/^[123]?[A-Z]{2,3}$/);
      expect(b.usfm.length, b.name).toBe(3);
      codes.add(b.usfm);
    }
    expect(codes.size).toBe(66);
  });
});
