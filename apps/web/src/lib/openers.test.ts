import { describe, expect, it } from "vitest";

import { OPENER_COUNT, OPENERS, sampleOpeners } from "./openers";

describe("OPENERS", () => {
  it("holds a hundred distinct questions", () => {
    expect(OPENERS).toHaveLength(100);
    expect(new Set(OPENERS).size).toBe(OPENERS.length);
  });

  it("is phrased as something a reader would tap to send", () => {
    for (const question of OPENERS) {
      expect(question.endsWith("?"), question).toBe(true);
      expect(question.trim(), question).toBe(question);
    }
  });
});

describe("sampleOpeners", () => {
  it("returns the requested count, all from the pool, with no repeats", () => {
    const drawn = sampleOpeners(OPENERS, OPENER_COUNT, () => 0.5);
    expect(drawn).toHaveLength(OPENER_COUNT);
    expect(new Set(drawn).size).toBe(OPENER_COUNT);
    for (const question of drawn) expect(OPENERS).toContain(question);
  });

  it("is deterministic for a given random source", () => {
    const random = sequence(0, 0, 0, 0);
    expect(sampleOpeners(OPENERS, 4, random)).toEqual(OPENERS.slice(0, 4));
  });

  it("skips whatever is already on screen", () => {
    const avoid = OPENERS.slice(0, 4);
    const drawn = sampleOpeners(OPENERS, 4, () => 0, avoid);
    expect(drawn).toEqual(OPENERS.slice(4, 8));
  });

  it("falls back to the full pool when too many are blocked", () => {
    const drawn = sampleOpeners(["a", "b", "c"], 2, () => 0, ["a", "b", "c"]);
    expect(drawn).toEqual(["a", "b"]);
  });
});

function sequence(...values: number[]): () => number {
  let i = 0;
  return () => values[i++] ?? 0;
}
