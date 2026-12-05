import type { PassageRef } from "@biblefish/bible";
import type { TextResolver } from "@biblefish/core";
import { describe, expect, it } from "vitest";

import {
  assembleTranscript,
  conversationTitle,
  isConversationId,
  titlesByConversation,
  type StoredMessage,
} from "./transcript-view";

const resolver: TextResolver = {
  async getPassage(ref: PassageRef) {
    if (ref.osis === "Acts" && ref.startChapter === 8 && ref.startVerse === 37) {
      return { status: "omitted", note: "Acts 8:37 — omitted here." };
    }
    if (ref.book === "Job") return { status: "found", text: "stored verse" };
    return { status: "not-found" };
  },
};

describe("assembleTranscript", () => {
  it("puts a passage the reader named on the reply that followed", async () => {
    const messages: StoredMessage[] = [
      { id: "r1", role: "reader", content: "Can you show me Job 38:1?" },
      { id: "g1", role: "guide", content: "What is the Lord answering from?" },
    ];

    const entries = await assembleTranscript(messages, resolver);
    expect(entries[1]?.passages).toEqual([
      expect.objectContaining({ text: "stored verse" }),
    ]);
    expect(entries[1]?.passages?.[0]?.ref.book).toBe("Job");
  });

  it("resolves a saved reference from the database and hides a misquote", async () => {
    const messages: StoredMessage[] = [
      { id: "r1", role: "reader", content: "What about the whirlwind?" },
      {
        id: "g1",
        role: "guide",
        content: "Start with Job 38:1.",
        citations: [
          { status: "verified", reference: "Job 38:1", raw: "Job 38:1" },
          { status: "misquoted", reference: "John 3:16", raw: "John 3:16", reason: "words differ" },
        ],
      },
    ];

    const entries = await assembleTranscript(messages, resolver);
    const citations = entries[1]?.citations ?? [];
    expect(citations[0]).toMatchObject({
      status: "verified",
      text: "stored verse",
      reference: expect.objectContaining({ book: "Job" }),
    });
    expect(citations[1]?.reference).toBeNull();
    expect(citations[1]?.text).toBeNull();
  });

  it("keeps a crisis card as the app, without a passage attached", async () => {
    const messages: StoredMessage[] = [
      { id: "r1", role: "reader", content: "Show me Job 38:1. I want to die." },
      { id: "c1", role: "crisis", content: "Call or text 988." },
    ];

    const entries = await assembleTranscript(messages, resolver);
    expect(entries[1]).toEqual({ id: "c1", role: "crisis", text: "Call or text 988." });
  });
});

describe("conversation titles", () => {
  it("uses the earliest reader line and clips a long one", () => {
    expect(conversationTitle("  Why   wilderness?  ")).toBe("Why wilderness?");
    expect(conversationTitle("x".repeat(80)).endsWith("…")).toBe(true);
    expect(conversationTitle("x".repeat(80)).length).toBeLessThanOrEqual(72);

    const titles = titlesByConversation([
      { conversation_id: "a", content: "Second question", created_at: "2026-09-26T12:00:00Z" },
      { conversation_id: "a", content: "First question", created_at: "2026-09-26T11:00:00Z" },
      { conversation_id: "b", content: "Only line", created_at: "2026-09-26T11:30:00Z" },
    ]);
    expect(titles.get("a")).toBe("First question");
    expect(titles.get("b")).toBe("Only line");
  });

  it("accepts a uuid and refuses anything else", () => {
    expect(isConversationId("3f1c0a2e-6b4d-4e8a-9c1f-2a7b8d9e0f11")).toBe(true);
    expect(isConversationId("../admin")).toBe(false);
    expect(isConversationId("not-an-id")).toBe(false);
  });
});
