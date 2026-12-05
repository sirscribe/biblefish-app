# Bible Study Methods — reference

*Transcribed from three Lakepointe Church infographics, 2026-09-25. The graphics are not in this
repo. These notes are the pedagogical backbone of the product's study modes.*

> **Attribution:** the source graphics are marked *"Contents courtesy of Lakepointe Church."* The
> methods themselves (SOAP, inductive study) are widely taught and common property of the church.
> The specific wording and design are not — get written permission before reproducing them. Until
> then, teach the methods in our own words. See [../BIBLE-TEXT.md](../BIBLE-TEXT.md).

---

## Four Ways to Study the Bible

*Different questions. Complementary methods.* The framing principle on the graphic is the key
insight for our product:

> **Start with your question → choose the method.**

That is exactly backwards from how Bible apps work today, and it is close to our thesis. Biblefish
can go one step further: the user brings the question, and *we* infer the method.

| Method | Also called | Guiding question | Best for | Strength | Watch for |
|--------|-------------|------------------|----------|----------|-----------|
| **Devotional** | SOAP | How can I respond to what God has said today? | Daily reading; reading the whole Bible more quickly | Simple, relational, repeatable | Keep each verse in context |
| **Inductive** | Passage study | What does this passage communicate? | Books of the Bible; in-depth passage study | Lets the biblical text set the agenda | Do not rush to application |
| **Deductive** | Systematic / thematic | What does Scripture teach about this topic? | A deep dive on a specific topic or doctrine | Brings the Bible's teaching together | Avoid proof-texting |
| **Biblical Theology** | Whole-Bible story | How does this theme develop across Scripture? | OT/NT connections; developing Bible themes | Shows the unity and unfolding story of Scripture | Do not force connections |

The "watch for" column is the most useful part for us — each one names a failure mode an
enthusiastic AI would fall into by default. **All four are now in the system prompt** (as of
2026-09-25), framed as four kinds of question rather than four named methods, since the guide should
make the right move without announcing which method it is using:

- Devotional → *keep the verse in context*: do not let a single verse float free of its paragraph.
- Inductive → *do not rush to application*: resist jumping to "what this means for you."
- Deductive → *avoid proof-texting*: do not assemble a verse list that ignores each verse's context.
- Biblical Theology → *do not force connections*: the single greatest hallucination risk in the
  whole product. An AI asked to trace a theme will happily invent thematic links that are not there.

---

## SOAP — a simple devotional method

~15–25 minutes total.

| Step | Time | Prompts |
|------|------|---------|
| **S — Scripture** | 3–5 min | Choose a passage. Read it slowly at least once. Write the verse(s) that stand out. |
| **O — Observation** | 5–7 min | What is happening in the passage? What does it reveal about God or people? Note words or ideas that stand out. |
| **A — Application** | 5–7 min | How does this truth meet my life? Is there something to believe, change, or do? Choose one specific response. |
| **P — Prayer** | 3–5 min | Thank God for what you learned. Ask for help to live it out. Pray the passage in your own words. |

Well suited to a guided flow with a timer — but note the SOAP "watch for" above, and note that
Biblefish's differentiator is *curiosity*, not *structure*. SOAP is a Phase 3+ mode.

---

## Inductive Bible Study — a 30–45 minute passage method

Overall arc: **Observation → Interpretation → Application → Prayer**

| Step | Time | Prompts |
|------|------|---------|
| **1 — Read** | 5 min | Choose one complete passage. Read it slowly 2–3 times. Notice what comes before and after. |
| **2 — Observe** | 10 min | Mark important or repeated words/ideas. Find contrasts, commands, and reasons. Write at least 5 observations. |
| **3 — Investigate** | 8–10 min | Ask questions raised by the text. Check the book and original context. **Use study notes after your own work.** |
| **4 — Summarize** | 5–7 min | State the author's main point. Explain it in 1–2 clear sentences. Make sure it fits the whole passage. |
| **5 — Respond** | 5–10 min | What should I believe or become? What should I do or hope for? Choose one response and pray. |

**"Use study notes after your own work" is the single most important line across all three
graphics.** It is the entire philosophy of this product in six words: the reader works first, the
helper speaks second. It is now in the prompt, under the first kind of question.

Encode it as a hard rule in the inductive mode prompt — the AI withholds commentary until the
reader has made their own observations. An AI that answers first has destroyed the method, however
good the answer is.

---

## How these map to product modes

| Graphic method | Biblefish mode | Phase |
|----------------|----------------|-------|
| *(none — this is new)* | **Conversations** — curiosity-first Socratic dialogue | **Phase 1** |
| Biblical Theology | Threads across the whole story | Phase 3 |
| Inductive | Guided passage study | Phase 3 |
| Deductive | Topical trails | Later |
| Devotional (SOAP) | Daily rhythm | Later |
| *(none)* | Story & character | Later |

Note that our launch mode is not on the church's list. Conversations is the on-ramp *to* these
methods for people who have bounced off all four — and once someone is curious, we can hand them
the right method for the question they are actually asking. That is the "start with your question →
choose the method" principle, automated.
