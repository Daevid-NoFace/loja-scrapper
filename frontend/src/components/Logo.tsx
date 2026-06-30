// Brand marks — the etiqueta (promo tag) + store-spine data lines, tokenized so
// they re-theme from tokens.css. Inlined (not <img>) so the lockup text picks up
// the page-loaded Space Grotesk; an <img>-referenced SVG won't fetch the webfont.

function Etiqueta() {
  return (
    <>
      <rect x="16" y="16" width="48" height="48" rx="8" fill="var(--color-promo)" />
      <circle
        cx="26"
        cy="26"
        r="4"
        fill="var(--color-paper)"
        stroke="var(--color-ink)"
        strokeOpacity={0.25}
        strokeWidth="1.5"
      />
      <rect x="40" y="30" width="14" height="4" rx="2" fill="var(--color-continente)" />
      <rect x="40" y="38" width="14" height="4" rx="2" fill="var(--color-auchan)" />
      <rect x="40" y="46" width="14" height="4" rx="2" fill="var(--color-pingo)" />
    </>
  );
}

export function LogoMark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 80" className={className} role="img" aria-label="loja-scrapper">
      <Etiqueta />
    </svg>
  );
}

export function LogoLockup({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 260 80"
      className={className}
      role="img"
      aria-label="Portugal Loja Scrapper"
    >
      <Etiqueta />
      <text
        x="76"
        y="38"
        fontSize="16"
        letterSpacing="1"
        fill="var(--color-ink)"
        style={{ fontFamily: "var(--font-display)", fontWeight: 700 }}
      >
        PORTUGAL LOJA
      </text>
      <text
        x="76"
        y="58"
        fontSize="17"
        letterSpacing="0.5"
        fill="var(--color-brand)"
        style={{ fontFamily: "var(--font-display)", fontWeight: 600 }}
      >
        SCRAPPER
      </text>
    </svg>
  );
}
