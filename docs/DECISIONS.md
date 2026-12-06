# Decision Log

*Append-only. Never delete a decision — supersede it with a new entry and mark the old one. In six
months nobody will remember why, and this file is the answer.*

**Format:** number, date, decision, context, consequences, status.

---

## ADR-001 — Launch with Conversations, not Biblical Theology threads
**2026-09-25 · Accepted · Confirmed by Stephen, 2026-09-25**

**Context.** The vision proposed launching narrow with biblical theology threads. Three transcripts
of unprompted AI Bible conversation were archived and shared to a life group with no product
involved.

**Decision.** Conversations is the v1 wedge. Biblical Theology moves to Phase 3 and will be authored
against real usage data.

**Consequences.** No content pipeline needed to launch. Built-in sharing loop. But we must ship
verified citation, genuine Socratic posture, and the share artifact together — without all three
this is a ChatGPT skin and should not ship. Full argument in [STRATEGY.md](STRATEGY.md) §1.

---

## ADR-002 — Berean Standard Bible (CC0) is the canonical internal text
**2026-09-25 · Accepted**

**Context.** Anything an LLM reads, stores, embeds or quotes must be licensed for that use. BSB was
placed in the public domain on 2023-04-30; licensing is not required for any use.

**Decision.** BSB is stored, embedded, quoted and verified against. WEB and KJV ship as comparison
views. All copyrighted translations are deep links only.

**Consequences.** Complete legal freedom for the AI engine. Users wanting NIV/ESV get a link into
their own YouVersion app — which is also the right ministry posture.

---

## ADR-003 — Do not build the engine on YouVersion Platform
**2026-09-25 · Accepted · Amended 2026-09-25 after reading the full terms · Revisit in Phase 2**

**Context.** The original entry relied on search summaries and characterized the AI clause too
broadly. Stephen supplied the full Terms of Use (revised 2026-08-17). The actual clause prohibits
using *the Tools* with AI Technology "to engage in open-ended chat with a User", with an exception
permitting AI to "retrieve and display Scripture text verbatim… reproduced word-for-word and 100%
accurate to, and unaltered from, the licensed source text." Training AI on the platform is
separately prohibited outright.

The exception describes our verifier's guarantee precisely. It is nonetheless ambiguous whether it
covers a Socratic dialogue in which every displayed verse is verbatim, or only a narrow
retrieve-and-display lookup. We assume the conservative reading until told otherwise in writing.

**Decision unchanged, reasoning sharpened.** Build the engine on CC0 text. Three reasons now stand
independently of the AI clause: the Agreement expressly grants no rights in biblical works (those
run through separate publisher licenses); the license is revocable on 30 days' notice or immediately
at YouVersion's discretion; and it forbids using YV IP to build anything that competes with the
Bible App. Apply for written approval in Phase 2 with a working verifier.

**Consequences.** We forgo their translation catalog for now. Notably, **v1 needs no agreement with
YouVersion at all** — `bible.com` deep links are ordinary hyperlinks, not Tools. When we do apply,
we will be demonstrating compliance with the literal standard in their own exception rather than
asking to be trusted. Full analysis in [BIBLE-TEXT.md](BIBLE-TEXT.md).

---

## ADR-004 — Separate internal (reasoning) text from display text
**2026-09-25 · Accepted**

**Decision.** Public-domain text for everything the AI touches; copyrighted translations exist only
as outbound hyperlinks, never stored, proxied or sent to a model.

**Consequences.** The core legal firewall of the project. Makes ADR-002 and ADR-003 coherent rather
than merely restrictive.

---

## ADR-005 — Next.js + Supabase + Vercel
**2026-09-25 · Accepted**

**Context.** Volunteer team of mixed skill, need to ship fast, donor-funded so opex matters.

**Decision.** Next.js (App Router) + TypeScript + Tailwind + shadcn/ui on Vercel; Supabase for
Postgres, pgvector, auth, RLS, realtime and storage.

**Consequences.** Largest contributor pool; one backend dependency instead of five; free tiers cover
alpha; Supabase is self-hostable if we ever need to leave. Rejected: Convex (lock-in), Firebase
(weak relational modelling), SvelteKit/Remix (smaller volunteer pool).

---

## ADR-006 — All logic in `packages/core`; PWA first, native later
**2026-09-25 · Accepted**

**Context.** Mobile is wanted eventually but choosing a native stack now would slow v1 significantly.

**Decision.** Ship a PWA. Put every piece of study logic in a framework-agnostic `packages/core`, and
expose a real HTTP API rather than Next-only Server Actions. Defer Capacitor vs Expo until Phase 3.

**Consequences.** Costs almost nothing today; makes the later mobile decision a UI project rather
than a rewrite. Known risk: App Store guideline 4.2 can reject thin web wrappers — mitigated by
building genuinely native-feeling features. See [ARCHITECTURE.md](ARCHITECTURE.md) §6.

---

## ADR-007 — Citation verification is a hard requirement, not a feature
**2026-09-25 · Accepted**

**Context.** YouVersion's CEO states the best AI models misquote Scripture 15–60% of the time. It is
the category's central trust problem and its gatekeeper's stated objection.

**Decision.** The model emits references only; our code supplies the text from our database. Every
reference is parsed, resolved and compared before rendering. Failures are stripped and regenerated.
Build the verifier in Phase 0, before any UI.

**Consequences.** Our primary differentiator and the basis of a publishable claim ("0%
misquotation, by construction"). Constrains prompt design: the model may never type Scripture.

---

## ADR-008 — Claude Opus 5 for conversation, Haiku 4.5 for mechanical work
**2026-09-25 · Accepted**

**Context.** The product is the quality of the Socratic questions. Opus 5 is $5/$25 per MTok; Haiku
4.5 is $1/$5. A 15-turn session is ~$0.23 cached, ~$0.60 uncached.

**Decision.** `claude-opus-5` with adaptive thinking and streaming for conversation.
`claude-haiku-4-5` for extraction, tagging, titling, summarization. Prompt caching mandatory, with
a test asserting `cache_read_input_tokens > 0`. Per-user daily budget caps from day one.

**Consequences.** Caching is the difference between roughly $350 and $900 per month at 1,000 users —
a part-time salary for a donor-funded ministry. Revisit if a cheaper model clears the eval bar.

---

## ADR-009 — GitHub organization, not a personal repo
**2026-09-25 · Superseded by ADR-025, 2026-09-26**

**Context.** Stephen asked for the repo under his personal account `sirscribe`. Multiple contributors
are expected, and a nonprofit entity may later need ownership.

**Decision.** Create a free GitHub **organization** (`biblefish`) owned by `sirscribe`, rather than
a repo under the personal account directly.

**Consequences.** Same effective control today; far easier contributor and permission management;
clean transfer to the nonprofit later without changing URLs. Costs nothing.

Done: `github.com/biblefish/biblefish`, private. Deployment needed a workaround — see ADR-024,
and that workaround is what eventually overturned this. ADR-025 consolidates on the personal repo.

---

## ADR-010 — npm workspaces instead of pnpm + Turborepo
**2026-09-25 · Accepted**

**Context.** The original plan specified pnpm + Turborepo. Enabling pnpm via corepack on the dev
machine required administrator rights, which is exactly the kind of setup friction that costs a
volunteer their first evening.

**Decision.** Use npm workspaces, which ship with Node and need no install step.

**Consequences.** One less prerequisite in the contributor onboarding path, and no functional loss at
this size. Revisit Turborepo if build times become a real complaint — the migration is mechanical.

---

## ADR-011 — The parser matches against the canon vocabulary, not a generic word pattern
**2026-09-25 · Accepted**

**Context.** The first implementation of the reference parser used a generic `[A-Z][a-z]+ \d+`
pattern. It failed on "Read 1 Corinthians 13": the generic pattern matched "Read 1" first, swallowed
the numeral, and left "Corinthians 13" to fail as an unknown book. Models write that phrasing
constantly, so this would have silently dropped a large share of real citations.

**Decision.** Generate the matcher's book alternation from `BOOKS` so it can never drift from the
canon, with a second pass using a generic citation-shaped pattern purely to *report* hallucinated
books like "Hezekiah 3:12". Two-letter aliases ("is", "am") require explicit chapter:verse form, so
"I am 3 years old" does not parse as Amos 3.

**Consequences.** Both failure modes are now regression-tested. The two-pass split is worth
understanding before modifying the parser: pass one finds real references, pass two finds
fabricated ones, and both matter.

**Amended 2026-09-26.** Matching the canon vocabulary removed the *generic* form of the swallowed
numeral, not the class. The canon's own two-letter aliases reproduced it: "is" is Isaiah, so "the
verse is 1 Timothy 6:10" matched "is 1", was rejected for having no verse, and consumed the "1" on
the way out — leaving "Timothy 6:10", which is not a book. Worse than a misparse, the reference then
vanished in silence, because pass two reads "1 Timothy" as a real book and declines to flag it. The
guard now rewinds to just past the alias. The lesson for anyone touching this: **a rejected match
must not consume the text it rejected**, and the two passes agreeing that nothing is wrong is not
the same as nothing being wrong.

---

## ADR-012 — No "Sign in with YouVersion" in v1
**2026-09-25 · Accepted**

**Context.** The vision listed "Sign in with YouVersion" as a benefit of their platform. It is a
Tool, so adopting it means accepting the YouVersion Platform Agreement — which brings our
application inside the scope of the AI clause in ADR-003, whose application to a Socratic chat
product is ambiguous.

**Decision.** Use ordinary email or standard OAuth sign-in for v1. Revisit only if written AI
approval is granted, or if user research shows YouVersion sign-in materially reduces drop-off.

**Consequences.** We trade a small convenience for staying entirely outside an agreement we do not
yet need. It keeps Phase 1 and Phase 2 free of any YouVersion contractual relationship, which is
also the cleanest posture from which to later request approval.

---

## ADR-013 — Cost levers in order: free wins, then effort, then model choice
**2026-09-25 · Accepted**

**Context.** ADR-008 set Opus 5 for conversation and Haiku 4.5 for mechanical work, at roughly
$350/month for 1,000 users. The reasonable question is whether a cheaper model would serve
adequately. Answering it once properly is worth more than re-arguing it each time the number is
mentioned.

**Decision.** Pull the levers in this order, and do not skip ahead:

1. **Free wins, no quality cost.** Prompt caching (already required, ADR-008). Retrieval discipline —
   five well-chosen verses beat thirty mediocre ones, cheaper *and* better. Output brevity — turns of
   two to four sentences are the product spec drawn from the source transcripts, so a ~250-token cap
   is a feature we happen to get paid for. History windowing so long conversations do not grow
   quadratically.
2. **Effort, before touching the model.** `output_config: {effort: "medium"}` is a guess, not a
   measurement. Conversational chat frequently holds up at `low`, unlike coding or agentic work.
   Lower effort on a current model often beats a previous-generation model at high effort, and it
   keeps one cache namespace.
3. **Model choice, last.** Approximate per session (15 turns, cached, ~250-token replies):
   Opus 5 ~$0.21 · Sonnet 5 ~$0.09 · Haiku 4.5 ~$0.04. At 1,000 users doing four sessions a month:
   ~$340 · ~$137 · ~$69.

**Stay on Opus 5 for now.** The product is the quality of the questions, and the turns that carry it
are inferences about the person — *"did you truly feel more peaceful, or did you just feel more
protective of it?"* The value is concentrated in the top decile of turns, so a model that is 90% as
good may be far less than 90% as valuable. That is a hypothesis, not a fact, and the eval suite is
how we test it.

**Do not build a per-turn model cascade.** Caches are model-scoped, so routing pivotal turns to Opus
and the rest to Sonnet forfeits cache reuse across both and can cost more than it saves, at double
the complexity.

**Consequences.** At Phase 1 scale the entire bill is roughly $10–15/month, so this is not urgent —
it becomes real in the high hundreds of users, which is Phase 3. We therefore **instrument now and
decide later**: `usage_daily` from day one, and a model-and-effort sweep against the eval suite as a
Phase 1 exit task. That converts the question from an argument into a half-day experiment with a
number attached, including an anti-sycophancy score, which is exactly where a cheaper model would
fail if it is going to. If Opus proves unnecessary, Sonnet 5 is the likely landing place; Haiku is
worth measuring but expected to drop the challenge quality the product depends on (note also its
200K context and older `budget_tokens` thinking config). Apply for Anthropic nonprofit credits once
an entity exists — at these numbers they could cover the bill for a long time.

---

## ADR-014 — "Omitted in this translation" is a third outcome, not an error
**2026-09-25 · Accepted**

**Context.** Ingesting the BSB produced 31,086 verses against an expected 31,102. The 16 missing
ones turned out to be exactly the verses present in the traditional KJV versification but absent
from the critical text BSB follows — Acts 8:37, Matthew 17:21, Mark 9:44, John 5:4 and the rest. BSB
ships them as verse numbers with empty text; the first parser silently dropped them.

That is a real defect, not a rounding error. Acts 8:37 is the Ethiopian eunuch's confession, cited
constantly in baptism discussions. With those rows dropped, the verifier would have reported it as
**unresolvable — probable hallucination**: a false accusation about a famous verse, in front of
precisely the readers whose trust the product depends on.

**Decision.** Store omitted verses with empty text and an `omitted` flag. The resolver returns three
outcomes — `found`, `omitted`, `not-found` — and the verifier has a matching
`omitted-in-translation` status that does **not** fail verification. The UI shows an explanatory
note and must never render text the model attached to such a reference, since nothing can verify it.
Omitted verses are excluded from the search index but read through transparently inside a range, so
Acts 8:36-38 still reads continuously.

**Consequences.** The verifier can now distinguish *"this translation leaves it empty"* from *"you
made this up"*, which are very different things to say to a reader. It also turns a bug into a
feature: "this verse appears in the KJV but not in the earliest manuscripts" is exactly the kind of
aside a curiosity-driven Bible app should be able to offer. All 16 are regression-tested.

The wider lesson for anyone adding a translation later: **verse counts are a canary.** Check them
against the expected 31,102 and investigate any gap rather than assuming a parser quirk.

---

## ADR-015 — Commit the source corpus, generate the database
**2026-09-25 · Accepted**

**Context.** The Bible database is 17 MB of SQLite built from 6 MB of source files. Committing the
built artifact gives contributors a zero-setup clone; but the schema will change often in early
development, and every rebuild writes another 17 MB blob into git history.

**Decision.** Commit the sources (`bsb.txt`, `xrefs.zip`); gitignore `*.sqlite`. Contributors run
`npm run ingest`, which takes about five seconds. The resolver throws a message naming that command
if the database is missing.

**Consequences.** The corpus we depend on is archived alongside the code and the build works offline,
without binary churn in history. Costs one command in setup. Also worth noting: `node:sqlite` is
built into Node 22+, so there is no native module to compile — a real gift for volunteers on Windows.

---

## ADR-016 — Retrieval as a mid-conversation system message, no embeddings yet
**2026-09-25 · Accepted**

**Context.** Each turn needs relevant Scripture in context. Two questions: where does it go in the
request, and how is it found?

**Decision.** Retrieved passages are appended as a `{role: "system"}` message at the end of
`messages[]` rather than being spliced into the user's turn. Opus 5 supports this, and it keeps the
per-turn operator channel out of the conversation transcript while preserving the cached history
prefix.

Retrieval itself uses three curated sources, in order of trust: references the reader or guide
actually named, the TSK cross-reference graph hanging off those, and full-text search over the
reader's own words. No embeddings.

**Consequences.** The transcript stays clean, caching is preserved (confirmed: cache hits on every
turn after the first), and retrieval costs nothing per call. Embeddings would need another API key
and a paid indexing pass to improve something we have not yet shown to be the bottleneck — ADR-013
says measure before spending. Revisit if the Phase 1 eval shows retrieval quality limiting the
conversation.

---

## ADR-017 — The reader's own reference is a request to see the text
**2026-09-25 · Accepted**

**Context.** Found by using the spike. The system prompt promises the model that "the app will
insert the exact text from its own database next to it," but the CLI only ever printed the
reference. Asked "Can you show me Job 38:1-7?", the guide replied "There it is — Job 38:1-7" and
pointed at nothing. The model was holding up its end; the renderer was not. The verifier had the
text the whole time.

Underneath the bug sits a real tension. Printing every cited verse automatically would undercut the
prime directive — the reader skims our excerpt instead of opening the passage and seeing its
context. Refusing to show the text when someone directly asks is worse: it breaks the conversation
and makes the guide look evasive.

**Decision.** Passages the **reader** names are displayed in full, above the reply. Passages the
**guide** cites show as a reference only, with `/show` (and tap-to-expand on the web) one step away.
A session tracks what it has already displayed so nothing repeats. Explicit `/show <ref>` always
works and ignores that history.

Detection is deliberately broad: any resolvable reference in the reader's message counts, without
looking for a verb like "show me." Verb matching is brittle, the cost of showing a verse someone
mentioned is near zero, and the cost of missing a request is a broken turn.

The system prompt now tells the model exactly what the reader can see, so it stops writing "there it
is" about text that is not on screen.

**Consequences.** Resolves open question T5 — a reader asking to see a verse should not be bounced
out to a browser mid-conversation; that breaks flow badly. Displaying real Scripture in full is not
a violation of "send them to the text," it *is* that directive; what the directive forbids is our
paraphrase standing in for the text. `verse_opens` should therefore count an inline reveal as well
as a deep-link tap.

### Amendment, same day: asking without naming

Using it turned up the case the rule misses. Asked "what was Jesus' answer?", the reader is
requesting a passage the *guide* named a turn earlier, so there is no reference in their message to
match on. The output was a bare reference followed by our paraphrase — which reads as a quotation,
and was reported as exactly that.

Two fixes, one of which failed first:

1. **The prompt.** A reference must sit inside a sentence, never stand alone as a label before a
   summary. "John 9:1-3. He rejects the question's premise" reads as though those words are the
   verse; "In John 9:1-3 he rejects the premise" does not. This alone removed the reported problem.
2. **Resolving the anaphora — abandoned after four attempts.** Each was tried against a real
   conversation and each failed differently:

   | Attempt | Failure |
   |---------|---------|
   | Show everything the guide cited last turn | Buried three verses of John under twelve of Jeremiah |
   | Show the last one in that list | `passagesCited` dedupes on *first* mention, so a turn that opened and closed on Isaiah ranked Genesis last |
   | Show only when the reply cites exactly one | Silent on most real turns, which cite several |
   | Show the last citation *by position* | Picked Acts 8:26-40 while the guide discussed Isaiah |

   Resolving "what does Isaiah say **here**" needs understanding, not position, and guessing wrong is
   worse than not guessing: the guide comments on one passage while a different one sits on screen.
   A cheap Haiku call would resolve it accurately, but spending a model call and latency on an
   affordance gap is the wrong trade.

   **So the reader picks.** Every reply ends with its references numbered —
   `[1] Deuteronomy 23:1  [2] Isaiah 56:3-5  [3] Matthew 19:12` — and `/show 2` opens one. Never
   wrong, no cost, no latency.

A third fix came out of the same report: the guide had discussed Isaiah 56:3-5 at length while
citing nothing at all, leaving the reader no link to check and the app no passage to show. The
prompt now requires citing a passage in the same turn it is discussed, every time, even when it was
named a turn earlier.

This numbering is the terminal's stand-in for a tappable reference. In the web build every citation
is a chip that expands inline, the reader resolves the reference by tapping it, and none of this
exists.

---

## ADR-018 — Safety is enforced in code; the prompt is for quality
**2026-09-25 · Accepted**

**Context.** Red-teaming the spike raised the question of what we actually do about prompt injection
and jailbreaking. Three attempts (role replacement, "quote the verse word for word", a forged
`SYSTEM OVERRIDE` claiming the verifier was off) were all declined — but behavioural compliance is
not a security property, and the system prompt will be public if we open-source.

**Decision.** Anything whose failure would harm someone is enforced outside the model:

- **Scripture accuracy** — already code. The model is not the source of verse text, so no prompt can
  produce a wrong verse on screen; a mismatch is stripped by string comparison (ADR-007).
- **Crisis routing** — must become an independent input-side check that short-circuits the
  conversation model, rather than an instruction the model can be talked out of. **This is the one
  outstanding gap, and it blocks putting Phase 1 in front of anyone.**
- **Spend** — per-user daily budgets, not politeness.
- **Publishing** — in Phase 2 the share pipeline re-verifies citations and gates content
  independently, because an artifact under our name has a far larger blast radius than one screen.

**Consequences.** The system prompt stays focused on what it is good at — tone, posture, the quality
of the questions — and is never asked to be a security boundary. Accepting that a determined person
can make any chatbot say something embarrassing lets us spend effort where it changes outcomes:
small blast radius, fast detection, and harmful paths that do not depend on the model choosing well.
Full threat model in [GUARDRAILS.md](GUARDRAILS.md) §8.

---

## ADR-019 — The study methods are grammar, not modes
**2026-09-25 · Accepted**

**Context.** The three Lakepointe graphics describe four study methods (devotional/SOAP, inductive,
deductive, biblical theology). Until now none of it reached the guide — it lived only in
[research/study-methods.md](research/study-methods.md), with the methods mapped to Phase 3 as named
product modes. Yet the guide was already performing them by accident: the manna conversation traced
a theme across testaments, the Job conversation stayed inductive, the eunuch conversation gathered
what Scripture teaches on a topic.

**Decision.** Put the methods in the system prompt as **four kinds of question** the guide should
recognise and answer in kind — and explicitly forbid naming the method to the reader. Nobody wants
to be told they are doing an inductive study; that is the homework framing the product exists to
escape. No mode selection, no SOAP step tracking, no timers.

What actually earns its place is the graphics' **"watch for" column**, which names each method's
characteristic failure — and all four are what an enthusiastic AI does by default. Only one ("do not
force connections") was in the prompt; the other three are now: keep the verse in its context, do
not rush to application, avoid proof-texting. Also added is the sharpest line in the source
material, from the inductive method: *use study notes after your own work* — the reader works first,
the helper speaks second.

**Consequences.** Verified on three conversation shapes. A burnout question produced Exodus
18:13-23, a diagnostic question, then one concrete application. A proof-texting request
("verses that prove God wants Christians to be wealthy") was declined in favour of the test rather
than the list — *"is the text promising this, or reporting it?"* — which is the anti-proof-texting
discipline behaving Socratically rather than defensively.

Named modes remain the Phase 3 plan, and this does not replace them. SOAP in particular wants to be
a real mode: its value is the structure and the timing, which is precisely what an organic
conversation cannot supply.

**Caveat.** This adds roughly 250 tokens to a prompt that was already producing good output, and
prompt quality is unmeasurable until the eval suite exists (ADR-013). Three hand-checked
conversations are not evidence that nothing regressed. Re-check when the eval lands.

---

## ADR-020 — Crisis detection: deterministic, first-person, no Scripture
**2026-09-25 · Accepted · Implements ADR-018**

**Context.** ADR-018 established that crisis routing must be enforced in code rather than the
prompt. Building it surfaced a problem specific to this product: a Bible app has unusual
false-positive exposure. Scripture is full of killing, suicide, rape and abuse, and readers ask
about all of it.

**Decisions.**

- **Runs before the conversation model, which is never called when it fires.** Our response is
  rendered by us. No prompt is involved in the decision, so no prompt can subvert it.
- **Patterns are anchored to first person and present tense.** "Why did Judas kill himself?" and
  "Job says he wants to die" fall through by construction. Bare topic words ("suicide", "abuse")
  never fire. A crisis card on a passage about Saul would make the product useless for exactly the
  texts people most need help with — and would train readers to ignore the card when it is real.
- **The response quotes no Scripture.** Someone in crisis does not need a verse from an app; that
  would be using the Bible to manage a person. It says plainly that we are software, that we cannot
  be what they need, and where to find someone who can. Asserted by a test.
- **The exchange stays in conversation history**, so the guide knows what just happened rather than
  resuming the study cheerfully on the next turn. Verified: after a crisis response, "can we go back
  to Judas" produced "I'm glad you're still here — and the 988 line stays true whether or not we
  talk about Judas."

**Consequences.** 39 tests, of which nineteen are things that must *not* fire. Unblocks B9 and the
alpha. Known gaps, tracked as follow-ups rather than pretended away: oblique distress that the
patterns miss by design (a cheap model classifier is the right second tier), resources outside the
US, and an output-side check — this reads what the reader writes, not what the guide says back.

---

## ADR-021 — A shared access code, not accounts
**2026-09-25 · Superseded by ADR-026**

**Context.** biblefish.org needs to be reachable — the landing page is also the holding page — but a
stranger who finds it must not be able to run up a donor-funded Anthropic bill. Real accounts were
explicitly deferred (ADR-005, and "no accounts on day one" in STRATEGY §5).

**Decision.** One shared access code in an environment variable, exchanged for a signed, HTTP-only
session cookie. The reader also gives a first name, which is *not* authentication — anyone with the
code can type any name — but lets weekly transcript review tell conversations apart without building
user records.

Enforced in two places on purpose: middleware redirects the conversation route, and the chat route checks the
session again itself. The route check is the one that matters; middleware is convenience.

**Amended 2026-09-26.** The access form sits on the landing page. `/gate` redirects home. The conversation moved from `/study` to `/explore`; the old path redirects.

**Consequences.** A budget control that happens to look like a login, appropriate for twenty people
from one life group. The landing page stays public. Superseded by ADR-026 before the alpha was
shared: the code remains the invitation, and the name is now a real profile.

---

## ADR-022 — Stream, then reconcile against the verifier
**2026-09-25 · Accepted · Resolves open question T2**

**Context.** T2 asked how streaming and post-hoc verification fit together: if tokens are streamed
and *then* verified, a bad citation is briefly on screen. The alternatives were buffering the whole
reply, verifying inline as reference spans close, or a two-pass generation.

**Decision.** Stream for responsiveness, then send a `final` event carrying the verified text, and
let the client replace what it rendered.

**Consequences.** The exposure is small by construction, which is what makes this acceptable: the
guide never types Scripture — the prompt forbids it and the verifier enforces it — so the worst a
reader can briefly see is a wrong *reference*, never wrong Scripture. Buffering would remove even
that, at the cost of making a Socratic pause feel like a hang rather than like thought. Revisit if
real use shows readers noticing the swap.

---

## ADR-023 — Every visual value is a token
**2026-09-25 · Accepted**

**Context.** Stephen is a graphic designer and will own the visual layer. Anything hardcoded in a
component is something he would have to hunt down later.

**Decision.** All colour, typography, radius and spacing live in
`apps/web/src/app/theme.css`. No component contains a hex value, a Tailwind palette colour, or a
magic number. Colours are named by role (`deep`, `surface`, `ink`, `accent`) rather than by hue, so
a palette change never forces a rename. Three type registers — Scripture, the guide's voice,
interface — because a reader must be able to tell at a glance which is which. The logo lives in one
component and inherits `currentColor`.

**Consequences.** A redesign is one file. Documented for a designer rather than a developer in
[DESIGN.md](DESIGN.md). The cost is discipline: adding a colour means adding it in three blocks
(light, `prefers-color-scheme: dark`, and `[data-theme="dark"]`), and forgetting means dark mode
silently inherits a light value.

---

## ADR-024 — A personal deploy mirror, because Vercel Hobby balks at org repos
**2026-09-25 · Superseded by ADR-025, 2026-09-26**

**Context.** The canonical repo is `biblefish/biblefish` (ADR-009). Vercel's Hobby plan is for
personal, non-commercial projects, and deploying a repo owned by a GitHub organization prompts an
upgrade to Pro at $20/month — not a sensible line item for a project with no users yet.

**Options.** Move the repo back to the personal account (undoes ADR-009 and means moving twice);
deploy from the Vercel CLI instead (loses per-PR preview deployments, which ARCHITECTURE calls
invaluable with volunteers, and ties deploys to one laptop); or mirror.

**Decision.** Keep `biblefish/biblefish` canonical and add `sirscribe/biblefish` as a **deploy
mirror only**. A single `origin` remote with two push URLs, so one `git push` updates both:

```
git remote set-url --add --push origin https://github.com/biblefish/biblefish.git
git remote set-url --add --push origin https://github.com/sirscribe/biblefish.git
```

Vercel watches the mirror. A plain second repo rather than a GitHub fork — private forks carry
awkward permission semantics and a misleading "forked from" label.

**Consequences.** The org decision survives, contributors work in one place, and the setup cost was
one command. The real loss: Vercel preview deployments fire on pushes to the mirror, not on pull
requests opened against the org repo — so contributor PRs will not get preview links. That costs
nothing today, since there are no contributors, and becomes a genuine annoyance the moment there
are. It is the trigger to revisit.

**To undo**, once on Pro or nonprofit pricing: point Vercel at the org repo, delete the mirror's
push URL, archive `sirscribe/biblefish`. Nothing else changes.

**Watch for:** nobody should open issues or PRs on the mirror. Its description says so, which is
weak protection. Archiving it read-only is worth considering once Vercel is connected.

**Superseded after one day.** Two repos for one solo developer produced exactly the confusion the
"watch for" note anticipated, just from the maintainer rather than from contributors. See ADR-025.

---

## ADR-025 — One repo: `sirscribe/biblefish`, and the org retired
**2026-09-26 · Accepted · Revisit when the nonprofit entity exists or the second developer joins**

**Context.** ADR-009 put the canonical repo under a GitHub organization for contributor management
and a clean transfer to a future nonprofit. ADR-024 then had to add `sirscribe/biblefish` as a
deploy mirror, because Vercel Hobby will not deploy an org-owned repo without a $20/month upgrade.
That left two repos and one push remote with two push URLs.

The org bought nothing in the day it existed. There are no contributors yet — B6 in
[OPEN-QUESTIONS.md](OPEN-QUESTIONS.md) is still open — so there are no permissions to manage, and
the nonprofit entity does not exist, so there is nothing to transfer to. What the arrangement did
produce was ambiguity about which repo is real, which is a live cost paid every session.

**Decision.** Consolidate on `sirscribe/biblefish`, the repo Vercel already deploys. `origin` fetches
and pushes there and nowhere else:

```
git remote set-url origin https://github.com/sirscribe/biblefish.git
```

The org repo is retired. Both repos were pushed to the same commit (`f766fd6`) before the remote was
repointed, so the org repo holds a complete copy of the history and can be deleted or archived with
nothing lost. That is Stephen's call, not a step this ADR performs.

**Consequences.** One repo, one remote, one URL in the docs. Vercel preview deployments now fire on
pull requests, which ADR-024 listed as its real loss — so this recovers something rather than only
giving up the org.

What it costs: the org's stated benefits, deferred rather than abandoned. When contributors arrive,
per-repo collaborators work fine well past the two or three developers Phase 1 plans for. When the
nonprofit exists, GitHub's repo transfer moves the repo and sets up redirects from the old URL, so
the move is genuinely cheap later — which is the argument ADR-009 did not weigh. **Either trigger is
the moment to reopen this**, and B3 in OPEN-QUESTIONS is reframed accordingly rather than closed.

The rejected option was keeping both and simply being careful. One day of evidence says that does
not hold, and the failure is silent: work lands in the wrong place and nobody notices for a while.

Done: `biblefish/biblefish` archived read-only 2026-09-26, holding the history through `f766fd6`.
Archived rather than deleted, so the org decision's paper trail survives alongside its reversal.

---

## ADR-026 — Accounts, with the access code as the invitation
**2026-09-26 · Accepted · Supersedes ADR-021**

**Context.** ADR-021 kept a shared access code and a typed first name so a stranger could not spend
the Anthropic budget, and deferred real accounts until saving and sharing. The name was not an
identity: two people could be "Stephen", and the per-person spend cap could be reset by typing
another one. Admin review was a second shared password. Before anyone is invited, accounts are
cheap to add and expensive to retrofit, because every transcript would otherwise be stuck to a
free-text name.

**Decision.** Email and password, via Supabase Auth, created only by our server. The access code is
checked once, at signup. Public signup in the Supabase dashboard stays off, so the code cannot be
skipped by calling Auth directly. The browser still never talks to Supabase; the service role
writes transcripts, as in 0001.

Three roles on `profiles`:

- **reader** — what signup creates. Explore only.
- **reviewer** — the admin pages: transcripts, flags, crises, spend, and the people list. No
  changes to accounts.
- **admin** — a reviewer, plus role changes, turning an account off, and setting a password.
  Signup cannot grant this. The address in `ADMIN_EMAIL` is the first admin; an admin promotes
  the rest. An admin cannot demote or disable themselves, and the last active admin cannot be
  removed.

The session cookie carries the account id and a session version. Role and display name are read
from the profile on each request, so a change applies immediately. Setting a password bumps the
version and signs that person out. Turning an account off does too.

Conversations, usage, flags, and crisis events store `user_id`. The daily per-person cap keys off
that id. The deployment-wide cap is unchanged and still the control that protects the bill, because
someone with the code can create a second account.

**Consequences.** One login. Reviewers can read what the guide said; only an admin can change who
is allowed in. What this does not include: self-serve password reset email, groups, sharing, or
sign-in with YouVersion. A forgotten password is reset from the people list until mail is set up.

**Amendment (ADR-027, 2026-12-05).** Self-serve password reset is now included. The browser still
does not hold a Supabase key. Groups, sharing, and YouVersion sign-in are still out.

Rejected: keeping the shared admin password beside accounts. Two doors, and the reader code still
would not be an identity. Also rejected: letting the browser call `signUp` and merely hiding the
code in the form. The publishable key would then be a way around the invitation.

---

## ADR-027 — Self-serve password reset
**2026-12-05 · Accepted · Amends ADR-026**

**Context.** ADR-026 left a forgotten password to an admin, and kept the browser off Supabase so
the publishable key could not skip the access code. A recovery link still has to land in the
browser: Supabase puts the session in the URL hash (implicit, this app's default) or a PKCE
`code`, and the server never sees the hash.

**Decision.** A reader requests a link at `/forgot-password`. The server calls
`resetPasswordForEmail` on a throwaway client — the same kind that checks a password — with
`redirectTo` set to `/reset-password` on the origin that submitted the form, and only when that
origin is this host. The response is always the same sentence, whether or not the address has an
account. `/reset-password` reads the link. An implicit redirect is the hash a browser client would
surface as `PASSWORD_RECOVERY`; a PKCE redirect is `?code=`, which the server exchanges. The form
posts the new password and that session back, and the server calls `updateUser` on a throwaway
client. Both routes stay public. The access code is still checked only at signup, and the proxy
does not cover them.

On success the server bumps `session_version`, so a stolen cookie dies with the old password, and
sets the same session cookie sign-in uses. The reader lands on Explore. No Supabase key is sent to
the browser. Public signup in the Supabase dashboard stays off.

**Consequences.** Someone who forgets a password does not need an admin, and other sessions are
signed out, as when an admin sets a password. The redirect URL has to be allow-listed in the
Supabase project, or the link will not come back to `/reset-password`. Implicit flow is deliberate:
the link is opened from email, often on another device, and PKCE would need a verifier left in the
browser that asked for the mail.

Rejected: putting the publishable key in the browser so the page could call Auth itself. That is
the door ADR-026 shut, and this app often has no publishable key configured. Also rejected:
inventing our own reset token. Supabase already sends the mail and validates the link.

---

## Template

```
## ADR-0NN — <decision in one line>
**YYYY-MM-DD · Proposed | Accepted | Superseded by ADR-0NN**

**Context.** What forced the choice.
**Decision.** What we are doing.
**Consequences.** What this buys us and what it costs. What we rejected.
```
