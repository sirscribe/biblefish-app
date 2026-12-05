# Contributing to Biblefish

Thanks for being here. This is a volunteer ministry project, which shapes how we work: **shipping
beats perfect, momentum beats planning, and nobody should feel bad about a quiet week.**

---

## Before you write code

Read these three, in order. Twenty minutes, and it will save you from building the wrong thing:

1. [VISION.md](VISION.md) — especially the non-negotiable
2. [STRATEGY.md](STRATEGY.md) §1 and §5 — what we are building and what we are deliberately not
3. [GUARDRAILS.md](GUARDRAILS.md) — the rules the product must obey

Then skim [ARCHITECTURE.md](ARCHITECTURE.md) for the repo shape.

## The one rule

> **The Bible is the destination. We are the trailhead.**

If your feature makes someone read less Scripture and more Biblefish, it is the wrong feature no
matter how good the engagement numbers look. This settles most design arguments.

---

## Getting set up

```bash
git clone https://github.com/sirscribe/biblefish.git   # the only repo (ADR-025)
cd biblefish
npm install
cp .env.example .env.local     # ask a maintainer for dev keys
npm run ingest                 # builds the Bible database from the committed sources (~5s)

npm run chat                   # talk to the guide in your terminal
npm run dev                    # the web app on http://localhost:3000
```

`.env.local` needs an `ANTHROPIC_API_KEY`, plus `ACCESS_CODE`, `ADMIN_EMAIL`, and `SESSION_SECRET` for the web app. A new Supabase project also needs `supabase/migrations/0004_accounts.sql` run in the SQL editor, and public signup turned off under Authentication → Providers → Email. Both are already done on the live project. The "Confirm email" switch does not affect these accounts: the server creates them already confirmed.
There is one `.env.local` for the whole repo, at the root — the web app reads it from there.

Designing rather than coding? [DESIGN.md](DESIGN.md) is written for you, and everything visual lives
in one token file.

Stuck for more than 30 minutes? Open an issue. Setup friction is a bug and we want to fix it.

## Workflow

1. Claim an issue by commenting — avoids duplicate work
2. Branch from `main`: `feat/short-description` or `fix/short-description`
3. Open a PR early, even as a draft. A Vercel preview builds automatically.
4. One approving review merges it
5. `main` deploys to production

**Issues labelled `good first issue`** are scoped to be completable in an evening. If you are new,
start there.

## Standards

- **TypeScript strict.** Zod at every boundary.
- **Business logic goes in `packages/core`.** If it would be equally correct in a phone app, a CLI,
  or a Discord bot, it does not belong in `apps/web`. This is what keeps native mobile cheap later —
  please hold the line on it.
- **Tests where correctness is load-bearing:** the citation verifier, the reference parser, the
  guardrail classifiers. Not everywhere. Your time is the scarcest resource this project has.
- **Never commit secrets.** Never commit copyrighted Bible text (see below).
- Prettier and ESLint run on commit. Do not hand-format.

## Three things that are not negotiable

These will block a PR regardless of how good the rest of it is:

1. **No copyrighted Bible text, anywhere.** Not in prompts, databases, caches, logs, test fixtures,
   or commits. Only the public-domain texts in our tables. See [BIBLE-TEXT.md](BIBLE-TEXT.md).
2. **No Scripture reaches a user without passing the verifier.** The model emits references; our
   code supplies the words. Any code path that skips verification is a critical bug.
3. **No weakening of the crisis, contested-doctrine, or pastoral-boundary guardrails** without
   explicit maintainer sign-off. If a guardrail is in your way, that is a conversation to have in an
   issue, not a line to delete.

## Working on prompts

Prompt changes are product changes and get reviewed like code.

- Prompts live in `packages/core/socratic/`, version-controlled like anything else
- **Run the eval suite** (`npm run eval`) before opening a PR — it is CI, and it catches theological
  and citation regressions
- Include before/after example outputs in the PR description
- Substantive changes to tone or theology get a theological advisor's review

## Non-code contributions, genuinely wanted

- **Theological review** — read real transcripts, tell us where we are off
- **Writing** — biblical theology threads (Phase 3), onboarding copy, discussion prompts
- **Design** — see [BRAND.md](BRAND.md); this is a real gap right now
- **Testing** — use it, try to break it, tell us what felt wrong
- **Prayer** — said plainly and meant plainly

## A note on pace

Nobody here is paid. Life, family, and church come first, and a quiet month is not a failure. The
only thing we ask is: **if you have claimed an issue and gone quiet, drop a one-line comment** so
someone else can pick it up. No explanation needed.

## Conduct

Be kind. Assume the best. Disagree about theology without questioning anyone's faith — we serve the
whole church, and that has to be true of how we treat each other, not just what the app outputs.

## Questions

Open a discussion, or ping a maintainer. There are no dumb questions on a project this early —
nobody knows what they are doing yet either.
