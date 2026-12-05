# Funding, Legal & Sustainability

> **Not legal or tax advice.** This is a planning document. Combining a nonprofit ministry with a
> for-profit services business has real complexity around private benefit, unrelated business
> income, and self-dealing. **Talk to a lawyer and a CPA with nonprofit experience before forming
> anything.** A two-hour consultation now is far cheaper than an unwinding later.

---

## Principles

1. **Scripture is never paywalled.** Non-negotiable, and it should be stated publicly.
2. **The core app stays free.** Everything an individual needs to study the Bible, free forever.
3. **Fund the mission, do not monetize the seeker.** We do not sell attention, we do not sell user
   data, we do not run ads.
4. **Low burn is a feature.** A ministry that costs $400/month to run survives a bad fundraising
   year. See the cost model in [ARCHITECTURE.md](ARCHITECTURE.md) §5 — this is why prompt caching is
   treated as a requirement rather than an optimization.

---

## Entity structure

The recommended shape, and the reason for it:

```
   Biblefish (ministry)                    Services business (tentmaking)
   ─────────────────────                   ──────────────────────────────
   Fiscal sponsor now                      LLC, separate from day one
   → own 501(c)(3) later                   Websites, apps, AI tools, media
                                             for churches and ministries
   Free app, donors, grants,
   church partnerships                     Income now · skills · relationships
                                           May donate to the ministry
            ↑                                          │
            └──────────── arm's length ────────────────┘
```

**Keep them legally separate from the start.** Separate entities, separate bank accounts, separate
books. Merging them later is straightforward; disentangling them under IRS scrutiny is not.

### Why a fiscal sponsor first

A fiscal sponsor is an existing 501(c)(3) that receives tax-deductible gifts on your behalf for a
fee (typically 5–10%).

| | Fiscal sponsor | Own 501(c)(3) |
|-|----------------|---------------|
| Time to first tax-deductible gift | Weeks | 3–12 months |
| Upfront cost | Low | $1–5k plus legal |
| Ongoing admin | Handled | Board, minutes, Form 990 |
| Fee | 5–10% of gifts | None |
| Control | Shared | Full |

**Recommendation: fiscal sponsorship through Phase 3.** The 5–10% buys speed and removes an
enormous administrative distraction at exactly the moment the team should be building. Form your
own entity once donations justify the overhead.

Worth investigating: the National Christian Foundation, Brotherhood Mutual's partners, and — often
the fastest route — **your own church**. Lakepointe may be willing to sponsor a ministry started by
its own members, which also deepens the relationship that Phase 3 depends on.

---

## Revenue paths, in priority order

**1. Individual donors** — the BibleProject model, and the best fit. Everything free, funded by
people who believe in it. Start with the life group and the church. Target a small number of
committed monthly supporters rather than a large number of one-time gifts; recurring revenue is what
makes planning possible.

**2. Church partnerships** — free for individuals, paid tools for churches: small-group dashboards,
custom study series, engagement insights. This is the most natural fit for a sustainable model, and
the tentmaking business builds exactly the relationships that make it possible. **Do not build the
church product until the individual product is proven** ([STRATEGY.md](STRATEGY.md) §4).

**3. Grants** — Christian foundations and donor-advised funds focused on Bible engagement and
innovation. Slow, lumpy, and worth pursuing once there is a working product to point at. Note the
Gloo AI ecosystem as a specific lead (see [OPEN-QUESTIONS.md](OPEN-QUESTIONS.md) S6).

**4. Tentmaking** (Acts 18:3) — the services business. Pays the bills now, sharpens the exact skills
the app needs, and builds church relationships. **The honest tension:** it competes for the same
hours as the app. Be deliberate about the split rather than assuming both fit in a week.

**5. Optional premium extras** — last resort, only if needed. Add-ons like audio or deeper courses,
never core study, with free access for anyone who asks. If we get here, revisit whether items 1–4
were pursued seriously.

### In-kind and credits — do this early

Often worth more than early cash, and frequently overlooked:

- **Anthropic, Vercel, Supabase** all run nonprofit or startup credit programs
- **Google for Nonprofits** — Workspace, Ad Grants ($10k/month in search ads)
- **GitHub** — free for public repos; nonprofit pricing otherwise
- **TechSoup** — discounted software across many vendors

Apply as soon as an entity or fiscal sponsorship exists. The AI cost line is the single largest
variable in our budget, and credits can change its shape entirely.

---

## Legal checklist

**Before launch:**

- [ ] Trademark search on "Biblefish" — any conflicting ministry or app? (Also grab the social handles.)
- [ ] Terms of Service and Privacy Policy. The privacy policy must say plainly that we do not train
      on user content. People will type deeply personal things into the journal.
- [ ] **AI disclaimer, prominent and honest.** This is AI-generated guidance, not pastoral counsel,
      and it can be wrong. Say it clearly rather than burying it.
- [ ] Bible text licensing compliance — see [BIBLE-TEXT.md](BIBLE-TEXT.md)
- [ ] Written permission from Lakepointe for their study-method content
- [ ] Statement of faith published
- [ ] Crisis resource disclaimers where they appear
- [ ] Contributor License Agreement, or a clear license, if the repo is public
- [ ] COPPA: are under-13s in scope? If yes, that is a significant compliance surface — probably
      restrict to 13+ initially and say so
- [ ] Data processing basics; consider GDPR posture if we get UK/EU users

**Insurance:** once there is an entity and real users, look at general liability and E&O. Talk to an
agent who works with ministries.

---

## A budget sketch

Monthly, at roughly 1,000 active users:

| Line | Cost |
|------|------|
| AI (Opus 5 + Haiku, prompt caching on) | ~$350 |
| Supabase Pro | $25 |
| Vercel Pro | $20 |
| Domain, email, misc SaaS | ~$30 |
| **Total** | **~$425/month** |

**Roughly 15–20 monthly donors at $25 covers it.** That is a reachable number from one church, and
it is worth stating plainly to the team: this ministry becomes self-sustaining at a scale we could
plausibly reach from Stephen's own life group and its immediate circles.

Note how much of that total is the AI line, and how much of the AI line is caching. Without prompt
caching the same usage runs ~$900 and the number of donors required more than doubles. Engineering
discipline is fundraising.
