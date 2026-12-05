# Architecture

*Written 2026-09-25. Decisions here are recorded in [DECISIONS.md](DECISIONS.md).*

Three constraints drive every choice below:

1. **Ship in weeks, not months.** Momentum is survival for a volunteer project.
2. **Volunteer contributors of mixed skill.** Boring, popular, well-documented tools win over
   elegant, obscure ones. Every hour a contributor spends learning our stack is an hour not spent
   shipping.
3. **Donor-funded, so opex is existential.** A clever architecture that costs $3k/month is a worse
   architecture than a dull one that costs $200.

---

## 1. Stack

| Layer | Choice | Why |
|-------|--------|-----|
| Web app | **Next.js (App Router) + TypeScript** | Largest contributor pool of any framework. Excellent streaming support. |
| Styling | **Tailwind + shadcn/ui** | Fast, consistent, copy-paste components. A non-designer can produce something decent. |
| Hosting | **Vercel** | Zero-config, free tier covers alpha, previews per PR — invaluable with volunteers. |
| Database / auth / storage | **Supabase** (Postgres, pgvector, Auth, RLS, Realtime, Storage) | One dependency covers five needs. Realtime is required for group threads. Self-hostable escape hatch matters for a ministry that should outlive any vendor. |
| AI | **Anthropic SDK directly** | See §4. |
| PWA | **Serwist** | Maintained successor to next-pwa; offline shell and installability. |
| Monorepo | **npm workspaces** | Built into Node, so contributors need no extra install step. Revisit Turborepo if build times justify it. |
| Errors / analytics | **Sentry + PostHog** | Both have real free tiers and nonprofit programs. |

**Considered and rejected:** Convex (nicer DX, more lock-in, smaller contributor pool);
Firebase (weak relational modelling; we need real joins across verses, refs and notes);
SvelteKit/Remix (better in places, smaller volunteer pool); LangChain (adds a large abstraction over
what is fundamentally a few well-structured API calls — write the 200 lines ourselves and keep them
readable).

---

## 2. Repo layout

The most important architectural decision in this document is that **all study logic lives outside
the web app**, so adding native mobile later is a UI project rather than a rewrite.

```
biblefish/
├── apps/
│   ├── web/                  # Next.js — UI only, no business logic
│   └── mobile/               # Expo — added later, consumes the same packages
├── packages/
│   ├── core/                 # ★ THE ENGINE. No React, no Next, no DOM.
│   │   ├── socratic/         #   conversation state machine + prompts
│   │   ├── citation/         #   reference parser + the verifier
│   │   ├── guardrails/       #   crisis detection, contested-doctrine taxonomy
│   │   └── artifact/         #   shareable-transcript generation
│   ├── bible/                # BSB access, ref normalization, cross-ref graph, search
│   ├── api-client/           # typed HTTP client
│   └── ui/                   # shared primitives (web-first, RN later)
├── supabase/
│   ├── migrations/
│   └── seed/                 # BSB ingest, TSK cross-refs, embeddings
├── docs/
└── evals/                    # ★ theological + citation regression suite
```

**The rule:** if a function would be equally correct in a phone app, a CLI, or a Discord bot, it
belongs in `packages/core`. `apps/web` renders and routes; it does not think.

Corollary: the web app talks to a **real HTTP API** (route handlers under `apps/web/app/api/`), not
Server Actions scattered through components. Server Actions are pleasant but they are a
Next.js-shaped door that a phone cannot walk through.

---

## 3. Data model (first pass)

The alpha's real tables are `supabase/migrations/`. Accounts are live there: `profiles` holds
email, display name, and a role of `reader`, `reviewer`, or `admin` (ADR-026, migration 0004).
The sketch below is the later product — groups, journal, artifacts — not a second schema to build
now.

```sql
-- Scripture (seeded, read-only)
verses          (id, book, chapter, verse, text, translation, embedding vector(1536))
cross_refs      (from_verse_id, to_verse_id, votes, source)

-- People
profiles        (id, display_name, created_at)          -- Supabase auth
groups          (id, name, invite_code, created_by)
group_members   (group_id, profile_id, role)

-- The product
conversations   (id, profile_id, title, mode, status, created_at)
messages        (id, conversation_id, role, content, citations jsonb, verified bool)
artifacts       (id, conversation_id, slug, title, body_md, visibility, created_at)
verse_opens     (id, profile_id, verse_id, conversation_id, at)   -- ★ our north-star metric
journal_entries (id, profile_id, verse_id, body, conversation_id, created_at)
group_threads   (id, group_id, artifact_id, created_at)
thread_posts    (id, thread_id, profile_id, body, created_at)

-- Operations
usage_daily     (profile_id, date, input_tokens, output_tokens, cents)  -- ★ budget enforcement
```

Two tables carry outsized weight. `verse_opens` is how we prove the product sends people into the
Bible rather than substituting for it — the one number that tells us whether we are honouring the
vision. `usage_daily` is how we avoid an unbounded bill. Build both on day one; retrofitting
metrics and budgets is miserable.

Row Level Security on from the start. Retrofitting RLS onto a live app with group sharing is a
security incident waiting to happen.

---

## 4. The AI pipeline

### Model choice

| Job | Model | Rationale |
|-----|-------|-----------|
| Socratic conversation | **`claude-opus-5`** | The product *is* the quality of these questions. This is the worst place to economize. |
| Reference extraction, tagging, titling, summarizing | **`claude-haiku-4-5`** | Mechanical work at 1/5 the input cost and 1/5 the output cost. |
| Embeddings | Voyage or OpenAI `text-embedding-3-small` | Cheap; run once at seed time. |

Settings: `thinking: {type: "adaptive"}`, streaming always (a Socratic pause should feel like
thought, not like a hang), `output_config: {effort: "medium"}` as the starting point for chat — tune
against the eval suite rather than guessing.

### Request shape

```
[ system: identity + Socratic rules + guardrails ]  ← cached, ~3-4k tokens, never changes
[ system: contested-doctrine taxonomy            ]  ← cached, changes rarely
[ retrieved BSB passages + cross-refs            ]  ← cached per conversation
[ conversation history                           ]  ← volatile
[ user turn                                      ]  ← volatile
```

Stable content first, volatile last, `cache_control` breakpoints after the stable blocks. This
ordering is not a micro-optimization — see the cost table below.

### The citation verifier (the moat, in code)

This is the part to get right before anything else.

```
model output
  → parse every Scripture reference (regex + normalizer, handles "Jn 3:16", "1 Cor 13", ranges)
  → resolve each against the BSB tables
  → for any quoted text: compare to the stored verse
  → mismatch or unresolvable?
      → strip the claim and regenerate once
      → still failing? drop the citation, log it, flag for review
  → render with a verified badge + tap-to-open
```

Deterministic, fast, and independently testable. It never lets a hallucinated reference reach a
user. Note the design consequence: **we prompt the model to emit references, not quotations.** Our
code supplies the words of Scripture. The model never types them.

---

## 5. Cost model

Rates: Opus 5 `$5 / $25` per million input/output tokens; Haiku 4.5 `$1 / $5`.

One Socratic turn: roughly 6k input tokens (system + guardrails + retrieved passages + history) and
~400 output tokens.

| Scenario | Per turn | 15-turn session |
|----------|---------:|----------------:|
| Opus 5, no caching | ~$0.040 | ~$0.60 |
| Opus 5, prompt caching on the stable prefix | ~$0.015 | **~$0.23** |
| Haiku 4.5 for the same turn (quality unacceptable for the main loop) | ~$0.008 | ~$0.12 |

At 1,000 active users doing 4 sessions a month: **~$900/month uncached, ~$350/month cached.** For a
donor-funded ministry that difference is a part-time salary. Three consequences:

1. **Prompt caching is not an optimization, it is a requirement.** Verify it works by asserting
   `usage.cache_read_input_tokens > 0` in a test. A stray timestamp in the system prompt silently
   destroys the cache and quintuples the bill with no error message.
2. **Per-user daily token budgets from day one.** Free and unlimited is a promise we cannot keep. A
   generous cap nobody normally hits is honest; a surprise shutdown is not.
3. **Route mechanical work to Haiku.** Titling a journal entry does not need Opus.

**Before reaching for a cheaper model, read [ADR-013](DECISIONS.md).** The levers have an order —
free wins (caching, retrieval discipline, output brevity, history windowing), then `effort`, then
model choice last. Two things worth knowing up front: our product *wants* short replies, which makes
our cost profile unusually favourable; and `effort: "medium"` in the table above is a guess awaiting
measurement, not a tuned value. The comparison, if it comes to it, is roughly Opus 5 $0.21 per
session, Sonnet 5 $0.09, Haiku 4.5 $0.04 — decided by eval sweep in Phase 1, not by argument.

Also: Anthropic, Vercel, and Supabase all have nonprofit/startup credit programs. Apply once the
entity exists — see [FUNDING-AND-LEGAL.md](FUNDING-AND-LEGAL.md).

---

## 6. The mobile path

**Decision: PWA now, defer the native choice, keep it cheap to make later.**

| Option | Speed | Ceiling | Verdict |
|--------|-------|---------|---------|
| PWA only | Fastest | No App Store presence; iOS push and background are limited | **v1** |
| PWA + Capacitor wrapper | Fast | Ships to both stores from the same code | **v2 — most likely** |
| Expo / React Native | Slow now | Genuinely native feel, best voice and background audio | v3, only if the product earns it |

**The honest risk with Capacitor:** Apple's App Store guideline 4.2 rejects apps that are little
more than a repackaged website. Thin wrappers do get rejected. The mitigation is to make the app
genuinely app-like — push notifications for spaced review, offline reading of saved conversations,
a share extension ("send this verse to Biblefish"), background audio, a home-screen widget. Each is
worth building on its own merits, which is the tell that this is the right path rather than a
loophole.

**What keeps the door open:** all logic in `packages/core`, a real HTTP API, and no Next-specific
primitives in shared code. If we hold that line, an Expo app is a new UI over an existing engine. If
we do not, it is a rewrite. This costs us almost nothing today and saves months later.

Voice deserves a note. The founding use case happened *while driving*. v1 should ship push-to-talk
input (Web Speech API, Whisper fallback) and read-aloud output, which is most of the value for a
fraction of the work. True hands-free conversation is a v2 feature and probably the single most
compelling reason to go native.

---

## 7. Engineering practices

Calibrated for volunteers, not for a funded team:

- **`main` is always deployable.** PRs with Vercel preview links; one review before merge.
- **TypeScript strict mode**, Zod at every boundary. Types are free documentation for drive-by
  contributors.
- **Tests where correctness is load-bearing** — the citation verifier, the reference parser, the
  guardrail classifiers. Not everywhere. Volunteer time is the scarcest resource we have.
- **`evals/` is CI.** A change that regresses theological accuracy or citation integrity fails the
  build like any other test. This is the practice that lets us move fast without being reckless.
- **Every secret in Vercel/Supabase env vars.** Never in the repo. One leaked Anthropic key can
  drain the budget.
- **ADRs in [DECISIONS.md](DECISIONS.md).** When a new contributor asks "why Supabase?", the answer
  should be a link, not a meeting.
