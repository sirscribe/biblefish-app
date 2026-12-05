/**
 * Scripture retrieval for a conversation turn.
 *
 * Three sources, in order of trust:
 *   1. references the reader or the guide actually named
 *   2. the cross-reference graph hanging off those references
 *   3. full-text search over the reader's own words
 *
 * All three come from curated data rather than model recall, which is what
 * makes "what else does the Bible say about this?" answerable honestly.
 * Embeddings are deliberately absent for now — see ADR-013: measure whether
 * this is good enough before paying for something better.
 */

import { parseReferences, type PassageRef } from "./reference";
import type { SqliteBible } from "./resolver";

export interface RetrievedPassage {
  readonly ref: PassageRef;
  readonly text: string;
  readonly via: "search" | "cross-reference" | "mentioned";
}

export interface RetrieveOptions {
  /** Passages named in the text. */
  readonly maxMentioned?: number;
  /** Cross-references pulled from those passages. */
  readonly maxCrossRefs?: number;
  /** Keyword hits on the reader's wording. */
  readonly maxSearch?: number;
}

/** Words too common in religious prose to be worth searching on. */
const STOPWORDS = new Set([
  "the", "and", "that", "this", "with", "have", "what", "when", "where", "which",
  "there", "their", "about", "would", "could", "should", "think", "thing", "really",
  "just", "like", "from", "been", "were", "was", "are", "for", "but", "not", "you",
  "your", "its", "his", "her", "him", "she", "they", "them", "our", "out", "how",
  "why", "who", "did", "does", "can", "will", "has", "had", "into", "than", "then",
  "some", "more", "much", "very", "also", "over", "only", "even", "know", "want",
  "feel", "bible", "verse", "scripture", "god", "lord", "jesus", "christ",
]);

function keywords(text: string, limit = 8): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of text.toLowerCase().split(/[^a-z']+/)) {
    const w = raw.replace(/^'+|'+$/g, "");
    if (w.length < 4 || STOPWORDS.has(w) || seen.has(w)) continue;
    seen.add(w);
    out.push(w);
    if (out.length >= limit) break;
  }
  return out;
}

const keyOf = (r: PassageRef): string =>
  `${r.osis}:${r.startChapter}:${r.startVerse ?? 0}-${r.endChapter}:${r.endVerse ?? 0}`;

/**
 * Gather Scripture for a turn. `recent` should hold the last few messages so
 * that "what happens next?" can still find the passage under discussion.
 */
export function retrievePassages(
  bible: SqliteBible,
  message: string,
  recent: readonly string[] = [],
  opts: RetrieveOptions = {},
): RetrievedPassage[] {
  const { maxMentioned = 4, maxCrossRefs = 6, maxSearch = 6 } = opts;

  const out: RetrievedPassage[] = [];
  const seen = new Set<string>();

  const add = (ref: PassageRef, text: string, via: RetrievedPassage["via"]): void => {
    const k = keyOf(ref);
    if (!text || seen.has(k)) return;
    seen.add(k);
    out.push({ ref, text, via });
  };

  // 1. What was actually named, most recent first.
  const sources = [message, ...recent.slice().reverse()];
  const mentioned: PassageRef[] = [];
  for (const src of sources) {
    for (const f of parseReferences(src).refs) {
      if (mentioned.length >= maxMentioned) break;
      if (!mentioned.some((m) => keyOf(m) === keyOf(f.ref))) mentioned.push(f.ref);
    }
  }
  for (const ref of mentioned) {
    const r = bible.getPassageSync(ref);
    if (r.status === "found") add(ref, r.text, "mentioned");
  }

  // 2. What the tradition connects to them.
  const perRef = mentioned.length > 0 ? Math.ceil(maxCrossRefs / mentioned.length) : 0;
  for (const ref of mentioned) {
    for (const x of bible.crossRefs(ref, perRef)) add(x.ref, x.text, "cross-reference");
  }

  // 3. What the reader's own words point at.
  const terms = keywords(message);
  if (terms.length > 0) {
    for (const v of bible.search(terms.join(" "), maxSearch)) {
      add(
        {
          osis: v.osis,
          book: v.book,
          startChapter: v.chapter,
          startVerse: v.verse,
          endChapter: v.chapter,
          endVerse: v.verse,
        },
        v.text,
        "search",
      );
    }
  }

  return out;
}
