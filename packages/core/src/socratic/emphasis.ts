/**
 * Inline emphasis in the guide's voice.
 *
 * The model writes markdown whether or not we ask it to, and the web app
 * rendered the reply as plain text — so readers saw the asterisks in "isn't
 * really serving *you* either". This turns those runs into spans an interface
 * can style, and leaves everything else exactly as written.
 *
 * Deliberately only `*italic*` and `**bold**`:
 *
 * - **Inline only.** No headings, lists, blockquotes or code. Those are not a
 *   rendering gap, they are a voice problem — a guide that answers in bulleted
 *   study notes is lecturing, and the prompt forbids them. If one slips through
 *   it stays literal, which looks like a mistake rather than reading as a
 *   confident little report. That is the failure we would rather have.
 * - **Asterisks only**, not `_underscore_`. It is what the model actually
 *   emits, and underscores collide with identifiers and transliterated words.
 * - **No HTML, ever.** The output is data describing spans; the caller builds
 *   elements from it. Nothing here can inject markup, because nothing here
 *   produces markup.
 *
 * Lives in core rather than in the web app because it is display logic with no
 * DOM in it, so the native client renders emphasis identically without porting
 * anything (ADR-006).
 */

export interface EmphasisSpan {
  readonly text: string;
  /** `**bold**` */
  readonly strong?: boolean;
  /** `*italic*` */
  readonly em?: boolean;
}

/*
 * Both patterns require a non-space, non-asterisk character immediately after
 * the opening delimiter, which is what keeps arithmetic ("2 * 3"), footnote
 * marks and a stray bullet ("* and then") out. Neither may cross a newline: a
 * run of emphasis is a few words inside a sentence, and refusing to span lines
 * means an unclosed delimiter can never swallow the rest of the reply.
 *
 * Both are lazy, so the nearest closing delimiter wins. An unmatched delimiter
 * simply does not match and stays literal — which is also what makes streaming
 * safe. A half-arrived "*yo" renders as typed and becomes italic only once the
 * closing asterisk lands, so no text is ever hidden while it is in flight.
 */
const STRONG_RE = /\*\*(?=[^\s*])([^\n]+?)\*\*/g;
const EM_RE = /\*(?=[^\s*])([^*\n]+?)\*/g;

function span(text: string, strong: boolean, em: boolean): EmphasisSpan {
  return { text, ...(strong ? { strong: true } : {}), ...(em ? { em: true } : {}) };
}

/** Split a stretch of text on italic runs, carrying an outer bold flag down. */
function splitEm(text: string, strong: boolean): EmphasisSpan[] {
  const out: EmphasisSpan[] = [];
  let last = 0;

  for (const m of text.matchAll(EM_RE)) {
    const inner = m[1];
    if (m.index === undefined || inner === undefined) continue;
    if (m.index > last) out.push(span(text.slice(last, m.index), strong, false));
    out.push(span(inner, strong, true));
    last = m.index + m[0].length;
  }

  if (last < text.length) out.push(span(text.slice(last), strong, false));
  return out;
}

/**
 * Split the guide's text into styled spans, in order.
 *
 * Concatenating every `text` does *not* reproduce the input: the delimiters are
 * consumed. Callers rendering these must render all of them, or they will drop
 * words.
 */
export function parseEmphasis(text: string): EmphasisSpan[] {
  if (!text) return [];

  const out: EmphasisSpan[] = [];
  let last = 0;

  // Bold first, so "**both**" is one strong run rather than two stray italics.
  for (const m of text.matchAll(STRONG_RE)) {
    const inner = m[1];
    if (m.index === undefined || inner === undefined) continue;
    if (m.index > last) out.push(...splitEm(text.slice(last, m.index), false));
    // Italic can still appear inside bold; the reverse is not supported.
    out.push(...splitEm(inner, true));
    last = m.index + m[0].length;
  }

  if (last < text.length) out.push(...splitEm(text.slice(last), false));
  return out;
}

/** The text with emphasis delimiters removed. For logs and transcript search. */
export function stripEmphasis(text: string): string {
  return parseEmphasis(text)
    .map((s) => s.text)
    .join("");
}
