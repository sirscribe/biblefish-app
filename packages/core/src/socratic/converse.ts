/**
 * One turn of Socratic conversation: retrieve, generate, verify.
 *
 * Kept free of any host or storage dependency so the same engine drives the
 * CLI, the web app, and eventually a phone — see ADR-006. The caller supplies a
 * retriever and a resolver; this module supplies the conversation.
 */

import type Anthropic from "@anthropic-ai/sdk";

import { formatRef, type PassageRef } from "@biblefish/bible";
import {
  stripFailedCitations,
  verifyCitations,
  type TextResolver,
  type VerificationReport,
} from "../citation/verify";
import { SOCRATIC_SYSTEM_PROMPT } from "./prompt";

export const CONVERSATION_MODEL = "claude-opus-5";

/** A passage offered to the model as available context. */
export interface RetrievedPassage {
  readonly ref: PassageRef;
  readonly text: string;
  /** Why it surfaced — search hit, cross-reference, or the reader's own citation. */
  readonly via: "search" | "cross-reference" | "mentioned";
}

export interface Turn {
  readonly role: "user" | "assistant";
  readonly content: string;
}

export interface RespondOptions {
  readonly client: Anthropic;
  readonly resolver: TextResolver;
  /** Finds Scripture relevant to the reader's turn. */
  readonly retrieve: (query: string, history: readonly Turn[]) => Promise<RetrievedPassage[]>;
  readonly history: readonly Turn[];
  readonly message: string;
  /** Called with each text fragment as it streams. */
  readonly onText?: (chunk: string) => void;
  readonly maxTokens?: number;
  readonly effort?: "low" | "medium" | "high";
}

export interface RespondResult {
  /** What the model wrote, before verification. */
  readonly raw: string;
  /** What is safe to show: failed citations removed. */
  readonly text: string;
  readonly report: VerificationReport;
  readonly passages: readonly RetrievedPassage[];
  readonly usage: TurnUsage;
}

export interface TurnUsage {
  readonly inputTokens: number;
  readonly outputTokens: number;
  readonly cacheCreationTokens: number;
  readonly cacheReadTokens: number;
  readonly costUsd: number;
}

/** Opus 5, USD per million tokens. Cache reads ~0.1x input, writes ~1.25x. */
const RATES = { input: 5, output: 25, cacheRead: 0.5, cacheWrite: 6.25 } as const;

function priceTurn(u: Anthropic.Usage): TurnUsage {
  const input = u.input_tokens ?? 0;
  const output = u.output_tokens ?? 0;
  const write = u.cache_creation_input_tokens ?? 0;
  const read = u.cache_read_input_tokens ?? 0;
  return {
    inputTokens: input,
    outputTokens: output,
    cacheCreationTokens: write,
    cacheReadTokens: read,
    costUsd:
      (input * RATES.input +
        output * RATES.output +
        read * RATES.cacheRead +
        write * RATES.cacheWrite) /
      1_000_000,
  };
}

/**
 * Render retrieved Scripture for the model.
 *
 * This is deliberately framed as material to consult, not material to quote.
 * The model still emits references only; these passages exist so it reasons
 * about what the text actually says rather than what it remembers.
 */
export function formatContext(passages: readonly RetrievedPassage[]): string {
  if (passages.length === 0) {
    return "No passages were retrieved for this turn. Rely on references you are confident about, and say so if you are unsure.";
  }
  const lines = passages.map((p) => `${formatRef(p.ref)} (${p.via}) — ${p.text}`);
  return [
    "Scripture available for this turn, from the app's Berean Standard Bible database:",
    "",
    ...lines,
    "",
    "Use these to reason accurately about what the text says. Cite references; do not reproduce their wording — the app inserts the exact text itself.",
  ].join("\n");
}

/** Generate one guide turn, verified before it is returned. */
export async function respond(opts: RespondOptions): Promise<RespondResult> {
  const { client, resolver, retrieve, history, message, onText } = opts;

  const passages = await retrieve(message, history);

  const messages: Anthropic.MessageParam[] = [
    ...history.map((t) => ({ role: t.role, content: t.content })),
    { role: "user" as const, content: message },
    // A mid-conversation system message keeps per-turn retrieval out of the
    // transcript and preserves the cached history prefix (Opus 5 supports this).
    { role: "system" as const, content: formatContext(passages) } as never,
  ];

  const stream = client.messages.stream({
    model: CONVERSATION_MODEL,
    max_tokens: opts.maxTokens ?? 1024,
    thinking: { type: "adaptive" },
    output_config: { effort: opts.effort ?? "medium" },
    system: [
      {
        type: "text",
        text: SOCRATIC_SYSTEM_PROMPT,
        cache_control: { type: "ephemeral" },
      },
    ],
    messages,
  } as never);

  let raw = "";
  for await (const event of stream) {
    if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
      raw += event.delta.text;
      onText?.(event.delta.text);
    }
  }

  const final = await stream.finalMessage();
  const report = await verifyCitations(raw, resolver);

  return {
    raw,
    text: report.ok ? raw : stripFailedCitations(raw, report),
    report,
    passages,
    usage: priceTurn(final.usage),
  };
}
