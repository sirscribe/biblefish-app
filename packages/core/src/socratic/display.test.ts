import { formatRef, type PassageRef } from "@biblefish/bible";
import { describe, expect, it } from "vitest";
import { verifyCitations, type TextResolver } from "../citation/verify";
import {
  passageKey,
  passagesCited,
  passagesRequested,
} from "./display";

const BSB: Record<string, string> = {
  "John 3:16": "For God so loved the world that He gave His one and only Son.",
  "Job 38:1-7": "Then the LORD answered Job out of the whirlwind and said:",
  "Exodus 16:18": "And when they measured it by the omer, he who gathered much had no excess.",
  "Philippians 4:13": "I can do all things through Christ who gives me strength.",
};
const OMITTED = new Set(["Acts 8:37"]);

const resolver: TextResolver = {
  async getPassage(ref: PassageRef) {
    const key = formatRef(ref);
    if (OMITTED.has(key)) return { status: "omitted", note: `${key} — omitted here.` };
    const text = BSB[key];
    return text ? { status: "found", text } : { status: "not-found" };
  },
};

describe("passagesRequested", () => {
  it("treats naming a passage as asking to see it", async () => {
    const got = await passagesRequested("Can you show me Job 38:1-7?", resolver);
    expect(got).toHaveLength(1);
    expect(got[0]!.text).toMatch(/whirlwind/);
  });

  it("works without an explicit 'show me' verb", async () => {
    for (const msg of ["Job 38:1-7", "What's going on in Job 38:1-7 exactly?"]) {
      const got = await passagesRequested(msg, resolver);
      expect(got, msg).toHaveLength(1);
    }
  });

  it("returns nothing when no passage was named", async () => {
    expect(await passagesRequested("What do you make of that?", resolver)).toHaveLength(0);
  });

  it("skips passages already shown, so nothing repeats", async () => {
    const skip = new Set([passageKey({
      osis: "Job", book: "Job", startChapter: 38, startVerse: 1, endChapter: 38, endVerse: 7,
    })]);
    expect(await passagesRequested("Job 38:1-7 again", resolver, { skip })).toHaveLength(0);
  });

  it("explains an omitted verse instead of showing empty text", async () => {
    const got = await passagesRequested("Show me Acts 8:37", resolver);
    expect(got[0]!.text).toBe("");
    expect(got[0]!.note).toMatch(/omitted/);
  });

  it("silently drops a reference that does not resolve", async () => {
    expect(await passagesRequested("Show me Hezekiah 3:12", resolver)).toHaveLength(0);
  });

  it("honours the cap", async () => {
    const got = await passagesRequested(
      "Compare John 3:16, Exodus 16:18 and Philippians 4:13",
      resolver,
      { max: 2 },
    );
    expect(got).toHaveLength(2);
  });
});

describe("passagesCited", () => {
  it("returns our stored text for what the guide cited", async () => {
    const report = await verifyCitations("Read Exodus 16:18 and see.", resolver);
    const got = passagesCited(report);
    expect(got).toHaveLength(1);
    expect(got[0]!.text).toMatch(/no excess/);
  });

  it("never offers text for a misquoted or invented citation", async () => {
    const report = await verifyCitations(
      'Hezekiah 3:12 says "nope", and Philippians 4:13 says "I can do all things through Him who enriches me."',
      resolver,
    );
    expect(passagesCited(report)).toHaveLength(0);
  });

  it("does not repeat a passage cited twice in one turn", async () => {
    const report = await verifyCitations("John 3:16 matters. Again, John 3:16.", resolver);
    expect(passagesCited(report)).toHaveLength(1);
  });
});
