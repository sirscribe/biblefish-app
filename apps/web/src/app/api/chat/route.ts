import Anthropic from "@anthropic-ai/sdk";
import { formatRef, retrievePassages } from "@biblefish/bible";
import { SqliteBible } from "@biblefish/bible/sqlite";
import { crisisResponse, detectCrisis, passagesRequested, respond } from "@biblefish/core";

import { budgetFromEnv, limitHit, limitNotice } from "@/lib/budget";
import { boundHistory, MAX_TURN_CHARS } from "@/lib/history";
import { accountFromRequest } from "@/lib/accounts";
import {
  isCapturing,
  openConversation,
  recordCrisis,
  recordMessage,
  recordUsage,
  recordVerseOpen,
  spendTodayCents,
} from "@/lib/store";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * One turn of conversation.
 *
 * Order matters and is the same as the CLI's, because the rules live in
 * packages/core rather than in either interface:
 *
 *   1. crisis check      — before the model, which is then never called
 *   2. spend cap          — after crisis, deliberately. See the note below.
 *   3. requested passages — Scripture the reader named, sent first
 *   4. generate + verify  — stream, then reconcile against the verifier
 *
 * The response is newline-delimited JSON so the client can render text as it
 * arrives and then replace it with the verified version. See the note on
 * T2 below.
 */

let bible: SqliteBible | null = null;
function getBible(): SqliteBible {
  // Reused across invocations on a warm instance; the file is read-only.
  bible ??= new SqliteBible();
  return bible;
}

interface ChatRequest {
  message?: unknown;
  history?: unknown;
  conversationId?: unknown;
}

export async function POST(request: Request) {
  const account = await accountFromRequest(request);
  if (!account) return Response.json({ error: "not signed in" }, { status: 401 });

  let body: ChatRequest;
  try {
    body = (await request.json()) as ChatRequest;
  } catch {
    return Response.json({ error: "bad request" }, { status: 400 });
  }

  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (!message) return Response.json({ error: "empty message" }, { status: 400 });
  if (message.length > MAX_TURN_CHARS) {
    return Response.json({ error: "message too long" }, { status: 400 });
  }

  const history = boundHistory(body.history);
  const db = getBible();
  const encoder = new TextEncoder();

  // Transcript capture is best-effort throughout: every call below fails
  // quietly rather than taking down a conversation. See lib/store.ts.
  const priorId =
    typeof body.conversationId === "string" && body.conversationId.length < 64
      ? body.conversationId
      : null;
  const conversationId = await openConversation(
    { id: account.id, displayName: account.displayName },
    priorId,
  );
  // history holds both sides, so the reader's turn is the next index.
  const turn = history.length;

  // ---- 1. Crisis, before anything else. The model is not called.
  const crisis = detectCrisis(message);
  if (crisis) {
    console.log(`[crisis:${crisis.category}] ${account.displayName}`);
    const reply = crisisResponse(crisis);

    await recordMessage({ conversationId, turn, role: "reader", content: message });
    await recordMessage({ conversationId, turn: turn + 1, role: "crisis", content: reply });
    await recordCrisis({
      conversationId,
      userId: account.id,
      readerName: account.displayName,
      category: crisis.category,
      matched: crisis.matched,
    });

    const stream = new ReadableStream({
      start(controller) {
        const send = (o: unknown) => controller.enqueue(encoder.encode(JSON.stringify(o) + "\n"));
        send({ type: "conversation", id: conversationId });
        send({ type: "crisis", category: crisis.category, text: reply });
        send({ type: "done" });
        controller.close();
      },
    });
    return new Response(stream, {
      headers: { "content-type": "application/x-ndjson; charset=utf-8" },
    });
  }

  /*
   * ---- 2. Spend cap. After the crisis check, and that order is not incidental.
   *
   * Crisis detection never calls the model, so it costs nothing and must never
   * be gated on a budget. Someone in distress hitting a spending limit instead
   * of a crisis response is the single worst thing this file could do. Cheap
   * first, then free, then paid.
   *
   * Fails OPEN: if we cannot read today's spend, the turn proceeds. This runs
   * against the grain of ADR-018 — safety is enforced in code and fails closed —
   * and the distinction is deliberate. Safety failing closed protects a person.
   * Cost failing closed protects a bill by breaking the product for everyone the
   * moment Supabase has a bad minute, and the exposure meanwhile is bounded by
   * how long that lasts. A reader is worth more than a dollar.
   */
  const spend = await spendTodayCents(account.id);
  if (spend) {
    const hit = limitHit(spend, budgetFromEnv());
    if (hit) {
      console.warn(
        `[budget:${hit}] ${account.displayName} — reader ${spend.userCents.toFixed(1)}c, all ${spend.totalCents.toFixed(1)}c`,
      );
      const notice = limitNotice(hit);
      await recordMessage({ conversationId, turn, role: "reader", content: message });

      const capped = new ReadableStream({
        start(controller) {
          const send = (o: unknown) =>
            controller.enqueue(encoder.encode(JSON.stringify(o) + "\n"));
          send({ type: "conversation", id: conversationId });
          send({ type: "notice", text: notice });
          send({ type: "done" });
          controller.close();
        },
      });
      return new Response(capped, {
        headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store" },
      });
    }
  } else if (isCapturing()) {
    // Configured but unreadable — worth a line, since the cap is off until it
    // recovers. Unconfigured (local dev) is silent by design.
    console.warn("[budget] could not read today's spend; proceeding without a cap");
  }

  const client = new Anthropic();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (o: unknown) => controller.enqueue(encoder.encode(JSON.stringify(o) + "\n"));

      try {
        send({ type: "conversation", id: conversationId });
        await recordMessage({ conversationId, turn, role: "reader", content: message });

        // ---- 3. Scripture the reader named, sent before the reply so it can be
        // rendered above it (ADR-017).
        const requested = await passagesRequested(message, db);
        if (requested.length > 0) {
          send({ type: "passages", passages: requested });
          // Shown without being asked for, so it counts as a verse opened.
          for (const p of requested) {
            await recordVerseOpen({
              conversationId,
              reference: formatRef(p.ref),
              source: "inline",
            });
          }
        }

        // ---- 4. Generate, then verify.
        const result = await respond({
          client,
          resolver: db,
          retrieve: async (query, hist) =>
            retrievePassages(
              db,
              query,
              hist.slice(-4).map((t) => t.content),
            ),
          history,
          message,
          onText: (chunk) => send({ type: "delta", text: chunk }),
        });

        /*
         * Resolves open question T2 — streaming versus post-hoc verification.
         *
         * We stream for responsiveness, then send the verified text and let the
         * client replace what it rendered. The exposure is small by
         * construction: the guide never types Scripture (the prompt forbids it
         * and the verifier enforces it), so the worst a reader can briefly see
         * is a wrong *reference*, not wrong Scripture. Buffering the whole reply
         * would remove even that, at the cost of the pause feeling like a hang
         * rather than like thought.
         */
        /*
         * The guide message is saved BEFORE the final event, so its row id can
         * travel with it. That id is what a flag points at — see 0003_flags.sql
         * on why not the turn number.
         *
         * It also means the reader cannot flag a turn we failed to store without
         * us knowing: messageId is null, and the flag records that.
         */
        const messageId = await recordMessage({
          conversationId,
          turn: turn + 1,
          role: "guide",
          content: result.text,
          verified: result.report.ok,
          citations: result.report.citations.map((c) => ({
            status: c.status,
            reference: c.ref ? formatRef(c.ref) : null,
            raw: c.raw,
            reason: c.reason ?? null,
          })),
        });

        send({
          type: "final",
          messageId,
          text: result.text,
          verified: result.report.ok,
          citations: result.report.citations.map((c) => ({
            status: c.status,
            reference: c.ref ? { ...c.ref } : null,
            raw: c.raw,
            text: c.canonicalText ?? null,
            note: c.note ?? null,
          })),
          usage: result.usage,
        });

        await recordUsage({
          conversationId,
          userId: account.id,
          readerName: account.displayName,
          inputTokens: result.usage.inputTokens,
          outputTokens: result.usage.outputTokens,
          cacheReadTokens: result.usage.cacheReadTokens,
          cacheCreationTokens: result.usage.cacheCreationTokens,
          costUsd: result.usage.costUsd,
        });

        if (!result.report.ok) {
          console.warn(
            `[verify] ${account.displayName}: ${JSON.stringify(result.report.counts)}`,
            result.report.citations.filter((c) => c.reason).map((c) => `${c.raw} — ${c.reason}`),
          );
        }
      } catch (err) {
        console.error("[chat] failed", err);
        send({ type: "error", message: "Something went wrong on our side." });
      } finally {
        send({ type: "done" });
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "content-type": "application/x-ndjson; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}
