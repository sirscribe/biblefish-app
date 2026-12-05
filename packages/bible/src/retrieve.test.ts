import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { formatRef } from "./reference";
import { SqliteBible } from "./resolver";
import { retrievePassages } from "./retrieve";

let bible: SqliteBible;
beforeAll(() => {
  bible = new SqliteBible();
});
afterAll(() => bible.close());

const refs = (ps: { ref: Parameters<typeof formatRef>[0] }[]) => ps.map((p) => formatRef(p.ref));

describe("retrievePassages", () => {
  it("returns the passage the reader actually named", () => {
    const got = retrievePassages(bible, "What happens in Exodus 16:18?");
    expect(refs(got)).toContain("Exodus 16:18");
    expect(got.find((p) => formatRef(p.ref) === "Exodus 16:18")?.via).toBe("mentioned");
  });

  it("pulls cross-references from what was named", () => {
    const got = retrievePassages(bible, "Tell me about Exodus 16:4");
    expect(got.some((p) => p.via === "cross-reference")).toBe(true);
  });

  it("falls back to keyword search when nothing is cited", () => {
    const got = retrievePassages(bible, "I keep thinking about manna in the wilderness");
    expect(got.length).toBeGreaterThan(0);
    expect(got.some((p) => p.via === "search")).toBe(true);
  });

  it("carries the passage under discussion forward from recent turns", () => {
    // "What happens next?" only works if the prior turn's reference survives.
    const got = retrievePassages(bible, "What happens next?", [
      "Read Exodus 16:18 and see what you notice.",
    ]);
    expect(refs(got)).toContain("Exodus 16:18");
  });

  it("never returns the same passage twice", () => {
    const got = retrievePassages(bible, "Compare Exodus 16:18 with Exodus 16:18 again");
    expect(new Set(refs(got)).size).toBe(got.length);
  });

  it("returns text for everything it returns", () => {
    for (const p of retrievePassages(bible, "manna, bread, and trusting God day by day")) {
      expect(p.text.length, formatRef(p.ref)).toBeGreaterThan(0);
    }
  });

  it("does not choke on a message with no usable keywords", () => {
    expect(() => retrievePassages(bible, "ok, and?")).not.toThrow();
    expect(() => retrievePassages(bible, "???")).not.toThrow();
    expect(() => retrievePassages(bible, "")).not.toThrow();
  });

  it("ignores words too generic to narrow anything", () => {
    // "God" and "Bible" match tens of thousands of verses; they must not drive
    // retrieval or every turn returns the same noise.
    const got = retrievePassages(bible, "what does the Bible say about God");
    expect(got.length).toBeLessThanOrEqual(6);
  });

  it("respects the caller's limits", () => {
    const got = retrievePassages(bible, "Exodus 16:4 and manna", [], {
      maxMentioned: 1,
      maxCrossRefs: 2,
      maxSearch: 2,
    });
    expect(got.length).toBeLessThanOrEqual(5);
  });
});
