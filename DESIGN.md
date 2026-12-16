# TrackGeek Design System

Derived from the user profile (`src/routes/user/$username/index.tsx`, `src/components/pages/user/overview-tab/`, `user-profile-header.tsx`) and the media details page (`src/routes/anime/$slug.tsx`, `src/components/pages/details/`). New screens must match this; do not invent a parallel look.

## Principles

- Dark-only, content-first. Covers and posters are the visual weight; chrome stays quiet.
- One surface language: `Card` on `zinc-950`, muted tiles inside cards, malachite as the single accent.
- Color is semantic (media type, status) and appears only as low-opacity tints plus a `-300`/`-400` icon.
- Tailwind v4 utilities only. Theme lives in `src/global.css`. No new CSS unless Tailwind cannot express it.
- Icons: `@iconify/react`, `lucide:*` for UI, `simple-icons:*` for brands. Sizes `size-4` inline, `size-5` card titles.
- No comments in code. Strings via i18next, `en-US` only (see `AGENTS.md`).

## Tokens

Source: `src/global.css` (`@theme inline`, `:root`).

| Role | Token | Value |
| --- | --- | --- |
| Page background | `bg-background` | `zinc-950` |
| Card surface | `bg-card` | `zinc-900` |
| Muted tile | `bg-muted` / `bg-muted/50` | `oklch(0.269 0 0)` |
| Primary accent | `primary` | `malachite-500` |
| Secondary accent | `secondary` | `malachite-400` |
| Accent | `accent` | `malachite-600` |
| Border | `border-border` | `malachite-700` (use `/30`, `/50` for hairlines) |
| Input border | `input` | `malachite-800` |
| Ring | `ring` | `malachite-400` |
| Text strong | `text-card-foreground` | `oklch(0.985 0 0)` |
| Text soft | `text-muted-foreground` | `oklch(0.708 0 0)` |
| Destructive | `text-destructive` | `oklch(0.704 0.191 22)` |
| Radius base | `--radius` | `0.625rem` (`rounded-md` 8px, `rounded-lg` 10px, `rounded-xl` 14px, `rounded-2xl` 18px) |

Font: Archivo (`font-optical-sizing: auto`). No second family.

### Media-type palette

Used for stats tiles, XP levels, progress. Tint `from-{c}-500/20`, border `border-{c}-500/30`, icon `text-{c}-300`.

| Type | Icon | Color |
| --- | --- | --- |
| Anime | `lucide:mountain` | purple |
| Manga | `lucide:library-big` | rose |
| TV | `lucide:tv-minimal-play` | blue |
| Movie | `lucide:clapperboard` | amber |
| Game | `lucide:gamepad-2` | emerald |
| Book | `lucide:book` | indigo |

### Status palette (quick status buttons)

Planning purple-400, Watching `primary`, Completed `chart-3` (amber). Hover: `hover:border-{c}` + `hover:bg-{c}/20`; active: `border-{c} bg-{c}/20`; icon chip: `bg-linear-to-r from-{c}/20 to-{c2}/20 border-{c}/30`.

## Layout

- Page container: `max-w-7xl w-full mx-auto px-4 py-5`, vertical rhythm `gap-5`.
- Full-bleed pages set `staticData: { layout: "full" }` and own their container.
- Two-column content: main `md:w-2/3` + aside `md:w-1/3`, `gap-5` (profile) or `gap-6 lg:gap-8` (details). Collapse to one column below `md`.
- Details pages: sticky left sidebar (`md:w-2/5 lg:w-1/3 md:sticky md:top-4`), content right; both inside `Card className="overflow-hidden"` via `DetailsPageLayout`.
- Responsive grids: `Grid minColSize="120px|128px|185px"` for tiles and covers; explicit `grid-cols-1 sm:grid-cols-2 lg:grid-cols-3` for list cards.
- Spacing scale in use: `gap-1`, `gap-2`, `gap-3`, `gap-4`, `gap-5`. Card inner padding `px-6 py-6`; nested tiles `p-3` / `p-4`.

## Hero (profile)

- Banner: full-width `h-82.5`, `object-cover`, optional effect overlay (`BANNER_EFFECT_CLASSES`), bottom fade `bg-linear-to-t from-background to-transparent`. Fallback is the profile color background.
- Header overlaps banner: `relative -mt-30`, row on `lg`, column below. Avatar `size-40` with optional frame, `border border-border` (`border-2` for gradient profiles).
- Identity block: name `text-3xl font-bold text-card-foreground`, level `Badge variant="secondary"`, title `Badge variant="outline"`, `@username` `text-accent-foreground hover:underline`, meta `text-sm text-muted-foreground`.
- Stat pills: `bg-muted px-3 py-1 rounded-full text-sm`, bold number `font-semibold text-card-foreground` + label `text-muted-foreground ml-2`.
- Actions: `Button variant="secondary"` to follow, `variant="outline"` to unfollow/edit; full-width `size="lg"` on mobile.
- Per-profile theming: `profileThemeStyle`, `profileGradientVars`, `.profile-gradient` (card and avatar borders become the gradient). Wrapper must carry both when a profile color exists.

## Hero (media details)

- Sidebar: cover `rounded-lg shadow-xl` at full sidebar width, then quick status buttons, "more options" dialog, divider `border-t border-border`, then info tiles.
- Title: `h1 text-3xl lg:text-4xl font-bold` with `bg-linear-to-r from-card-foreground to-muted-foreground bg-clip-text`.
- Meta row: `flex flex-wrap gap-6 border-b border-border pb-5` with star rating, review count, time left.
- Tabs below: Info, Episodes, Cast, Characters, Lists (count in parentheses).

## Components

### Card
`Card` = `bg-card rounded-xl border py-6 shadow-sm gap-2`. Header: `CardTitle` is `flex items-center gap-2 font-semibold` with a leading `size-5` lucide icon. "See more" link in the title: `text-sm font-medium text-primary hover:underline` + `lucide:arrow-right`. Cards with no data return `null` (not empty shells), except while loading.

### Tabs
`TabsList`: `bg-card border rounded-lg p-[3px] h-9`, `overflow-x-auto justify-start` for many tabs. Active trigger: `secondary-foreground` fill. Tab labels with counts: `Label (n)`; tabs for empty datasets are hidden, not disabled.

### Info tile
`bg-muted/50 rounded-lg border border-border p-3|p-4`, label `text-sm text-muted-foreground`, value `font-medium|font-semibold text-card-foreground`. `DetailsCard` adds a leading icon.

### Stat tile
`rounded-2xl border bg-linear-to-br to-transparent p-4`, media-type tint, icon chip `size-9 rounded-xl bg-white/5`, label `text-xs font-medium text-muted-foreground`, value `text-2xl font-bold`. Hover `shadow-lg`; clickable only when it navigates.

### Cover card
`aspect-3/4 rounded-lg border border-border overflow-hidden`, `bg-cover bg-center`, hover `opacity-80` with `duration-300`. Title below `font-bold text-card-foreground line-clamp-2 hover:text-primary`. Remove button: `absolute top-2 right-2 size-7 rounded-full bg-black/60 text-white`, visible on group hover. Fallback image `/placeholder/cover.webp`.

### List card
`group/list rounded-xl border bg-card p-3 shadow-sm hover:border-primary/50`. Top: cover group (`h-40 rounded-lg`, blurred first-cover backdrop at `opacity-50 blur-2xl`, up to 3 covers `h-28 aspect-3/4` overlapped `-space-x-7`, tilts `-rotate-6 / 0 / rotate-6`, `ring-2 ring-card shadow-xl`, `+N` tile on top with `z-index` above covers). Body: title `font-bold`, item count `text-sm text-muted-foreground` with `lucide:layers`, divider `border-t border-border/50 pt-3`, owner avatar `sm` + name.

### List modal
`DialogContent sm:max-w-5xl max-h-[90vh] flex flex-col p-0`. Header fixed, `relative overflow-hidden px-6 pt-8 pb-6 border-b border-border/50`: blurred cover backdrop `opacity-30`, `from-background` fade, title `text-3xl font-bold`, description `leading-relaxed`, owner pill `rounded-full border bg-background/60 backdrop-blur-sm`, count, actions (`secondary` edit with label, `ghost` destructive icon delete). Body scrolls: `min-h-0 flex-1 overflow-y-auto p-6`. Variant `Tabs` sit between header and grid.

### XP / progress
Level chip `size-14 rounded-2xl bg-primary/10 text-primary`, `Progress` bar, per-type mini tiles `rounded-xl bg-muted/50 p-2`, streak icon `text-orange-400`, coins `text-yellow-400`.

### Badges and pills
- `Badge`: `rounded-md px-2.5 py-0.5 text-xs font-semibold`; variants `secondary`, `outline`, `success` (emerald/15), `warning` (amber/15).
- Relationship pill: `bg-muted px-2 py-0.5 rounded-full text-xs text-muted-foreground`.

### Buttons
`default` primary, `secondary` for affirmative CTAs on profile, `outline` for neutral/reversible, `ghost` for icon actions, `destructive` only inside confirm dialogs. Sizes `sm` (h-8) in cards/modals, `default` (h-9) in headers, `lg` full-width on mobile.

### Empty and loading
- Empty: `Empty className="border-0"` with `EmptyMedia variant="icon"`, `EmptyTitle`, `EmptyDescription`.
- Loading: `Skeleton` shaped like the final element (same height, radius, padding). No spinners for content grids.
- Infinite scroll: `IntersectionObserver` sentinel `rootMargin: 200px`, extra skeleton row while `isFetchingNextPage`.

### Search and filters
`SearchInput` debounced 600ms, `Select` `w-full sm:w-40` for content type, row `flex-col sm:flex-row gap-5 sm:items-end`.

## Motion and interaction

- Transitions: `transition-colors` for hover borders/text, `transition-transform duration-300` for cover lift (`-translate-y-1`), `duration-300` for opacity. Never animate layout properties.
- Hover pattern on cards: border to `primary/50`, title to `text-primary`.
- Focus: inherited ring from `Button`/`Tabs` (`focus-visible:ring-[3px] ring-ring/50`). Custom interactive elements must expose `focus-visible`.
- Respect `prefers-reduced-motion` (already handled for `.anim-hidden`, `tg-float`, `tg-sheen`).

## Do / Don't

- Do reuse `Card`, `Badge`, `Tabs`, `Empty`, `Skeleton`, `Grid`, `ListItemCard`, `FavoriteCard` before building new primitives.
- Do keep one accent (malachite); media-type colors only for media-type semantics.
- Do use `text-muted-foreground` for secondary text, never raw gray values.
- Don't add literal hex colors, new fonts, uppercase tracked labels, or nested cards (cards inside cards).
- Don't put a gradient or glow on text except the details `h1` treatment.
- Don't hardcode numbers in strings; use `t(..., { count })`.