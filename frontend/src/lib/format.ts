/** Portuguese-style euro formatting: 1.5 -> "1,50 €". */
export const eur = (v: number | null | undefined): string =>
  v == null ? "—" : `${v.toFixed(2).replace(".", ",")} €`;

export const perUnit = (
  v: number | null | undefined,
  unit: string | null | undefined,
): string => (v == null ? "" : `${v.toFixed(2).replace(".", ",")} €/${unit ?? ""}`);

/** Relative time in Portuguese: "há 5 min", "há 3 h", "há 2 dias". */
export function timeAgo(iso: string | null | undefined): string {
  if (!iso) return "—";
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return "—";
  const secs = Math.max(0, (Date.now() - then) / 1000);
  if (secs < 60) return "agora mesmo";
  const mins = Math.floor(secs / 60);
  if (mins < 60) return `há ${mins} min`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `há ${hrs} h`;
  const days = Math.floor(hrs / 24);
  return `há ${days} ${days === 1 ? "dia" : "dias"}`;
}

/** Hours since timestamp, for freshness bars. */
export function hoursSince(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return null;
  return (Date.now() - then) / 3_600_000;
}
