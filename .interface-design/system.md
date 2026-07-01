# Interface Design System — loja-scrapper

The dashboard for a Portuguese supermarket price tracker (Continente, Auchan,
Pingo Doce). FastAPI + React/TS/Vite, **Tailwind v4** (CSS-first `@theme`).

## Direction & feel

Design from the product's world — a supermarket shelf, not a generic SaaS panel.
Warm **receipt-paper** canvas, ink the colour of a printed price, store accents
pulled from the real chains, a price-tag yellow for promotions. Practical,
trustworthy, data-dense but legible. Explicitly **reject** cold teal/indigo
gradients, dark sidebars, and icon-left metric boxes.

## Depth strategy

**Surface-color shifts** (not shadows). Lightness-only steps on a warm-neutral hue:
`--paper` (canvas) → `--panel` (card) → `--panel-2` (popover) ; `--inset` (inputs,
slightly darker = "type here"). Borders are low-opacity warm ink in a 3-step
progression (`--line` / `--line-2` / `--line-3`), never harsh hex. Sidebar shares
the canvas hue, separated only by a border.

## Tokens (in `frontend/src/styles/tokens.css`, `@theme` block)

- Surfaces: `--color-paper #f6f1e7`, `--color-panel #fbf8f1`, `--color-panel-2 #fffdf8`, `--color-inset #efe9dc`
- Text (4 levels): `--color-ink #211c14`, `--color-ink-2 #5b5346`, `--color-ink-3 #8a8071`, `--color-ink-4 #b6ab98`
- Store accents (colour spine): `--color-continente #d81e05`, `--color-auchan #ea5b0c`, `--color-pingo #0a7d3e`
- Semantic: `--color-promo #f4b500` (+ `--color-promo-ink #6b4e00`), `--color-down`/`--color-up`, `--color-brand` (= produce green)
- Type: `--font-display` Space Grotesk, `--font-sans` Hanken Grotesk, `--font-mono` Spline Sans Mono (tabular)
- Radius: `--radius-tag .5rem`, `--radius-card .875rem`
- Motion: `--ease-out-expo` cubic-bezier(0.16,1,0.3,1), `--ease-in-out-expo`
  cubic-bezier(0.87,0,0.13,1) — Tailwind emits `ease-out-expo` etc. Browser
  defaults (`ease`, `linear`) are banned on new transitions/animations.

## Spacing

Base unit 4px (Tailwind default scale). Card padding `px-5 py-4`; section gaps
`gap-5`; page gutter `px-8 py-7`, content `max-w-6xl`.

## Typography rules

- Headings: `font-display` (Space Grotesk), 600–700, tight tracking.
- Body/labels: `font-sans` (Hanken Grotesk). Uppercase tracked labels for metadata.
- **Every price / €-per-unit uses `font-mono` with tabular figures** so columns align.

### Type scale (the only allowed sizes)

Defined as `--text-*` tokens in `tokens.css` `@theme`; Tailwind emits a `text-*`
utility for each. **Never write `text-[Npx]`** — use a step. Dense dashboard, so
the steps are small and tight.

| Utility | Size | Use |
|---|---|---|
| `text-label` | 11px | uppercase tracked metadata |
| `text-meta` | 12px | captions, secondary detail |
| `text-body` | 13px | default UI text (most common) |
| `text-field` | 14px | inputs, body copy |
| `text-title` | 15px | panel / section titles |
| `text-brand` | 17px | wordmark |
| `text-h1` | 30px | page headings, etiqueta price |
| `text-metric` | 26px | hero metric numbers (`MetricTag`) |

## Signature components (reuse, don't reinvent)

- **`.etiqueta`** (`tokens.css` `@layer components` + `components/Etiqueta.tsx`): the
  best €/unit as a physical shelf price tag — promo-yellow, notched punch-hole,
  mono price. Used for the Comparador winner.
- **`.store-spine`**: a 3px left rail tinted by source, set via `style={{'--spine': storeColor(s)}}`.
  On every product row, metric tag, roster item, run row, freshness bar. The way
  you read "which store" without reading the label.
- **`MetricTag`**: a punched metric (mono value + tracked label + store-spine accent),
  not an icon-left number box.
- **`Panel` / `Button` / `ButtonLink` / `Input`** primitives in `components/ui.tsx`.
  `ButtonLink` = anchor dressed as default Button (downloads, external links) —
  never restyle an `<a>` by hand.
- Store identity helpers: `lib/stores.ts` (`storeLabel`, `storeColor`).

## Motion & micro-detail

- **Reveal choreography** (`tokens.css`): `.reveal` rises an element onto the
  paper (0.55s expo-out), staggered via inline `--reveal-delay` (steps of
  40–80ms); `.page-enter` wraps each route (`App.tsx` keys the content div by
  pathname). PageHeader title/hint and sidebar nav items stagger on mount.
- **Etiqueta is the signature moment**: hangs at −0.5° (pivot = punch hole),
  drops in with `tag-drop`, straightens on hover. Don't add competing entrances
  next to it.
- All animation is decorative-only and disabled under
  `prefers-reduced-motion: reduce`.
- Branded `::selection` (promo yellow on promo-ink); global `:focus-visible` =
  2px brand outline. Buttons/chips press down (`active:scale`), inputs lift to
  `panel-2` on focus.
- Keep motion quiet: this is a dense data tool — no parallax, no scroll
  hijacking, nothing longer than ~0.6s.

## Recurring patterns

- **Empty state**: centered ghost price `€ —,——` (mono, `text-ink-4`) + one
  `text-field text-ink-3` line + one `text-meta text-ink-4` helper line. Same
  shape everywhere (Catálogo, Comparador, Histórico, Alertas).
- **Status pills**: rounded-full, `text-meta font-600`, tinted bg at /12–/20 —
  labels always in Portuguese (`concluído`, `em curso`, `erro`, `abortado`).
- **Icons**: lucide-react only, `strokeWidth` 1.75–2.5 by size. No unicode
  glyph buttons (▶ ⏹ ◉ banned); sort indicators are lucide chevrons.
- **Charts** (Recharts): grid `--color-line` horizontal-only, axes `--color-ink-4`
  11px, tooltip on `--color-panel-2` + `--color-line-2` border, line entrance
  ≤600ms — never the 1500ms default.

## Consistency checks

- **i18n**: every user-facing string comes from the typed dictionary in
  `frontend/src/lib/i18n.tsx` (`useI18n().d`) — never hardcode UI text in a
  component. Languages: pt (default) / es / en; picker = `LangSelect`
  (sidebar footer): inline-SVG flag + name, upward dropdown on `panel-2`,
  Escape/click-outside close. Flag SVGs use literal real-world hex (like brand
  logos) — the one sanctioned exception to tokens-only.
  Numbers/dates go through `lib/format.ts` (`num`, `eur`, `timeAgo`),
  which follow the active language. The assistant's reply language is sent as
  `lang` on `/api/assistant/chat`.

- Colours only from the tokens above; no raw hex in components.
- One depth strategy: surface shifts + soft borders. No drop shadows.
- Store colour comes from `storeColor()`, never hardcoded per component.
- New prices/numbers → `font-mono`. New surfaces → reuse `Panel`.
- Font size only from the type scale (`text-body`, `text-title`…); no `text-[Npx]`.
- Recurring selection pills → `Chip` from `ui.tsx`, never an inline `<button>`.
