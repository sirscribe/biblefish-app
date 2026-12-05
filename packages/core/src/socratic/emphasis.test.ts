import { describe, expect, it } from "vitest";

import { parseEmphasis, stripEmphasis } from "./emphasis";

/** Compact view of the spans: "plain", "*em*", "**strong**". */
const shape = (s: string) =>
  parseEmphasis(s)
    .map((p) => (p.strong ? (p.em ? `***${p.text}***` : `**${p.text}**`) : p.em ? `*${p.text}*` : p.text))
    .join("|");

describe("parseEmphasis", () => {
  // The turn that surfaced this: readers saw the literal asterisks.
  it("italicises a single emphasised word mid-sentence", () => {
    expect(shape("the wealth isn't really serving *you* either")).toBe(
      "the wealth isn't really serving |*you*| either",
    );
  });

  it("handles bold, and bold before italic", () => {
    expect(shape("**all** of it")).toBe("**all**| of it");
    expect(shape("**both** and *one*")).toBe("**both**| and |*one*");
  });

  it("allows italic inside bold", () => {
    expect(shape("**not *quite* that**")).toBe("**not **|***quite***|** that**");
  });

  it("leaves text with no emphasis as a single span", () => {
    expect(parseEmphasis("Just prose.")).toEqual([{ text: "Just prose." }]);
  });

  it("returns nothing for empty text", () => {
    expect(parseEmphasis("")).toEqual([]);
  });

  // Every span must be rendered or words vanish, since the delimiters are eaten.
  it("preserves every word", () => {
    const src = "Paul says *something* similar to **rich** believers in 1 Timothy 6:17-19.";
    expect(stripEmphasis(src)).toBe(
      "Paul says something similar to rich believers in 1 Timothy 6:17-19.",
    );
  });

  describe("does not emphasise things that are not emphasis", () => {
    it("ignores an asterisk with space after it", () => {
      expect(shape("2 * 3 * 4")).toBe("2 * 3 * 4");
      expect(shape("* and then")).toBe("* and then");
    });

    it("leaves an unmatched delimiter literal", () => {
      expect(shape("a lone * asterisk")).toBe("a lone * asterisk");
      expect(shape("unclosed *emphasis here")).toBe("unclosed *emphasis here");
    });

    // Streaming: the closing delimiter has not arrived yet. Nothing may be
    // hidden while it is in flight, so partial text renders as typed.
    it("renders a half-arrived run as plain text", () => {
      expect(shape("serving *yo")).toBe("serving *yo");
      expect(shape("serving *you")).toBe("serving *you");
      expect(shape("serving *you*")).toBe("serving |*you*");
    });

    it("never spans a newline", () => {
      expect(shape("one *two\nthree* four")).toBe("one *two\nthree* four");
    });

    it("does not treat underscores as emphasis", () => {
      expect(shape("the _ruach_ of God")).toBe("the _ruach_ of God");
    });
  });

  // Block-level markdown is a voice problem, handled in the prompt. If it slips
  // through it must stay visible rather than render as a tidy report.
  it("leaves block-level markdown alone", () => {
    expect(shape("## Two things")).toBe("## Two things");
    expect(shape("- first\n- second")).toBe("- first\n- second");
    expect(shape("> a quote")).toBe("> a quote");
  });
});
