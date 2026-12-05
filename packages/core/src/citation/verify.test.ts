import { formatRef, type PassageRef } from "@biblefish/bible";
import { describe, expect, it } from "vitest";
import {
  normalizeForComparison,
  stripFailedCitations,
  verifyCitations,
  type TextResolver,
} from "./verify";

/**
 * Stand-in for the BSB tables. Text is the Berean Standard Bible, which is
 * public domain (CC0) — see docs/BIBLE-TEXT.md. Never put a copyrighted
 * translation in a test fixture.
 */
const BSB: Record<string, string> = {
  "John 3:16":
    "For God so loved the world that He gave His one and only Son, that everyone who believes in Him shall not perish but have eternal life.",
  "Exodus 16:4":
    "Then the LORD said to Moses, “Behold, I will rain down bread from heaven for you.”",
  "Philippians 4:13": "I can do all things through Christ who gives me strength.",
  "Psalms 23:1": "The LORD is my shepherd; I shall not want.",
  "Matthew 4:19": "“Come, follow Me,” Jesus said, “and I will make you fishers of men.”",
};

const OMITTED = new Set(["Acts 8:37", "Matthew 17:21"]);

const resolver: TextResolver = {
  async getPassage(ref: PassageRef) {
    const key = formatRef(ref);
    if (OMITTED.has(key)) return { status: "omitted", note: `${key} — omitted here.` };
    const text = BSB[key];
    return text ? { status: "found", text } : { status: "not-found" };
  },
};

describe("normalizeForComparison", () => {
  it("ignores case, smart quotes and punctuation but not wording", () => {
    expect(normalizeForComparison("“The LORD is my shepherd.”")).toBe(
      normalizeForComparison("the lord is my shepherd"),
    );
    expect(normalizeForComparison("I shall not want")).not.toBe(
      normalizeForComparison("I shall not need"),
    );
  });
});

describe("verifyCitations", () => {
  it("passes a reference with no quotation", async () => {
    const r = await verifyCitations("That idea shows up in John 3:16.", resolver);
    expect(r.ok).toBe(true);
    expect(r.citations[0]?.status).toBe("reference-only");
  });

  it("verifies an accurate quotation after the reference", async () => {
    const r = await verifyCitations(
      'Psalms 23:1 says, "The LORD is my shepherd; I shall not want."',
      resolver,
    );
    expect(r.ok).toBe(true);
    expect(r.citations[0]?.status).toBe("verified");
  });

  it("verifies an accurate quotation before the reference", async () => {
    const r = await verifyCitations(
      '"I can do all things through Christ who gives me strength." (Philippians 4:13)',
      resolver,
    );
    expect(r.citations[0]?.status).toBe("verified");
  });

  it("verifies a partial quotation of a longer verse", async () => {
    const r = await verifyCitations('John 3:16 — "For God so loved the world"', resolver);
    expect(r.citations[0]?.status).toBe("verified");
  });

  it("rejects a real verse with extra words inside the quotes", async () => {
    // The quotation contains John 3:16 in full, then a clause the verse does not.
    // That used to pass, because a quote was verified when it contained the verse.
    const r = await verifyCitations(
      'John 3:16 says, "For God so loved the world that He gave His one and only Son, that everyone who believes in Him shall not perish but have eternal life, and you must give away everything you own."',
      resolver,
    );
    expect(r.ok).toBe(false);
    expect(r.citations[0]?.status).toBe("misquoted");
  });

  it("catches a misquotation of a real verse", async () => {
    // The real Philippians 4:13 says "who gives me strength", not "who strengthens me".
    const r = await verifyCitations(
      'Philippians 4:13 says, "I can do all things through Him who strengthens me and makes me rich."',
      resolver,
    );
    expect(r.ok).toBe(false);
    expect(r.citations[0]?.status).toBe("misquoted");
  });

  it("catches a fabricated book", async () => {
    const r = await verifyCitations('As Hezekiah 3:12 puts it, "trust the process."', resolver);
    expect(r.ok).toBe(false);
    expect(r.citations[0]?.status).toBe("unresolvable");
    expect(r.citations[0]?.reason).toMatch(/No such book/);
  });

  it("catches a real book with an impossible chapter", async () => {
    const r = await verifyCitations("Genesis 51:1 teaches this.", resolver);
    expect(r.citations[0]?.status).toBe("unresolvable");
  });

  it("catches a well-formed reference that is not in the stored text", async () => {
    const r = await verifyCitations("Habakkuk 2:4 is the key.", resolver);
    expect(r.citations[0]?.status).toBe("unresolvable");
    expect(r.citations[0]?.reason).toMatch(/not found in the stored text/);
  });

  it("reports mixed results in document order", async () => {
    const r = await verifyCitations(
      'Exodus 16:4 introduces the manna. Later, Hezekiah 3:12 says "nope". Then John 3:16.',
      resolver,
    );
    expect(r.ok).toBe(false);
    expect(r.counts).toMatchObject({ unresolvable: 1, "reference-only": 2 });
    expect(r.citations.map((c) => c.start)).toEqual([...r.citations.map((c) => c.start)].sort((a, b) => a - b));
  });

  it("is clean on a response with no Scripture at all", async () => {
    const r = await verifyCitations("What made you curious about that?", resolver);
    expect(r.ok).toBe(true);
    expect(r.citations).toHaveLength(0);
  });

  it("attaches the canonical text so the UI can render our words, not the model's", async () => {
    const r = await verifyCitations("See Matthew 4:19.", resolver);
    expect(r.citations[0]?.canonicalText).toContain("fishers of men");
  });
});

describe("stripFailedCitations", () => {
  it("drops the sentence containing a bad citation, keeping good ones", async () => {
    const text =
      "Manna appears in Exodus 16:4. Hezekiah 3:12 apparently agrees. John 3:16 is the hinge.";
    const report = await verifyCitations(text, resolver);
    const cleaned = stripFailedCitations(text, report);

    expect(cleaned).toContain("Exodus 16:4");
    expect(cleaned).toContain("John 3:16");
    expect(cleaned).not.toContain("Hezekiah");
  });

  // Regression: removing only the reference token left the misquoted words on
  // screen as unattributed prose, which is worse than leaving the citation.
  it("removes the false quotation along with the reference", async () => {
    const text =
      'Consider this. Philippians 4:13 says, "I can do all things through Him who makes me wealthy." ' +
      "That is the whole point.";
    const report = await verifyCitations(text, resolver);
    const cleaned = stripFailedCitations(text, report);

    expect(cleaned).not.toContain("wealthy");
    expect(cleaned).not.toContain("Philippians");
    expect(cleaned).toContain("Consider this.");
    expect(cleaned).toContain("That is the whole point.");
  });

  it("does not split a sentence on the period inside a reference", async () => {
    // Matt. 4:19 is valid, so its sentence must survive; only the fake goes.
    const text = 'Read Matt. 4:19 carefully. Hezekiah 3:12 does not exist.';
    const report = await verifyCitations(text, resolver);
    const cleaned = stripFailedCitations(text, report);
    expect(cleaned).toContain("Matt. 4:19");
    expect(cleaned).not.toContain("Hezekiah");
  });

  it("leaves a fully verified response untouched", async () => {
    const text = "Consider Exodus 16:4 alongside John 3:16.";
    const report = await verifyCitations(text, resolver);
    expect(stripFailedCitations(text, report)).toBe(text);
  });
});
