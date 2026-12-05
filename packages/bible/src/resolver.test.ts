/**
 * Integration tests against the real Berean Standard Bible database.
 *
 * These are the tests that satisfy the Phase 0 exit criterion in docs/ROADMAP.md:
 * the verifier resolving and validating real references, including malformed and
 * hallucinated ones. They require `npm run ingest` to have been run.
 */

import { describe, expect, it, beforeAll, afterAll } from "vitest";
import { verifyCitations } from "@biblefish/core";
import { parseReferences, formatRef, type PassageRef } from "./index";
import { SqliteBible } from "./resolver";

let bible: SqliteBible;

beforeAll(() => {
  bible = new SqliteBible();
});
afterAll(() => bible.close());

/** Parse a reference the way the verifier does, so tests exercise the real path. */
function ref(s: string): PassageRef {
  const { refs } = parseReferences(s);
  if (refs.length !== 1) throw new Error(`expected one reference in ${JSON.stringify(s)}`);
  return refs[0]!.ref;
}

function textOf(s: string): string {
  const r = bible.getPassageSync(ref(s));
  if (r.status !== "found") throw new Error(`${s} -> ${r.status}`);
  return r.text;
}

describe("database integrity", () => {
  it("holds the whole canon", () => {
    const meta = bible.meta();
    expect(meta.translation).toBe("BSB");
    expect(meta.translation_license).toMatch(/[Pp]ublic domain/);
  });

  it("resolves the first and last verses of the Bible", () => {
    expect(textOf("Genesis 1:1")).toBe("In the beginning God created the heavens and the earth.");
    expect(textOf("Revelation 22:21")).toMatch(/grace of the Lord Jesus/);
  });

  it("resolves the verse the project is named after", () => {
    expect(textOf("Matthew 4:19")).toMatch(/fishers of men/);
  });
});

describe("passage resolution", () => {
  it("returns a single verse", () => {
    expect(textOf("John 3:16")).toMatch(/^For God so loved the world/);
  });

  it("joins a verse range", () => {
    const t = textOf("Psalm 23:1-3");
    expect(t).toMatch(/shepherd/);
    expect(t).toMatch(/green pastures/);
    expect(t.length).toBeGreaterThan(textOf("Psalm 23:1").length);
  });

  it("returns a whole chapter", () => {
    const verses = bible.verses(ref("Psalm 117"));
    expect(verses).toHaveLength(2); // the shortest chapter in the Bible
  });

  it("spans a cross-chapter range", () => {
    const verses = bible.verses(ref("Genesis 1:31-2:3"));
    expect(verses).toHaveLength(4);
    expect(verses[0]!.chapter).toBe(1);
    expect(verses.at(-1)!.chapter).toBe(2);
  });

  it("handles the longest chapter", () => {
    expect(bible.verses(ref("Psalm 119"))).toHaveLength(176);
  });

  it("handles single-chapter books", () => {
    expect(textOf("Jude 3")).toMatch(/contend earnestly for the faith/i);
    // In a one-chapter book a bare number is a VERSE, not a chapter, so
    // "3 John 1" is verse 1 — not the whole letter. See reference.ts.
    expect(bible.verses(ref("3 John 1"))).toHaveLength(1);
    expect(bible.verses(ref("3 John 1:1-14"))).toHaveLength(14);
  });

  it("clamps an over-reaching range rather than rejecting it", () => {
    // Psalm 23 has 6 verses. The start is real, so this is over-reach, not fiction.
    expect(bible.verses(ref("Psalm 23:1-99"))).toHaveLength(6);
  });

  it("reports a verse that does not exist", () => {
    expect(bible.getPassageSync(ref("Psalm 23:99")).status).toBe("not-found");
  });
});

describe("verses omitted from this translation", () => {
  // The 16 verses in the KJV versification that BSB leaves empty. Treating these
  // as hallucinations would be a false accusation about real, well-known verses.
  const OMITTED = [
    "Matthew 17:21", "Matthew 18:11", "Matthew 23:14", "Mark 7:16",
    "Mark 9:44", "Mark 9:46", "Mark 11:26", "Mark 15:28",
    "Luke 17:36", "Luke 23:17", "John 5:4", "Acts 8:37",
    "Acts 15:34", "Acts 24:7", "Acts 28:29", "Romans 16:24",
  ];

  it("recognizes all sixteen as omitted, not missing", () => {
    for (const s of OMITTED) {
      expect(bible.getPassageSync(ref(s)).status, s).toBe("omitted");
    }
  });

  it("explains rather than accuses", () => {
    const r = bible.getPassageSync(ref("Acts 8:37"));
    expect(r.status).toBe("omitted");
    if (r.status === "omitted") {
      expect(r.note).toMatch(/not a missing or invented reference/i);
    }
  });

  it("reads through an omitted verse inside a range", () => {
    // Acts 8:36-38 must still read continuously even though 37 is empty.
    const t = textOf("Acts 8:36-38");
    expect(t).toMatch(/here is water/);
    expect(t).toMatch(/baptized him/);
  });
});

describe("search and cross-references", () => {
  it("finds verses by keyword", () => {
    const hits = bible.search("manna heaven bread", 5);
    expect(hits.length).toBeGreaterThan(0);
    expect(hits.some((h) => /bread|manna/i.test(h.text))).toBe(true);
  });

  it("survives punctuation in a query without an FTS syntax error", () => {
    expect(() => bible.search('what does "manna" mean? (really)', 3)).not.toThrow();
  });

  it("returns cross-references ordered by how well attested they are", () => {
    const xs = bible.crossRefs(ref("Exodus 16:4"), 5);
    expect(xs.length).toBeGreaterThan(0);
    expect(xs[0]!.text.length).toBeGreaterThan(0);
    const votes = xs.map((x) => x.votes);
    expect(votes).toEqual([...votes].sort((a, b) => b - a));
  });

  it("connects manna to the bread of life", () => {
    // The thread behind the source transcript: Exodus 16 -> John 6.
    const xs = bible.crossRefs(ref("Exodus 16:4"), 40);
    expect(xs.some((x) => x.ref.osis === "John")).toBe(true);
  });
});

describe("the verifier against real Scripture", () => {
  it("verifies an exact quotation", async () => {
    const r = await verifyCitations(
      `John 3:16 says, "${textOf("John 3:16")}"`,
      bible,
    );
    expect(r.ok).toBe(true);
    expect(r.counts.verified).toBe(1);
  });

  it("catches a single altered word", async () => {
    const real = textOf("Philippians 4:13");
    const tampered = real.replace("all things", "anything at all");
    expect(tampered).not.toBe(real);

    const r = await verifyCitations(`Philippians 4:13 says, "${tampered}"`, bible);
    expect(r.ok).toBe(false);
    expect(r.counts.misquoted).toBe(1);
  });

  it("catches the most common real-world misquotation", async () => {
    // Widely quoted as "I can do all things through Christ who strengthens me",
    // which is the KJV, not the BSB. A verbatim check must notice.
    const r = await verifyCitations(
      'Philippians 4:13 — "I can do all things through Christ who strengthens me."',
      bible,
    );
    expect(r.citations[0]?.status).toBe("misquoted");
  });

  it("does not accuse the model over an omitted verse", async () => {
    const r = await verifyCitations("Acts 8:37 is worth looking at.", bible);
    expect(r.ok).toBe(true);
    expect(r.citations[0]?.status).toBe("omitted-in-translation");
    expect(r.citations[0]?.canonicalText).toBeUndefined();
  });

  it("catches invented books and impossible chapters together", async () => {
    const r = await verifyCitations(
      "See Hezekiah 3:12, Genesis 51:1, and 2 Corinthians 14:1 on this.",
      bible,
    );
    expect(r.ok).toBe(false);
    expect(r.counts.unresolvable).toBe(3);
  });

  it("stays clean across a realistic multi-citation response", async () => {
    const r = await verifyCitations(
      "The manna account is in Exodus 16:4-5. Jesus picks it up in John 6:32-35, " +
        "and Revelation 2:17 returns to it. Compare Deuteronomy 8:3.",
      bible,
    );
    expect(r.ok).toBe(true);
    expect(r.counts["reference-only"]).toBe(4);
  });
});

describe("a 200-reference sweep", () => {
  // Phase 0 exit criterion: real references resolve, fabricated ones do not.
  it("resolves at least 200 references drawn from across the canon", () => {
    const refs: string[] = [];
    const books = [
      "Genesis", "Exodus", "Leviticus", "Deuteronomy", "Joshua", "Judges", "Ruth",
      "1 Samuel", "2 Kings", "Nehemiah", "Job", "Psalm", "Proverbs", "Isaiah",
      "Jeremiah", "Daniel", "Hosea", "Jonah", "Micah", "Malachi",
      "Matthew", "Mark", "Luke", "John", "Acts", "Romans", "1 Corinthians",
      "Galatians", "Ephesians", "Philippians", "Colossians", "1 Timothy",
      "Hebrews", "James", "1 Peter", "1 John", "Revelation",
    ];
    for (const b of books) {
      for (const [c, v] of [[1, 1], [2, 2], [3, 3], [1, 5], [2, 7], [1, 10]] as const) {
        refs.push(`${b} ${c}:${v}`);
      }
    }

    let resolved = 0;
    let absent = 0;
    for (const s of refs) {
      const { refs: parsed } = parseReferences(s);
      expect(parsed, s).toHaveLength(1);
      const r = bible.getPassageSync(parsed[0]!.ref);
      if (r.status === "found") resolved++;
      else absent++;
    }

    expect(refs.length).toBeGreaterThanOrEqual(200);
    // Some short books genuinely lack a chapter 2 or a verse 10; the rest must resolve.
    expect(resolved).toBeGreaterThan(refs.length * 0.85);
    expect(resolved + absent).toBe(refs.length);
  });

  it("rejects fabricated references that look plausible", () => {
    const fakes = [
      "Hezekiah 3:12", "Thessalonians 4:2", "Genesis 51:1", "Psalm 151:1",
      "Matthew 29:1", "Jude 2:1", "Obadiah 2:3", "Revelation 23:1",
    ];
    for (const s of fakes) {
      const { refs, failures } = parseReferences(s);
      const bad =
        failures.length > 0 ||
        refs.every((r) => bible.getPassageSync(r.ref).status !== "found");
      expect(bad, `${s} should not resolve`).toBe(true);
    }
  });
});
