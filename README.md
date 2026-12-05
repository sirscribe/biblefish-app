# Biblefish

An AI guide that asks more than it tells, and sends people into the Bible instead of standing in front of it.

You start with a question. The guide points you at a passage and asks what you see. Every verse on screen is loaded from the public-domain Berean Standard Bible and checked before it is shown. Other translations open on bible.com. The model does not supply the wording.

**Screenshot:** placeholder. Add a capture of the explore screen at `docs/screenshot.png`.

## Stack

TypeScript monorepo. Next.js 16, React 19, and Tailwind 4 in `apps/web`. The study logic lives in `packages/core`, with no React. Bible text and cross-references live in `packages/bible` and are built into a local SQLite file. Accounts and saved conversations use Supabase. The site is hosted on Vercel.

## How AI is used

Conversation is sent to Anthropic Claude (`claude-opus-5`). The model returns verse references. Our code loads the text and verifies it before rendering. A crisis check runs in code first, and it does not call the model when that check trips.

## Live

https://www.biblefish.org

Private alpha. Creating an account requires an access code.

## Run it locally

Node 22.5 or newer.

```bash
npm install
cp .env.example .env.local
```

Fill in `.env.local`. You need your own Anthropic key, a Supabase project, an access code, an admin email, and a session secret. Run the SQL files in `supabase/migrations/` in the Supabase SQL editor, and turn off public signup there.

```bash
npm run ingest   # builds the local Bible database from the committed sources
npm run dev      # http://localhost:3000
npm run chat     # the same guide in the terminal
npm test
```

## Status

Private alpha. Conversations, accounts, citation checks, and admin review are in place. Still ahead: an eval suite for the guide's behavior, and a page someone can share after a conversation.

Project notes are in `docs/`. Start with `docs/VISION.md` and `docs/GUARDRAILS.md`.

## Data and licenses

The MIT license covers the code only.

The Berean Standard Bible text in `packages/bible/data/bsb.txt` is public domain (CC0).

The cross-reference data in `packages/bible/data/xrefs.zip` is the Treasury of Scripture Knowledge set published by [OpenBible.info](https://www.openbible.info/labs/cross-references/), under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). That license stays with the data.

No third-party images are included.
