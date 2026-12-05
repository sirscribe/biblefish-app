# Design

*For Stephen, and whoever else touches the visual layer. Written 2026-09-25.*

## The one file

**[`apps/web/src/app/theme.css`](../apps/web/src/app/theme.css)**

Every colour, typeface, radius and spacing value in the product is a token declared there. Nothing
in any component hardcodes a hex value, a Tailwind palette colour like `text-slate-700`, or a magic
pixel number. Change a token and it changes everywhere, in both light and dark.

That is the whole contract. If you want to redesign Biblefish, you edit that file.

## How the tokens work

Tailwind v4 reads the `@theme` block and generates utilities from it. A token named
`--color-surface` becomes `bg-surface`, `text-surface`, `border-surface`. So components read as
plain English:

```tsx
<div className="rounded-[var(--radius-card)] border border-line bg-surface text-ink">
```

Colours are named by **role**, never by hue — `deep`, `surface`, `ink`, `accent`, `line`. That way a
palette change never requires renaming anything. `--color-deep` can become any colour and it is
still the thing behind the landing page.

### The roles

| Token | What it is |
|-------|-----------|
| `deep` / `deep-soft` | The water. Landing page, gate, anything immersive. |
| `page` | App background in the reading experience. |
| `surface` / `surface-sunk` | Cards and the Scripture reading surface; wells and inputs. |
| `line` | Hairlines and dividers. |
| `ink` / `ink-soft` / `ink-faint` | Text, in three weights of emphasis. |
| `on-deep` / `on-deep-soft` | Text sitting on `deep`. |
| `accent` / `accent-ink` / `accent-wash` | The single accent. Used sparingly on purpose. |
| `verified` / `caution` / `alert` (+ `-wash`) | Citation states. These carry meaning. |
| `focus` | The focus ring. Accessibility, not decoration. |

### Dark mode is not optional

A lot of this happens early morning and late at night. Every colour is declared three times: light
in `@theme`, dark under `prefers-color-scheme`, dark again under `[data-theme="dark"]` for the
manual switch. **If you add a colour, add it in all three places** or dark mode will silently
inherit the light value. The switch lives in `components/ThemeSwitch.tsx`, on Explore and the
review pages. The landing page stays Navy in both themes.

## Three type registers

From [BRAND.md](BRAND.md): a reader must be able to tell at a glance what is Scripture, what is the
guide, and what is interface.

| Token | Used for | Class |
|-------|----------|-------|
| `--font-scripture` | The words of Scripture. A real reading face. | `.scripture` |
| `--font-voice` | The guide speaking. Warm, conversational. | `.voice` |
| `--font-ui` | Buttons, labels, metadata. Quiet. | default |

Archivo (interface, the guide, headings) and Literata (Scripture) load in
[`apps/web/src/app/layout.tsx`](../apps/web/src/app/layout.tsx). Fraunces belongs to the logo files
only. The visual spec is [branding/260926_Biblefish_Brand_Guide.md](branding/260926_Biblefish_Brand_Guide.md).

## The logo

[`apps/web/src/components/Mark.tsx`](../apps/web/src/components/Mark.tsx) renders the supplied
lockup and mark. The files live in `apps/web/public/brand/` (copied from `docs/branding/`). Do not
retype the wordmark or recolor the paths — pick the primary file on Shore and the reversed file
on Navy.

## What the current design is

Navy, Shore, Mist, and a little Ember, per the brand guide. Scripture is Literata on a white
card so it reads as the text, not as the interface. Dark mode uses Navy as the page. A light/dark
switch stores the choice on the device.

Two things in it are load-bearing and worth keeping whatever the palette becomes:

1. **Scripture looks different from everything else.** Different face, larger size, its own card
   with the reference and the translation credit attached. A reader should never be confused about
   whether they are looking at the Bible or at us.
2. **No gamification.** No streaks, no badges, no "you're on fire." Our entire premise is that
   people feel guilty about their Bible reading; a product that manufactures more of that feeling in
   exchange for engagement has betrayed the vision. This will get proposed. The answer is no.

## Where to look

```
apps/web/src/
  app/theme.css        ← all tokens. the file.
  app/globals.css      ← base styles, the three type registers, focus ring
  app/layout.tsx       ← fonts load here
  app/page.tsx         ← landing page, with sign in and create account
  app/explore/page.tsx ← the conversation
  components/Mark.tsx       ← logo
  components/Passage.tsx    ← Scripture card + citation chip
  components/Conversation.tsx ← the chat itself
```

## Rules for anyone adding UI

1. **No raw colour values.** If a token does not exist for what you need, add one to `theme.css`
   rather than reaching for `#hex` or `bg-blue-500`.
2. **Never remove the focus ring** without replacing it with something equally visible.
3. **Phone width first.** 16px side gutter minimum (`--spacing-gutter`), no horizontal scroll.
4. **Colour never carries meaning alone.** Every verification state pairs with a word or an icon,
   for colour-blind readers and for screenshots.
