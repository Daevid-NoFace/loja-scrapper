import { getLang, LOCALE } from "./i18n";

/** Euro formatting following the app language: pt/es "1,50 €" · en "€1.50". */
export const eur = (v: number | null | undefined): string => {
  if (v == null) return "—";
  return getLang() === "en" ? `€${v.toFixed(2)}` : `${v.toFixed(2).replace(".", ",")} €`;
};

export const perUnit = (
  v: number | null | undefined,
  unit: string | null | undefined,
): string => {
  if (v == null) return "";
  const n = getLang() === "en" ? v.toFixed(2) : v.toFixed(2).replace(".", ",");
  return `${n} €/${unit ?? ""}`;
};

/** Integer with the locale's thousands separator. */
export const num = (v: number): string => v.toLocaleString(LOCALE[getLang()]);

/** Minimum saleable weight in kg, from the scraper's "min 0.25 kg" tag.
 *  The prefix is required: a bare "2 kg" in `quantity` is a package size. */
export const parseMinKg = (q: string | null | undefined): number | null => {
  const m = /^min\s+([\d.]+)\s*kg$/i.exec((q ?? "").trim());
  const v = m ? Number(m[1]) : NaN;
  return Number.isFinite(v) && v > 0 ? v : null;
};

/** Mass in the reader's language, promoted to grams below 1 kg: "250 g" / "1,3 kg". */
export const mass = (kg: number): string => {
  const [v, u] = kg < 1 ? [Math.round(kg * 1000), "g"] : [kg, "kg"];
  return `${v.toLocaleString(LOCALE[getLang()])} ${u}`;
};

const AGO: Record<string, { now: string; unit: (v: number, u: string) => string }> = {
  pt: { now: "agora mesmo", unit: (v, u) => `há ${v} ${u}` },
  es: { now: "ahora mismo", unit: (v, u) => `hace ${v} ${u}` },
  en: { now: "just now", unit: (v, u) => `${v} ${u} ago` },
};

const DAY: Record<string, [string, string]> = {
  pt: ["dia", "dias"],
  es: ["día", "días"],
  en: ["day", "days"],
};

/** Relative time in the app language: "há 5 min" / "hace 5 min" / "5 min ago". */
export function timeAgo(iso: string | null | undefined): string {
  if (!iso) return "—";
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return "—";
  const lang = getLang();
  const a = AGO[lang];
  const secs = Math.max(0, (Date.now() - then) / 1000);
  if (secs < 60) return a.now;
  const mins = Math.floor(secs / 60);
  if (mins < 60) return a.unit(mins, "min");
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return a.unit(hrs, "h");
  const days = Math.floor(hrs / 24);
  return a.unit(days, DAY[lang][days === 1 ? 0 : 1]);
}

/** Hours since timestamp, for freshness bars. */
export function hoursSince(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return null;
  return (Date.now() - then) / 3_600_000;
}
