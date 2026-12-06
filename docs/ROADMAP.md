# Roadmap

*Dates assume nights-and-weekends volunteer capacity, which is the honest planning assumption. Each
phase has an exit criterion. **Do not start the next phase until the current one's criterion is
met** — that discipline is the whole point of phasing.*

---

## Phase 0 — Foundation · Sep 25 → Oct 9 (2 weeks)

Decisions and setup. No product code yet, and that is fine.

- [x] Read the YouVersion Platform terms in full; analysis in [BIBLE-TEXT.md](BIBLE-TEXT.md) (ADR-003 amended, ADR-012 added)
- [x] GitHub org `biblefish` created, repo pushed, CI and issue templates in place
- [x] Scaffold the monorepo per [ARCHITECTURE.md](ARCHITECTURE.md) §2 — `packages/bible`, `packages/core`
- [x] Ingest BSB and TSK cross-references — 31,102 verses, 344,794 cross-refs, FTS search.
      SQLite for now (ADR-015); Supabase and embeddings move to Phase 1 when multi-user state needs them.
- [x] **Build the citation verifier first.** Parser, resolver, comparator, tests. Before any UI.
- [ ] Choose a statement of faith with a pastor's input
- [ ] Ask Lakepointe for permission to use their study-method content
- [ ] Recruit 1–2 volunteer devs and 1 theological advisor
- [x] biblefish.org live — landing page, access gate, conversation, admin review

**Exit criterion:** the verifier correctly resolves and validates a test set of 200 references,
including deliberately malformed and hallucinated ones. **Met 2026-09-25** — 63 tests pass, including a 222-reference sweep across the canon, all 16
verses BSB omits, and fabricated references that must not resolve.

> Building the verifier before the UI is deliberate. It is the moat, it is the riskiest technical
> piece, and every other component depends on its interface. If it turns out to be hard, we want to
> know in week one rather than week six.

---

## Phase 1 — Private alpha · Oct 10 → Nov 21 (6 weeks)

> **Status 2026-09-26:** built and deployed, but **not yet shared with anyone.** The clock on
> the exit criterion starts when the first invitation goes out, not when the code shipped.

**One mode: Conversations.** Roughly 20 users — Stephen's life group and a few others.

Must have:
- [x] Socratic conversation, streaming, Opus 5, prompt caching verified working — CLI spike,
      `npm run chat`. Cache hits confirmed on every turn after the first.
- [x] Every citation verified and tap-to-expand, plus a `bible.com` deep link out
- [x] **Crisis detection and routing, as code** — input-side check that short-circuits the
      conversation model (ADR-020). 39 tests, nineteen of which are biblical phrasings that must
      *not* fire. No longer blocks the alpha.
- [ ] Contested-doctrine handling
- [x] Accounts: email and password, access code required to sign up, roles reader / reviewer /
      admin (ADR-026), and a self-serve password reset (ADR-027). The code is the invitation,
      not the login.
- [x] Dark mode, responsive layout, and PWA install (manifest, service worker, icons). The
      landing page stays Navy; the theme switch is on Explore and in review.
- [x] Daily spend caps — per account *and* deployment-wide (`lib/budget.ts`)
- [x] `verse_opens` and `usage_daily` instrumented, plus full transcript capture to Supabase
- [x] Flag button on every response, collected at `/admin` with the exchange that prompted it
- [ ] **Model and effort sweep against the eval suite** (ADR-013) — build the eval from real alpha
      transcripts, then measure Opus 5 / Sonnet 5 / Haiku 4.5 across effort levels, scoring
      anti-sycophancy specifically. Decide the production model on data before Phase 3 scale makes
      it a real bill.

Explicitly not in Phase 1: groups, journal, other study modes, voice, sharing.

**Exit criterion — the real test:** at least **10 of 20 users return unprompted within a week**, and
weekly transcript review shows the guide sending people into the text rather than lecturing them.

If that fails, do not proceed to Phase 2. Diagnose, or change the wedge to Biblical Theology threads
per [STRATEGY.md](STRATEGY.md) §1.

---

## Phase 2 — The sharing loop · Nov 24 → Jan 16 (8 weeks, holidays included)

This phase tests the thesis that made us choose Conversations: *does it spread?*

- [ ] **Share artifact** — a beautiful, quotable transcript at a public URL. The thing Stephen made
      by hand, made automatic. This is the centerpiece.
- [ ] Groups: invite code, shared threads, discussion prompts on a shared artifact
- [ ] Journal: save an insight, tie it to a verse
- [ ] Spaced review: "three weeks ago you wrote this about Exodus 16"
- [ ] Push-to-talk input and read-aloud output
- [ ] Apply to YouVersion Platform for written AI approval, demonstrating that the verifier meets
      the word-for-word standard in their own exception
- [ ] Expand to 3–5 small groups (~50 users)

**Exit criterion:** at least 30% of conversations get shared, and shared artifacts generate actual
group discussion. Sharing is the growth engine — if it does not work, growth has to be bought, and
we cannot afford to buy it.

---

## Phase 3 — Public beta · Jan 19 → Mar 27

- [ ] Biblical Theology threads, authored for the themes Phase 1–2 data shows people actually chase
- [ ] Inductive mode (guided observe → interpret → apply)
- [ ] Open registration, public launch
- [ ] Donor page live; fiscal sponsorship in place
- [ ] Church pilot conversations begin
- [ ] Capacitor wrapper evaluated for the app stores

**Exit criterion:** 500 users, sustainable unit economics, first recurring donors.

---

## Later — not scheduled, deliberately

Topical trails · Story and character mode · Maps, timelines, cultural notes · Hands-free driving
mode · Native apps via Expo · Church dashboards · Additional languages

Adding a date to any of these before Phase 2 exits is planning fiction.

---

## Standing rhythm

- **Weekly:** review real transcripts. Non-delegable, never skipped.
- **Weekly:** 30-minute team sync. Short and regular beats long and occasional for volunteers.
- **Monthly:** theological advisor reviews prompts, taxonomy, and a transcript sample.
- **Per phase:** update [DECISIONS.md](DECISIONS.md) and prune [OPEN-QUESTIONS.md](OPEN-QUESTIONS.md).

## A note on pace

This plan is aggressive for a volunteer team, and the most likely failure mode is not moving too
slowly — it is Phase 1 quietly expanding until it never ships. When something new gets proposed
mid-phase, the default answer is [OPEN-QUESTIONS.md](OPEN-QUESTIONS.md), not the sprint.

Shipping something small to twenty real people in six weeks is worth more than a perfect plan for
five study modes.
