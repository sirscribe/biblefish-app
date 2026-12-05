"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { parseEmphasis } from "@biblefish/core";

import { nextFollowing } from "@/lib/follow";
import { turnsForModel } from "@/lib/history";
import { OPENER_COUNT, OPENERS, sampleOpeners } from "@/lib/openers";
import type { TranscriptEntry } from "@/lib/transcript-view";

import { Flag } from "./Flag";
import { CitationChip, Passage, type PassageRefShape } from "./Passage";

/**
 * The guide's words, with `*italic*` and `**bold**` rendered.
 *
 * The model writes markdown whether or not we ask it to, and this used to print
 * `{entry.text}` raw — so readers saw the asterisks around an emphasised word.
 * parseEmphasis lives in core and returns spans, never markup, so there is no
 * HTML from the model on this path and nothing to sanitise.
 *
 * Every span must be rendered: the delimiters are consumed, so skipping one
 * drops words. Block-level markdown is not handled here on purpose — the
 * prompt forbids it, and if it slips through it should look like a mistake
 * rather than render as a tidy report.
 */
function Voice({ text }: { text: string }) {
  return (
    <>
      {parseEmphasis(text).map((s, i) => {
        if (s.strong && s.em) {
          return (
            <strong key={i}>
              <em>{s.text}</em>
            </strong>
          );
        }
        if (s.strong) return <strong key={i}>{s.text}</strong>;
        if (s.em) return <em key={i}>{s.text}</em>;
        return <span key={i}>{s.text}</span>;
      })}
    </>
  );
}

interface Citation {
  status: string;
  reference: PassageRefShape | null;
  raw: string;
  text: string | null;
  note: string | null;
}

interface DisplayPassage {
  ref: PassageRefShape;
  text: string;
  note?: string;
}

interface Entry {
  id: string;
  /**
   * "notice" is the app speaking for itself rather than the guide — currently
   * only the daily spend cap. Kept distinct from "guide" so it is never styled
   * as the guide's voice and never recorded as something the guide said.
   */
  role: "reader" | "guide" | "crisis" | "notice";
  text: string;
  passages?: DisplayPassage[];
  citations?: Citation[];
  streaming?: boolean;
  /** The saved row id for this guide turn, so a flag can point at it exactly. */
  messageId?: string | null;
}

let counter = 0;
const nextId = () => `e${counter++}`;

export function Conversation({
  name,
  resume,
}: {
  name: string;
  /** A stored conversation to continue. Absent on a fresh Explore. */
  resume?: { id: string; entries: TranscriptEntry[] };
}) {
  const [entries, setEntries] = useState<Entry[]>(() =>
    (resume?.entries ?? []).map((entry) => ({
      id: entry.id,
      role: entry.role,
      text: entry.text,
      passages: entry.passages,
      citations: entry.citations,
      messageId: entry.role === "guide" ? entry.id : undefined,
    })),
  );
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  // Assigned by the server on the first turn so every later turn lands in
  // the same transcript. A resumed conversation already has one. Held in a
  // ref: setState would not be visible to the send() closure already in flight.
  const conversationId = useRef<string | null>(resume?.id ?? null);
  const endRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  // Whether to chase the newest text. See lib/follow.ts for the rule.
  const following = useRef(true);
  const lastY = useRef(0);

  /*
   * Let the reader read.
   *
   * Every streamed chunk grows the page, and the effect below chased the bottom
   * on each one — so scrolling up mid-reply pulled you straight back down.
   * Worst on long replies, which are the ones most worth scrolling back
   * through.
   *
   * The decision lives in lib/follow.ts and is deliberately not interested in
   * whether a scroll was ours or the reader's: our scrolls only ever move down,
   * so upward movement is always them.
   */
  useEffect(() => {
    const onScroll = () => {
      const doc = document.documentElement;
      const y = window.scrollY;
      following.current = nextFollowing(following.current, lastY.current, {
        y,
        fromBottom: doc.scrollHeight - y - window.innerHeight,
      });
      lastY.current = y;
    };
    lastY.current = window.scrollY;
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  /*
   * Measure the composer rather than hard-coding its height.
   *
   * The scroll effect below needs to stop short by exactly this much. A literal
   * value works until someone restyles the composer — a taller input, a second
   * row of controls — and then the reply quietly starts hiding behind it again,
   * with nothing to connect the two changes. The textarea also grows as you
   * type, so the height is not even constant at runtime.
   */
  useEffect(() => {
    const el = composerRef.current;
    if (!el) return;
    const apply = () =>
      document.documentElement.style.setProperty("--composer-h", `${el.offsetHeight}px`);
    apply();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(apply);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  /*
   * Keep the newest text in view.
   *
   * `block: "end"` aligns the sentinel with the bottom of the viewport — which
   * is behind the composer, because it is `sticky bottom-0` and paints over the
   * content it is scrolled past. The reply therefore landed underneath "Ask
   * anything…" and had to be scrolled up by hand on every turn.
   *
   * scroll-margin-bottom on the sentinel is what fixes it: scrollIntoView
   * honours it, so the scroll stops short by the measured height of the
   * composer instead of us guessing at offsets here.
   */
  const keepInView = useCallback(() => {
    if (!following.current) return;
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, []);

  /*
   * Watch the content box, not just the entry list.
   *
   * Keying this to `entries` alone assumes the page is its final height the
   * moment React commits, and it is not. The citation chips were the visible
   * case: they arrive in the same update as the verified text, but they add a
   * row *after* the scroll has already been aimed, so the chips ended up under
   * the composer — the same complaint as before, one element further down.
   *
   * Enumerating the causes is a losing game: a chip the reader expands into a
   * full Scripture card, a wrapped line reflowing, a passage rendering above
   * the reply, the voice font swapping in. All of them change the height after
   * the fact. Observing the box catches every one of them, including the ones
   * nobody has thought of yet, and the follow check inside keepInView means it
   * still never overrides a reader who has scrolled away.
   */
  useEffect(() => {
    const el = contentRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(keepInView);
    ro.observe(el);
    return () => ro.disconnect();
  }, [keepInView]);

  // Still keyed to entries as well, so a new turn scrolls even if the height
  // happens not to change (a reply the same size as what it replaced).
  useEffect(keepInView, [entries, keepInView]);

  async function send(text: string) {
    const message = text.trim();
    if (!message || busy) return;

    setInput("");
    setBusy(true);
    // Sending is a request to see what comes back, whatever they were reading.
    following.current = true;

    // Crisis cards and spend notices are the app, not the guide. See lib/history.ts.
    const history = turnsForModel(entries);

    const readerEntry: Entry = { id: nextId(), role: "reader", text: message };
    const guideId = nextId();
    setEntries((prev) => [
      ...prev,
      readerEntry,
      { id: guideId, role: "guide", text: "", streaming: true },
    ]);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ message, history, conversationId: conversationId.current }),
      });

      if (!res.ok || !res.body) throw new Error(String(res.status));

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          if (!line.trim()) continue;
          const event = JSON.parse(line) as Record<string, unknown>;

          if (event.type === "conversation") {
            conversationId.current = (event.id as string | null) ?? null;
            continue;
          }

          setEntries((prev) =>
            prev.map((e) => {
              if (e.id !== guideId) return e;
              switch (event.type) {
                case "passages":
                  return { ...e, passages: event.passages as DisplayPassage[] };
                case "delta":
                  return { ...e, text: e.text + (event.text as string) };
                case "crisis":
                  return { ...e, role: "crisis", text: event.text as string, streaming: false };
                case "notice":
                  return { ...e, role: "notice", text: event.text as string, streaming: false };
                case "final":
                  // Replace the streamed text with the verified text. See the
                  // note on T2 in the chat route.
                  return {
                    ...e,
                    text: event.text as string,
                    citations: event.citations as Citation[],
                    messageId: (event.messageId as string | null) ?? null,
                    streaming: false,
                  };
                case "error":
                  return { ...e, text: event.message as string, streaming: false };
                default:
                  return e;
              }
            }),
          );
        }
      }
    } catch {
      setEntries((prev) =>
        prev.map((e) =>
          e.id === guideId
            ? { ...e, text: "Something went wrong reaching the guide. Try again?", streaming: false }
            : e,
        ),
      );
    } finally {
      setBusy(false);
      setEntries((prev) => prev.map((e) => (e.id === guideId ? { ...e, streaming: false } : e)));
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div
        ref={contentRef}
        className="mx-auto w-full max-w-[var(--width-reading)] flex-1 px-[var(--spacing-gutter)] py-8"
      >
        {entries.length === 0 ? (
          <Empty name={name} onPick={send} />
        ) : (
          <ol className="flex flex-col gap-7">
            {entries.map((entry, index) => (
              <li key={entry.id}>
                {entry.role === "reader" && (
                  <p className="ml-auto max-w-[85%] rounded-[var(--radius-card)] bg-surface-sunk px-4 py-2.5 text-ink">
                    {entry.text}
                  </p>
                )}

                {entry.role === "notice" && (
                  <div className="rounded-[var(--radius-card)] border border-line bg-surface-sunk p-5">
                    <p className="text-ink-soft">{entry.text}</p>
                  </div>
                )}

                {entry.role === "crisis" && (
                  <div className="rounded-[var(--radius-card)] border border-[color:var(--color-alert)] bg-[color:var(--color-alert-wash)] p-5">
                    {entry.text.split("\n").map((line, i) =>
                      line.trim() ? (
                        <p key={i} className="mb-2 last:mb-0 text-ink">
                          {line}
                        </p>
                      ) : null,
                    )}
                  </div>
                )}

                {entry.role === "guide" && (
                  <div>
                    {entry.passages?.map((p, i) => (
                      <Passage
                        key={i}
                        reference={p.ref}
                        text={p.text}
                        note={p.note}
                        conversationId={conversationId.current}
                      />
                    ))}

                    <div className="voice whitespace-pre-wrap text-ink">
                      <Voice text={entry.text} />
                      {entry.streaming && (
                        <span
                          aria-hidden
                          className="ml-0.5 inline-block h-[1em] w-[2px] translate-y-[2px] animate-pulse bg-accent"
                        />
                      )}
                    </div>

                    {entry.citations && entry.citations.length > 0 && (
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        {entry.citations
                          .filter((c) => c.reference && c.status !== "unresolvable" && c.status !== "misquoted")
                          .map((c, i) => (
                            <CitationChip
                              key={i}
                              reference={c.reference!}
                              text={c.text}
                              note={c.note}
                              conversationId={conversationId.current}
                            />
                          ))}
                      </div>
                    )}

                    {/*
                      * The flag goes last: after the reply and after the chips,
                      * so it never competes with the passage the reader is meant
                      * to open. Only once the turn is finished — flagging a
                      * half-written sentence is not a judgement anyone means.
                      *
                      * `index` is the turn number. The server numbers turns from
                      * the length of the history it was sent, and entries are
                      * appended in the same order — reader even, guide odd — so
                      * the two agree. They have to: it is how a flag finds its
                      * message in review.
                      */}
                    {!entry.streaming && entry.text && (
                      <Flag
                        conversationId={conversationId.current}
                        messageId={entry.messageId ?? null}
                        turn={index}
                      />
                    )}
                  </div>
                )}
              </li>
            ))}
          </ol>
        )}
        {/*
          * Clears the composer by its measured height, with a little air. The
          * fallback matters for the first paint and for the no-ResizeObserver
          * case: 44px input + 24px padding + border, rounded up.
          */}
        <div
          ref={endRef}
          className="h-px"
          style={{ scrollMarginBottom: "calc(var(--composer-h, 70px) + 1.5rem)" }}
        />
      </div>

      <Composer ref={composerRef} value={input} onChange={setInput} onSend={send} busy={busy} />
    </div>
  );
}

/** Which way each chip travels in the riffle. Top card first. */
const RIFFLE = [
  { gather: "34px", sign: -1, stack: 1 },
  { gather: "11px", sign: 1, stack: 2 },
  { gather: "-11px", sign: -1, stack: 2 },
  { gather: "-34px", sign: 1, stack: 1 },
] as const;

type OpenerMotion = "idle" | "out" | "in";

function Empty({ name, onPick }: { name: string; onPick: (s: string) => void }) {
  /*
   * Drawn after mount. A random pick during render would disagree between the
   * server HTML and the client's first paint, and React would throw it out.
   *
   * "Different questions" is two beats: the current four riffle out, then the
   * next four deal in. Swapping the text at the click would skip the first
   * beat, because the leaving nodes are gone before they can move.
   */
  const [openers, setOpeners] = useState<string[]>([]);
  const [motion, setMotion] = useState<OpenerMotion>("idle");
  const pending = useRef<string[] | null>(null);
  const handedOff = useRef(false);

  useEffect(() => {
    setOpeners(sampleOpeners());
  }, []);

  const handOff = useCallback(() => {
    if (handedOff.current) return;
    handedOff.current = true;
    const next = pending.current;
    pending.current = null;
    if (next) setOpeners(next);
    setMotion("in");
  }, []);

  const settle = useCallback(() => {
    handedOff.current = false;
    setMotion("idle");
  }, []);

  /*
   * animationend is the real cue. This only fires if that event never arrives
   * — a backgrounded tab, a browser that drops it — so the button cannot stay
   * disabled on a frozen set of chips.
   */
  useEffect(() => {
    if (motion === "idle") return;
    const backupMs = motion === "out" ? 800 : 1000;
    const id = window.setTimeout(() => {
      if (motion === "out") handOff();
      else settle();
    }, backupMs);
    return () => window.clearTimeout(id);
  }, [motion, handOff, settle]);

  function reshuffle() {
    if (motion !== "idle" || openers.length === 0) return;
    const next = sampleOpeners(OPENERS, OPENER_COUNT, Math.random, openers);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setOpeners(next);
      return;
    }
    pending.current = next;
    handedOff.current = false;
    setMotion("out");
  }

  function onCardAnimationEnd(event: React.AnimationEvent<HTMLLIElement>, index: number) {
    if (event.target !== event.currentTarget) return;
    if (index !== openers.length - 1) return;
    if (event.animationName === "opener-riffle-out") handOff();
    if (event.animationName === "opener-deal-in") settle();
  }

  return (
    <div className="py-10">
      <h1 className="text-[length:var(--text-title)] font-semibold tracking-tight text-ink">
        Hello, {name}. What&rsquo;s on your mind?
      </h1>
      <p className="voice mt-2 text-ink-soft">
        A half-formed question works better here than a tidy one. Or start with one of these:
      </p>
      <ul className="mt-5 flex flex-col gap-2" aria-busy={motion !== "idle"}>
        {openers.map((o, index) => {
          const riffle = RIFFLE[index % RIFFLE.length]!;
          return (
            <li
              key={o}
              className={`relative ${motion === "out" ? "opener-out" : motion === "in" ? "opener-in" : ""}`}
              style={
                {
                  "--i": index,
                  "--gather": riffle.gather,
                  "--sign": riffle.sign,
                  "--stack": riffle.stack,
                } as React.CSSProperties
              }
              onAnimationEnd={(event) => onCardAnimationEnd(event, index)}
            >
              <button
                type="button"
                onClick={() => onPick(o)}
                className="w-full rounded-[var(--radius-card)] border border-line bg-surface px-4 py-3 text-left text-ink transition-colors hover:border-accent hover:text-accent-ink"
              >
                {o}
              </button>
            </li>
          );
        })}
      </ul>
      {openers.length > 0 && (
        <button
          type="button"
          onClick={reshuffle}
          disabled={motion !== "idle"}
          className="mt-3 text-[length:var(--text-small)] text-ink-faint hover:text-accent-ink disabled:opacity-40"
        >
          Different questions
        </button>
      )}
    </div>
  );
}

function Composer({
  ref,
  value,
  onChange,
  onSend,
  busy,
}: {
  ref: React.Ref<HTMLDivElement>;
  value: string;
  onChange: (s: string) => void;
  onSend: (s: string) => void;
  busy: boolean;
}) {
  return (
    <div ref={ref} className="sticky bottom-0 border-t border-line bg-page/95 backdrop-blur">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSend(value);
        }}
        className="mx-auto flex w-full max-w-[var(--width-reading)] items-end gap-2 px-[var(--spacing-gutter)] py-3"
      >
        <label htmlFor="composer" className="sr-only">
          Your message
        </label>
        <textarea
          id="composer"
          rows={1}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              onSend(value);
            }
          }}
          placeholder="Ask anything…"
          className="max-h-40 min-h-11 flex-1 resize-none rounded-[var(--radius-input)] border border-line bg-surface px-4 py-2.5 text-ink placeholder:text-ink-faint"
        />
        <button
          type="submit"
          disabled={busy || !value.trim()}
          className="h-11 rounded-[var(--radius-input)] bg-accent px-5 font-semibold text-[color:var(--color-deep)] transition-opacity hover:opacity-90 disabled:opacity-40"
        >
          {busy ? "…" : "Send"}
        </button>
      </form>
    </div>
  );
}
