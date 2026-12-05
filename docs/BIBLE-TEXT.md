# Bible Text, Translations & Licensing

*Research conducted 2026-09-25; YouVersion terms read in full the same day. **This is the highest-risk area of the project.** Bible translations
are copyrighted assets defended by publishers. Get this wrong and we take the product down.*

---

## TL;DR — the architecture that solves it

**Separate the text the AI reasons over from the text the user reads.**

```
  ┌─────────────────────────────────┐     ┌──────────────────────────────┐
  │  CANONICAL / INTERNAL           │     │  DISPLAY / EXTERNAL          │
  │  Berean Standard Bible (CC0)    │     │  NIV, ESV, NLT, CSB...       │
  │                                 │     │                              │
  │  • stored in our Postgres       │     │  • never stored              │
  │  • embedded in pgvector         │     │  • never sent to a model     │
  │  • sent to the model            │     │  • opened via bible.com      │
  │  • quoted and verified          │     │    deep link in the user's   │
  │  • the source of every citation │     │    own YouVersion app        │
  └─────────────────────────────────┘     └──────────────────────────────┘
```

Everything the AI touches is public domain. Everything copyrighted is a hyperlink. This is legally
clean, architecturally simple, and it also happens to be the right ministry posture: we send people
back to the Bible app they already use.

---

## The YouVersion Platform question

*Terms of Use as of their 2026-08-17 revision, read in full 2026-09-25. An earlier draft of this
document summarized the AI clause too broadly from search results; the clause is narrower than
stated and contains an important exception. Corrected below.*

The original vision assumed we would build on **YouVersion Platform** — free Bible technology and
translation licensing for ministries and developers. That is a genuinely generous offer and it was
reasonable to plan around.

### The AI clause, verbatim

> **Artificial Intelligence.** You may use AI Technology to write and develop software engineering
> code for the purpose of developing Your Application, to generate content, and for no other purpose
> except as expressly permitted below. Notwithstanding the forgoing, You agree, represent and warrant
> that You and Your Application shall not use the Tools: (a) with any AI Technology to engage in
> open-ended chat with a User, **except that AI Technology may be used to retrieve and display
> Scripture text verbatim from a licensed biblical work, provided that the biblical text is
> reproduced word-for-word and is 100% accurate to, and unaltered from, the licensed source text**;
> (b) to train, develop, refine or improve any AI Technology; and (c) with AI Technology in a manner
> that violates applicable law or infringes, misappropriates or otherwise violates the rights of a
> third party. Any case beyond those expressly permitted above will require the prior written
> approval of YouVersion.

Three things to notice.

**1. The restriction attaches to "the Tools", not to our whole application.** The prohibited act is
using *YouVersion's SDKs and APIs* with AI for open-ended chat. An AI conversation that never
touches their Tools is not what this clause addresses.

**2. The exception describes our architecture exactly.** "Reproduced word-for-word and is 100%
accurate to, and unaltered from, the licensed source text" is precisely the standard our citation
verifier enforces — the model emits references, our code supplies the words, and any mismatch is
stripped before rendering. See [GUARDRAILS.md](GUARDRAILS.md) §2.

**3. It is nonetheless ambiguous for a product like ours**, and the ambiguity is the whole question.
Does the exception permit a Socratic conversation in which every displayed verse is verbatim? Or
does it permit only a narrow retrieve-and-display function, such as natural-language verse lookup,
and not the surrounding dialogue? A conservative reading says the latter: Biblefish *is* open-ended
chat, and the AI does considerably more than retrieve and display. We should assume the conservative
reading until told otherwise in writing.

### Why we still use our own text

Even resolved favorably, four independent reasons point the same way:

| Reason | Clause |
|--------|--------|
| The AI carve-out is ambiguous for open-ended chat | Artificial Intelligence, (a) |
| **The Agreement does not grant Bible translation rights at all** | *"This Agreement is limited to the YV IP. We are not providing You rights in biblical works… which You must obtain from their respective owners and licensors."* Translation licensing runs through separate publisher agreements. |
| **The license is revocable at will** | Terminable on 30 days' notice by either party, or *immediately* at YouVersion's discretion if they believe we have violated the Agreement or threatened their goodwill. Building core infrastructure on a revocable license is a continuity risk independent of any AI question. |
| **We may not build anything that competes** | Prohibited: *"use or exploit the YV IP to create or provide services that replicate or compete with YouVersion, the YouVersion Bible App, or YVP."* Reasonable on their part, but it constrains our roadmap in ways we cannot fully predict. |

None of this is hostile. YouVersion's CEO has said publicly that the best AI models misquote
Scripture at least 15% of the time and some as much as 60%, and that they have deliberately held
back their own Scripture chatbot for that reason. These clauses protect translation licensors who
trusted them. In their position we would write the same terms.

### What we actually do

1. **Build the engine on CC0 text.** See below. This is the plan regardless of how the ambiguity
   resolves.
2. **v1 requires no agreement with YouVersion at all.** `bible.com` deep links are ordinary
   hyperlinks to a public website — not Tools, not YV IP, not covered by this Agreement. We can ship
   Phase 1 and Phase 2 without ever accepting these terms.
3. **Do not adopt "Sign in with YouVersion" in v1.** It is a Tool, so using it means accepting the
   Agreement and pulling our whole application inside the scope of clause (a) — for a marginal
   convenience over ordinary email or OAuth sign-in. Not worth the entanglement this early.
   See ADR-012.
4. **Seek written approval in Phase 2**, on the strength of the verifier. We will not be asking them
   to trust us; we will be demonstrating compliance with the literal standard written into their own
   exception. That is a materially stronger position than a pitch, and it is worth the wait.

### Other clauses worth remembering

- **Attribution and display:** web display requires the Bible CSS, the Fonts API stylesheet, and the
  required version attribution.
- **Marks:** we may not use "YouVersion", "The Bible App" or "Life.Church" in our marketing, or
  imply sponsorship or partnership. Describe the integration functionally.
- **Aggregate Data:** YouVersion owns aggregate data derived from use of their Tools in our app. We
  retain analytics we generate independently. Relevant to our privacy policy if we ever integrate.
- **Paid apps:** if we ever charge for anything that uses YV IP, we must conspicuously tell users
  that the YouVersion Bible App is free. Relevant to the Phase 3 church-partnership tier.
- **Governing law:** Oklahoma, with a class-action waiver.

---

## Recommended: Berean Standard Bible (BSB)

**License: public domain, CC0, as of April 30, 2023.** "Licensing is not required for any use."
Attribution appreciated but not required.

This is the unlock. BSB is a *modern, readable, translation-committee-produced* English Bible that
we may legally store, index, embed, quote, redistribute, and feed to a language model — commercially
or not, without asking anyone.

Why BSB over the alternatives:

| Translation | License | Verdict |
|-------------|---------|---------|
| **Berean Standard Bible (BSB)** | **CC0 / public domain (2023)** | **Use this.** Modern, readable, unrestricted. |
| World English Bible (WEB) | Public domain | Good fallback / second witness. Slightly stiffer English. |
| KJV | Public domain (US) | Include for those who want it. Not the default — the language is a barrier for our audience. |
| ASV, YLT, Darby | Public domain | Niche. Useful for word-study comparison later. |
| NET Bible | Free API, excellent translator notes | Evaluate in Phase 2 — the notes are a real asset, but confirm AI terms first. |
| ESV | API is free for non-commercial with caps and restrictions | **Do not build on.** Restrictive, and AI use is not clearly permitted. |
| NIV, NLT, CSB, NASB | Commercially licensed | **Never store or send to a model.** Deep-link only. |

**Decision: BSB is the canonical internal text.** WEB and KJV ship as comparison views. Everything
else is a link out.

---

## Supporting data (all free/open)

| Asset | Source | License | Use |
|-------|--------|---------|-----|
| ~340k–500k cross-references | Treasury of Scripture Knowledge, via OpenBible.info and `CrossReferences-org/bible-cross-references` | Public domain / CC BY 4.0 | The grounding graph — how we find *related* Scripture instead of inventing it |
| Bible text databases, multiple versions | `scrollmapper/bible_databases` | Open | Fast ingest of PD translations |
| Open Bible data index | Simon Cozens, *Open Source Bible Data* | Varies — check per item | Discovery of further open assets |
| Places, people, timelines | OpenBible.info geocoding; Theographic | CC-licensed — verify each | Maps and character arcs (v2) |

The TSK cross-reference graph is strategically important and underrated. It is a curated,
human-authored map of ~340,000 scriptural connections, free to use. It lets us answer "what else
does the Bible say about this?" from *data* rather than from model recall, which is exactly the
distinction that makes our answers trustworthy.

---

## Rules for contributors

Treat these as hard rules, not guidelines:

1. **Never put copyrighted Bible text in a prompt, a database, a cache, a log, a test fixture, or a
   git commit.** If you did not get it from our BSB tables, it does not go to the model.
2. **The model never quotes from memory.** It emits a reference; our code resolves the text. Any
   code path where model output reaches a user as a Scripture quotation without passing the
   verifier is a bug of the highest severity.
3. **Other translations are hyperlinks**, rendered client-side as `bible.com` deep links. We do not
   proxy, fetch, cache, or store them.
4. **When in doubt, ask before shipping.** Licensing questions are cheap to ask and expensive to get
   wrong.

---

## Church-provided content

The three Lakepointe study-method infographics are
credited *"Contents courtesy of Lakepointe Church."* The underlying methods (SOAP, inductive study)
are common property of the church and freely teachable. The specific wording and design are not.

**Action:** get explicit written permission from Lakepointe before using their phrasing or design in
the product. It is very likely to be granted gladly, and asking is both correct and a relationship
opportunity. Until then we teach the methods in our own words.

---

## Sources

- [Berean Bible: Free Licensing](https://berean.bible/licensing.htm)
- [Berean Standard Bible on Internet Archive](https://archive.org/details/berean-standard-bible_202403)
- [YouVersion Platform Terms of Use](https://platform.youversion.com/terms)
- [YouVersion Platform Developer Docs](https://developers.youversion.com/api-usage)
- [AI's Bible misquotes range from 15% to 60%: YouVersion CEO](https://www.christianpost.com/news/ais-bible-misquotes-range-from-15-to-60-youversion-ceo.html)
- [OpenBible.info Cross References](https://www.openbible.info/labs/cross-references/)
- [CrossReferences-org/bible-cross-references](https://github.com/CrossReferences-org/bible-cross-references)
- [scrollmapper/bible_databases](https://github.com/scrollmapper/bible_databases)
- [Open Source Bible Data](http://simoncozens.github.io/open-source-bible-data/)
