# Strategy

*Written 2026-09-25. This document makes an argument. Disagree with it in
[DECISIONS.md](DECISIONS.md), not in silence.*

---

## 1. The recommendation, up front

**Launch with Conversations, not Biblical Theology threads.**

The original vision proposes launching narrow with biblical theology threads. I think that's the
wrong first move, and the evidence is sitting in this repo.

### The case

**a) Conversations is the only mode with demonstrated organic pull.**
Three transcripts happened with no product
and no plan. A wandering thought on a morning drive (does "manna" relate to "money"?) turned into
something worth *reformatting and archiving*, and then worth *sharing with a men's life group*,
where it landed again. That is three escalating signals of product-market fit, observed before a
single line of code. Biblical theology threads have no such signal yet — they are a hypothesis.
Conversations is a replication.

**b) Content-authoring cost is the difference between shipping in 6 weeks and 6 months.**
A biblical theology thread on *temple* is a genuine work of scholarship. So is *lamb*, *exile*,
*kingship*. Before the first user gets value, someone has to write, source, and theologically review
each one. That is a content pipeline, and content pipelines kill volunteer projects. Conversations
require zero authored content — they work on day one, on any topic a person brings.

**c) Conversations carry their own distribution; threads do not.**
The observed loop is: personal conversation → curated artifact → shared to group → group discussion
→ new users. That is not a feature, it is a growth engine, and it already fired once organically. A
biblical theology thread is something you consume alone and have no particular reason to forward.

**d) It is the hardest thing to get right, which is exactly why it is the moat.**
Free-form AI conversation about Scripture is where hallucinated citations, bad theology, and
pastoral overreach live. Solving that is hard, and solving it *is* the product. Pre-written threads
are safe precisely because they are pre-written — which also means anyone can copy them.

### The honest counter-argument

**Conversations, done lazily, is "ChatGPT with a fish logo."** A user can already have that
conversation in Gemini today — Stephen did. If we ship a chat box over a Bible API, we have built
nothing and we deserve to fail.

Three things make it not that. **All three are required for launch. If we cannot ship all three, we
should ship Biblical Theology threads instead.**

1. **Verified citation** — mechanically guaranteed, not best-effort. See §3.
2. **Socratic posture** — the guide pushes you into the text and refuses to do your thinking.
   Measured by verses opened, not words generated.
3. **The share artifact** — a beautiful, quotable, group-ready output. The thing Stephen made by
   hand, made automatic.

Note that the hardest of these is #1, and it is the one nobody else is doing.

### What happens to Biblical Theology

It becomes **v2**, and it becomes better for waiting. Once Conversations is live we will have data
on which themes people actually chase unprompted. We author threads for *those*, not for the ones we
guessed. The threads then become rails a conversation can run on — "you have circled back to
sacrifice three times; want to walk the whole lamb thread?" That is a far better product than a
thread library shipped cold.

---

## 2. Positioning

|  | YouVersion | BibleProject | Study apps (Logos, Blue Letter) | **Biblefish** |
|--|-----------|--------------|--------------------------------|---------------|
| Core loop | Read the plan | Watch the video | Look up the reference | **Follow your curiosity** |
| Posture | Delivers text | Delivers teaching | Delivers data | **Asks you questions** |
| Output | A streak | Understanding | An answer | **Something worth sharing** |
| AI | Deliberately absent | Absent | Bolted on | **The whole interface** |

**We are not competing with YouVersion. We are a front porch to it.** They own reading. We want to
own *wondering*, and then hand the person off — `bible.com` deep links open the passage in the app
they already have. Being complementary is both strategically correct and the right posture for a
ministry.

### The one-line pitch

> Biblefish is for the Christian who wants to be in the Word but finds reading plans dry — an AI
> guide that turns your stray questions into real Bible study, and hands you something worth
> sharing with your group.

---

## 3. The moat: verified citation

This deserves its own section because it is the most defensible thing we can build, and it fell out
of the research almost by accident.

**The fact:** YouVersion's CEO, Bobby Gruenewald, has publicly said that the *best* AI model
misquotes Scripture at least **15%** of the time, with some as bad as **60%**. That is why
YouVersion — the most-installed Bible app on earth, with every incentive and resource to ship an AI
feature — has deliberately not shipped a public Scripture chatbot. It is also why their developer
platform's terms bar using its Tools for open-ended AI chat — while expressly permitting AI to
display Scripture that is "reproduced word-for-word and 100% accurate to, and unaltered from, the
licensed source text." **Their own exception is a description of what our verifier guarantees**
(see [BIBLE-TEXT.md](BIBLE-TEXT.md)).

**The opportunity:** the category's gatekeeper has publicly named its blocking objection. Build the
product that answers it.

**The mechanism** (details in [GUARDRAILS.md](GUARDRAILS.md)):

- The model **never quotes Scripture from memory.** It emits references; our code retrieves the text.
- Every reference in every response is **parsed, resolved, and compared** against our stored
  public-domain text before rendering. Mismatch → regenerate or strip.
- The UI shows a verified badge. Tapping any reference opens the real verse.

This is deterministic, cheap, testable, and gives us a number we can publish: *"0% misquotation, by
construction."* It is a trust claim no competitor piping a raw LLM can make, it is the basis of a
credible written-approval request to YouVersion later, and it is the first thing a cautious pastor
will ask about.

---

## 4. Sequencing

Three questions decide everything, in this order:

1. **Does a Socratic conversation reliably produce the "oh, huh" moment?** (Phase 1, ~20 people)
2. **Do people share it, and does sharing create discussion?** (Phase 2, 3–5 groups)
3. **Will churches and donors sustain it?** (Phase 3)

Do not build for question 3 before question 1 is answered yes. The most common failure mode in
ministry software is building the church dashboard before proving the individual experience.

See [ROADMAP.md](ROADMAP.md) for dates and exit criteria.

---

## 5. Deliberate non-goals for v1

Written down so we stop re-litigating them:

- **No Bible reader of our own.** Deep-link to YouVersion. Reading is solved; do not rebuild it.
- **Accounts are an invitation, not a network.** Email and password, and the access code is required to create one (ADR-026). Sign in with YouVersion stays deferred.
- **No native apps.** PWA. See [ARCHITECTURE.md](ARCHITECTURE.md) §6.
- **No church dashboards.** Question 3, not question 1.
- **One translation.** BSB internally, deep-link out for everything else.
- **No full hands-free voice.** Push-to-talk and read-aloud in v1; true driving mode is v2. (The
  founding use case literally happened while driving. This one hurts, and it is the first thing to
  pull forward if v1 goes well.)
- **No denominational positioning.** We serve the whole church. See [GUARDRAILS.md](GUARDRAILS.md).

## 6. The biggest risks

| Risk | Severity | Mitigation |
|------|----------|-----------|
| Theological harm at scale | **Critical** | Verified citation, contested-doctrine taxonomy, human review board, eval suite. Non-negotiable before public launch. |
| Someone in crisis treats us as a pastor | **Critical** | Crisis detection routes to human help, always. Never counsel. |
| "It is just ChatGPT" | High | The three requirements in §1. If we cannot ship them, change the wedge. |
| Volunteer team evaporates | High | Ship something real in 6 weeks. Momentum is the only retention tool a volunteer project has. |
| AI cost outruns donations | Medium | Prompt caching, Haiku for mechanical work, per-user daily budgets from day one. See [ARCHITECTURE.md](ARCHITECTURE.md) §5. |
| Bible licensing misstep | Medium | Public-domain text only for anything the AI touches. See [BIBLE-TEXT.md](BIBLE-TEXT.md). |
| Founder burnout | Medium | Read Exodus 18. |
