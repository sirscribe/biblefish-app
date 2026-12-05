# Biblefish — context for Claude

AI-guided Bible exploration. Live in private alpha at **https://www.biblefish.org**.
Repo: `github.com/sirscribe/biblefish` — the only one. Vercel deploys from it. The `biblefish` org
is retired (ADR-025 reverses ADR-009 and ADR-024).

## Read first

- [docs/STRATEGY.md](docs/STRATEGY.md) — the argument for what we build first
- [docs/DECISIONS.md](docs/DECISIONS.md) — 26 ADRs. **Check before proposing an architectural
  change**; most things have already been argued.
- [docs/GUARDRAILS.md](docs/GUARDRAILS.md) — hard product requirements, not aspirations
- [docs/ROADMAP.md](docs/ROADMAP.md) — what is done and what is next

## The one rule

**The Bible is the destination. We are the trailhead.** A feature that makes someone read less
Scripture and more Biblefish is a bad feature regardless of its metrics. The measurable form is
`verse_opens` per session.

## Hard constraints

1. **No copyrighted Bible text anywhere** — not in prompts, databases, caches, logs, test fixtures
   or commits. Berean Standard Bible (CC0) is the canonical internal text; everything else is a
   `bible.com` deep link. See [docs/BIBLE-TEXT.md](docs/BIBLE-TEXT.md).
2. **The model never quotes Scripture.** It emits references; our code retrieves and verifies the
   text before rendering. Any path skipping the verifier is a critical bug (ADR-007).
3. **Safety is enforced in code, never in the prompt** (ADR-018). Crisis detection runs before the
   model and prevents it being called at all.
4. **Never solicit personal details.** Ask about the text or what the reader thinks — never their
   circumstances, relationships or history. Volunteered disclosure is received, not drawn out.
5. **Not on YouVersion Platform** for the engine (ADR-003). Deep links need no agreement.

## Shape of the thing

```
apps/web        Next.js 16 + React 19 + Tailwind 4. UI only.
apps/cli        `npm run chat` — terminal conversation, good for prompt work
packages/core   THE ENGINE. No React, no Next, no DOM.
                socratic/ (prompt, converse, display) · citation/ (verifier) · guardrails/ (crisis)
packages/bible  canon, reference parser, SQLite resolver, retrieval
supabase/       migrations — run by hand in the SQL editor
docs/           vision, strategy, architecture, guardrails, design, ADRs
```

**Architectural rule:** all study logic lives in `packages/core` with no React/Next/DOM
dependencies, and the web app talks to a real HTTP API. That is what makes native mobile a UI
project rather than a rewrite (ADR-006). Hold this line.

Models: `claude-opus-5` for conversation (adaptive thinking, streaming, **prompt caching
mandatory**); `claude-haiku-4-5` for mechanical work. Cost lever order is in ADR-013 — free wins,
then effort, then model choice last.

## Commands

```
npm run ingest   build the Bible DB from committed sources (~5s, needed before tests)
npm test         176 tests
npm run chat     terminal conversation
npm run dev      web app on :3000
```

One `.env.local` at the repo root serves everything; the web app reads it via `next.config.ts`.

## Current state (2026-09-26)

Phase 0 complete. Phase 1's infrastructure is in place. **The alpha has not been shared with
anyone yet.**

The front door is `/`: sign in, or create an account (name, email, password, and the access code).
`/explore` is the conversation. The header can start a new one, and light/dark is a switch rather
than a text link. The empty state asks "What's on your mind?" `/conversations` lists that account's
own threads; opening one continues it at `/explore/[id]`. There is no delete — those transcripts
are the eval set until the suite exists. `/gate`, `/study`, and `/admin/login` redirect. The landing
page stays Navy. Brand, PWA, and Open Graph are shipped.

Accounts (ADR-026; `supabase/migrations/0004_accounts.sql` is applied on the live project, and
public Supabase signup is off):

- **reader** — Explore, and their own past conversations. This is what signup creates.
- **reviewer** — `/admin`, read only: transcripts, flags, crises, spend, people.
- **admin** — a reviewer who can also change roles, turn an account off, and set a password.
  The first admin is whoever signs up with `ADMIN_EMAIL`.

Spend caps are per account and deployment-wide. The people list shows conversations, messages,
verses opened, and cost.

Done: citation verifier (31,102 BSB verses, 344,794 cross-references), Socratic conversation,
crisis detection in code, accounts, transcript capture to Supabase, admin review at `/admin`.

**Not done, roughly in priority order:**

- **The eval suite.** Eight behavioural rules enforced by one prose prompt, none measured. Several
  prompt changes have shipped on the strength of two or three hand-checked conversations, which is
  exactly how prompts quietly get worse. Build it from real alpha transcripts (GUARDRAILS §7).
- **Second-tier crisis classifier** (T7) before the alpha widens past the first group.
- Non-code items only Stephen can do: statement of faith, theological advisor, Lakepointe
  permission, trademark check. All in [docs/OPEN-QUESTIONS.md](docs/OPEN-QUESTIONS.md).
- The share artifact — Phase 2's centrepiece and the growth engine the whole strategy rests on.

## Working style

- New ideas mid-phase go to [docs/OPEN-QUESTIONS.md](docs/OPEN-QUESTIONS.md), not into the sprint.
  The likeliest failure mode is Phase 1 expanding until it never ships.
- Architectural decisions get an ADR. Record the failures too — ADR-017 lists four heuristics that
  did not work, so nobody tries them again.
- Volunteer team, mixed skill. Prefer boring and popular over elegant and obscure.
- Donor-funded, so opex is existential. Prompt caching is a requirement, not an optimization.
- **Verify in the real environment.** Curl tests passing is not the same as the browser working;
  that gap has already produced one shipped bug.

## Source material

[conversations-analysis.md](docs/research/conversations-analysis.md) is the teardown of the early
conversations this product came from, and most product decisions trace back to it. Consult it
before proposing feature changes. The original transcripts are not in this repo.
