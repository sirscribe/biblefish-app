/**
 * Which Scripture to put in front of the reader, and when.
 *
 * There is a real tension here. The prime directive is "send them to the text"
 * (docs/GUARDRAILS.md §1), and printing every cited verse automatically would
 * undercut it — the reader would skim our excerpt instead of opening the
 * passage and seeing what surrounds it. But refusing to show the text when
 * someone directly asks is worse: it breaks the conversation and makes the
 * guide look evasive.
 *
 * The rule: **the reader's own reference is a request to see it.** If they
 * named a passage, show it. If the guide named one, list it so the reader can
 * open it in one step. Displaying real Scripture in full is not a violation of
 * the prime directive — it *is* the prime directive. What the directive forbids
 * is our paraphrase standing in for the text.
 *
 * What is deliberately absent: any attempt to infer which passage "what does it
 * say?" refers to. Three heuristics were tried and all failed on real
 * conversations — last-cited, last-mentioned-by-position, and
 * only-when-unambiguous — because resolving that reference needs understanding,
 * not position. Guessing wrong is worse than not guessing: the guide discusses
 * one passage while a different one sits on screen. The reader picks instead.
 *
 * See open question T5 in docs/OPEN-QUESTIONS.md, which this resolves.
 */

import { formatRef, parseReferences, type PassageRef } from "@biblefish/bible";

import type { TextResolver, VerificationReport } from "../citation/verify";

export interface DisplayPassage {
  readonly ref: PassageRef;
  /** The stored text. Empty when the translation omits the verse. */
  readonly text: string;
  /** Present instead of text for verses this translation leaves empty. */
  readonly note?: string;
}

export const passageKey = (ref: PassageRef): string => formatRef(ref);

export interface RequestedOptions {
  readonly max?: number;
  /** Passage keys already shown this session, so nothing repeats. */
  readonly skip?: ReadonlySet<string>;
}

/**
 * Passages the reader named in their own message, resolved and ready to show.
 *
 * Naming a reference is treated as asking to see it — "Can you show me Job
 * 38:1-7?", "What's going on in Exodus 16:18?" and a bare "Job 38:1-7" all
 * qualify. That is deliberately broader than matching phrases like "show me":
 * verb detection is brittle, and the cost of showing a verse someone mentioned
 * is close to zero while the cost of missing a request is a broken turn.
 */
export async function passagesRequested(
  userMessage: string,
  resolver: TextResolver,
  opts: RequestedOptions = {},
): Promise<DisplayPassage[]> {
  const { max = 3, skip } = opts;
  const out: DisplayPassage[] = [];
  const seen = new Set<string>();

  for (const found of parseReferences(userMessage).refs) {
    if (out.length >= max) break;
    const key = passageKey(found.ref);
    if (seen.has(key) || skip?.has(key)) continue;
    seen.add(key);

    const resolved = await resolver.getPassage(found.ref);
    if (resolved.status === "found") out.push({ ref: found.ref, text: resolved.text });
    else if (resolved.status === "omitted")
      out.push({ ref: found.ref, text: "", note: resolved.note });
  }

  return out;
}

/**
 * Passages the guide cited in a turn, for an explicit "show me" command.
 *
 * Text comes from the verification report, which means it is our stored text
 * rather than anything the model wrote. Failed citations are excluded — there
 * is nothing trustworthy to display.
 */
export function passagesCited(report: VerificationReport): DisplayPassage[] {
  const out: DisplayPassage[] = [];
  const seen = new Set<string>();

  for (const c of report.citations) {
    if (!c.ref) continue;
    if (c.status === "unresolvable" || c.status === "misquoted") continue;

    const key = passageKey(c.ref);
    if (seen.has(key)) continue;
    seen.add(key);

    if (c.status === "omitted-in-translation") {
      out.push({ ref: c.ref, text: "", note: c.note ?? "" });
    } else if (c.canonicalText) {
      out.push({ ref: c.ref, text: c.canonicalText });
    }
  }

  return out;
}
