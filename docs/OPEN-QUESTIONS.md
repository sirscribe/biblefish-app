# Open Questions & Parking Lot

*The pressure valve. When a good idea arrives mid-phase, it goes **here**, not into the sprint.
Nothing is lost, and Phase 1 still ships.*

Review and prune at each phase boundary. Move resolved items into [DECISIONS.md](DECISIONS.md).

---

## Blocking — needed before or during Phase 0

| # | Question | Owner | Notes |
|---|----------|-------|-------|
| ~~B1~~ | ~~Read the YouVersion Platform terms verbatim~~ | Stephen | **Resolved 2026-09-25.** Full terms (rev. 2026-08-17) read and analyzed in [BIBLE-TEXT.md](BIBLE-TEXT.md). ADR-003 amended, ADR-012 added. The clause is narrower than the search summaries suggested and contains a verbatim-Scripture exception. |
| B8 | Have a lawyer read the YouVersion AI exception | Stephen | Does "AI Technology may be used to retrieve and display Scripture text verbatim" cover a Socratic dialogue in which every displayed verse is verbatim, or only a narrow lookup function? We are proceeding on the conservative reading, so this is **not blocking v1** — but it determines whether the Phase 2 approval request is a formality or a real negotiation. Worth folding into the entity-formation consultation. |
| ~~B9~~ | ~~Crisis detection as code~~ | — | **Done 2026-09-25.** `packages/core/guardrails/crisis.ts`, 39 tests, model never called when it fires. See ADR-020. No longer blocks the alpha. |
| B2 | Which statement of faith? | Stephen + pastor | Lausanne Covenant / NAE / Apostles' Creed + Scripture clause. Adopt, don't invent. |
| B3 | When does the repo move to an org or nonprofit entity? | Stephen | **Reframed 2026-09-26.** ADR-025 consolidated on the personal repo `sirscribe/biblefish` and retired the org, because the org's benefits were all future-tense and the two-repo mirror caused real confusion. The triggers to revisit: the second developer joins, or the nonprofit entity exists. GitHub's transfer sets up URL redirects, so moving later is cheap. |
| B4 | Is `biblefish` clear for trademark? Any conflicting ministry using the name? | Stephen | Cheap to check now, expensive to discover after launch. |
| B5 | Permission from Lakepointe to use their study-method content | Stephen | Likely granted gladly; also a relationship opportunity. |
| B6 | Who are the first 2–3 volunteer devs, and what can each actually commit weekly? | Stephen | Plan to real capacity, not hoped-for capacity. |
| B7 | Who is the first theological advisor? | Stephen | Easier to recruit to a working prototype than to a pitch — but ask early. |

## Product

| # | Question | Notes |
|---|----------|-------|
| P1 | What is the empty state? | The hardest UX problem in the product. A blank chat box asking "what are you curious about?" will freeze most people. Options: a daily provocative question, a "I'm wondering about…" prompt chip set, or start from a verse. **Prototype at least three.** |
| P2 | How does a conversation *end* well? | Stephen's transcripts have a natural resolution. Does the AI propose "want to capture this?" Does it detect a landing point? This is where the share artifact is born. |
| P3 | How much should it push back? | The transcripts work *because* the AI challenged him. Too much is obnoxious, too little is sycophantic and useless. Needs tuning against real reactions. |
| P4 | Should the AI have a name and persona? | "Gemmy" in the transcripts had warmth. A named guide is more engaging and also more anthropomorphic — risk of people relating to it as a spiritual authority. Lean understated. |
| P5 | What does the share artifact look like? | Stephen hand-formatted his into a readable dialogue. Study that format closely — he solved this already. Web page? Image? Copyable text for a group chat? |
| P6 | Do we keep the dialogue transcript format, or summarize? | The dialogue *is* the artifact's appeal. Probably keep it, lightly edited. |
| P7 | Onboarding: how do we convey "this is not a reading plan" in 10 seconds? | |
| P8 | Anonymous-first, or sign in to start? | Anonymous lowers friction but loses the person if they close the tab. Maybe: anonymous until the first thing worth saving. |
| P9 | When can a reader delete a conversation? | Not yet. The rows are the eval set (GUARDRAILS §7), and a first-use conversation cannot be collected twice. Readers can reopen their own at `/conversations` (2026-09-26). Share (P5) can hang off the same id. |

## Technical

| # | Question | Notes |
|---|----------|-------|
| T1 | Retrieval strategy: embeddings, cross-ref graph, or both? | Probably both — embeddings for "what's related", TSK graph for "what did the tradition connect". Compare against an eval. |
| ~~T2~~ | ~~Streaming with post-hoc verification~~ | **Resolved 2026-09-25.** Stream, then send the verified text and let the client swap it. Safe by construction: the guide never types Scripture, so the worst briefly visible is a wrong reference. See ADR-022. |
| T3 | Conversation memory across sessions? | "Last month you were wrestling with money and trust" is powerful and also the kind of thing that feels invasive if done clumsily. |
| T4 | Voice: Web Speech API vs Whisper? | Web Speech is free and instant; Whisper is far more accurate on biblical proper nouns. Probably Whisper. |
| ~~T5~~ | ~~Do we need our own reader for the BSB?~~ | **Resolved 2026-09-25** by using the spike. Yes, partially: a reader who asks to see a passage gets it inline; bouncing them to a browser mid-conversation breaks flow badly. Guide-cited references stay links. See ADR-017. A full chapter reader is still not planned. |
| T6 | Offline: how much of the PWA works on a plane or in a dead zone? | Saved conversations and journal, at minimum. |
| T9 | `messages.turn` collides after ten exchanges | **Found 2026-09-26.** The chat route sets `turn` from the length of the history the client sent, and `parseHistory` caps that at 20 — so turn stops increasing and every later turn reuses 20 and 21. The app reads transcripts by `created_at` and works, but the `transcripts` view in 0001 orders by turn and scrambles long conversations. Matters because the eval suite is built from those transcripts. Flags deliberately key on `message_id` instead, so they are unaffected. Fix: derive the turn server-side from the stored count. |
| T7 | Second-tier crisis classifier | The deterministic patterns catch explicit statements only; oblique distress ("I can't do this anymore", "what is the point of any of it") is left to the system prompt, which a jailbreak can route around. A cheap Haiku call running *alongside* the conversation request would cost no latency on normal turns. Do before the alpha widens beyond the first group. |
| T8 | Crisis resources outside the US | Everything is US-only today (988, 741741, 1-800 numbers). Real the moment anyone abroad uses it. |
| T9 | Output-side crisis and harm check | Crisis detection reads the reader's message; nothing inspects what the guide says back. |

## Strategic

| # | Question | Notes |
|---|----------|-------|
| S1 | Fiscal sponsor, or straight to 501(c)(3)? | See [FUNDING-AND-LEGAL.md](FUNDING-AND-LEGAL.md). |
| S2 | Does the tentmaking services business come first, alongside, or later? | It funds the work but competes for the same hours. Being honest about capacity matters more than the org chart. |
| S3 | Open source the whole thing, or keep it closed? | Open source fits the ministry ethos, aids recruiting, and builds trust in the guardrails. Risks: someone strips the guardrails and ships a worse version under a similar name. Possible middle path: open core, closed prompts and taxonomy. |
| S4 | Which church partners for the first pilot? | Lakepointe is the obvious first conversation. |
| S5 | Apply for Anthropic / Vercel / Supabase nonprofit credits — when? | Once an entity exists. Could materially change the cost picture. |
| S6 | Is there a Gloo AI hackathon or similar worth entering? | Research surfaced a Gloo "Scripture in New Frontiers" challenge and an October 2026 Gloo AI hackathon. Possible exposure, funding, and YouVersion relationship-building. Worth 30 minutes of investigation. |

## Ideas not yet evaluated

Kept so they stop occupying working memory. No commitment implied.

- Weekly "Conversations" digest email — the format already proved shareable
- A "wondering" inbox: capture a stray question now, explore it later
- Group leader mode: turn a shared artifact into discussion questions automatically
- Original-language word study (Strong's is public domain)
- Reading-plan companion: bring your YouVersion plan, we add the curiosity layer
- Kids / youth mode
- Sermon companion: take notes during a sermon, explore the passages afterward
- "Explain this verse to me at three depths"
- Audio-first conversation as a drive-time podcast you can interrupt
