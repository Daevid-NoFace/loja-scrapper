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
| `text-h1` | 24px | page headings |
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
- **`Panel` / `Button` / `Input`** primitives in `components/ui.tsx`.
- Store identity helpers: `lib/stores.ts` (`storeLabel`, `storeColor`).

## Consistency checks

- Colours only from the tokens above; no raw hex in components.
- One depth strategy: surface shifts + soft borders. No drop shadows.
- Store colour comes from `storeColor()`, never hardcoded per component.
- New prices/numbers → `font-mono`. New surfaces → reuse `Panel`.
- Font size only from the type scale (`text-body`, `text-title`…); no `text-[Npx]`.
- Recurring selection pills → `Chip` from `ui.tsx`, never an inline `<button>`.
