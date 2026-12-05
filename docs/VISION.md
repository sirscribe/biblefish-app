# Vision

## The problem

Many Christians want to be "in the Word," but reading line by line often feels like a chore.
Existing tools — the YouVersion Bible App, reading plans — help enormously, but they mostly center
on **consumption**: read today's chapter, check the box. Many believers have never been shown other
ways to explore Scripture. So when reading feels dry, they assume the problem is them.

It isn't. They've been handed one method and told it's the only door.

## The idea

A website and app that uses AI and proven learning science to make Bible study **curious, personal,
and engaging**. The AI acts as a Socratic guide: it asks more than it tells, and every feature is
designed to send people *into* the text, not replace it.

## The non-negotiable

> **The Bible is the destination. We are the trailhead.**

If a feature makes someone read less Scripture and more Biblefish, it is a bad feature no matter how
well it performs. This single rule settles most design arguments. Write it on the wall.

## Study modes (the full ambition)

These come from a framework our church (Lakepointe) teaches — see
[research/study-methods.md](research/study-methods.md). We are not inventing pedagogy; we are
making established pedagogy interactive.

| Mode | Guiding question | Best for |
|------|------------------|----------|
| **Devotional (SOAP)** | How can I respond to what God has said today? | Daily reading, moving quickly |
| **Inductive** | What does this passage communicate? | Deep passage and book study |
| **Deductive (Systematic/Topical)** | What does Scripture teach about this topic? | Doctrine, "what about anxiety?" |
| **Biblical theology** | How does this theme develop across Scripture? | Temple, lamb, exile, kingship |
| **Story & character** | What was it like to be them? | David, Ruth, Peter as narrative arcs |

**We will not ship all five at once.** See [STRATEGY.md](STRATEGY.md) for the launch wedge and the
reasoning. This table is the destination, not the v1 scope.

## Built on how people actually learn

- **Curiosity-driven questions** over delivered conclusions
- **Discovery** — the reader finds the answer; we hold the flashlight
- **Spaced review** so insights stick instead of evaporating by Thursday
- **Autonomy** — freedom to choose your own path through the text
- **Social learning** — group discussion for depth and accountability

## Key features (eventually)

- Tap any verse to ask a question, answered from Scripture and cross-references
- Maps, timelines, and cultural notes on demand
- A personal journal that connects insights over time
- Small-group mode with shared study threads and discussion prompts

## Why now

1. **AI makes personalized Socratic guidance possible at scale** for the first time.
2. **Public-domain modern translations exist.** The Berean Standard Bible went CC0 in April 2023 —
   a readable modern English text we may legally store, index, quote, and reason over. This removes
   the licensing wall that blocked projects like this for decades. See [BIBLE-TEXT.md](BIBLE-TEXT.md).
3. **The trust gap is wide open.** YouVersion's CEO has publicly stated that leading AI models
   misquote Scripture 15–60% of the time, and YouVersion has deliberately *not* shipped a public
   Scripture chatbot because of it. A product whose defining property is *provably accurate
   quotation* is aimed directly at the space's biggest stated objection.
4. **A small team can realistically build and sustain this.**

## Guardrails

A clear statement of faith. AI answers grounded in and cited to Scripture, with every citation
mechanically verified. Multiple views presented fairly on contested issues. A consistent aim of
drawing people into the Bible itself. See [GUARDRAILS.md](GUARDRAILS.md) — these are engineering
requirements, not aspirations.

## What success looks like

Not downloads. Not DAU. **Someone who used to feel guilty about the Bible now feels curious about
it** — and their small group has something real to talk about on Tuesday night.

Leading indicator we can actually measure: *verses opened per session* and *conversations shared to
a group*. If those two go up, we're working. If session length goes up but verses opened goes down,
we've built the wrong thing and should be alarmed.
