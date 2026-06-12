export interface StoreMeta {
  label: string;
  color: string; // CSS variable reference for the colour spine
}

export const STORE_META: Record<string, StoreMeta> = {
  continente: { label: "Continente", color: "var(--color-continente)" },
  auchan: { label: "Auchan", color: "var(--color-auchan)" },
  "pingo-doce": { label: "Pingo Doce", color: "var(--color-pingo)" },
};

export const storeLabel = (s: string): string => STORE_META[s]?.label ?? s;
export const storeColor = (s: string): string =>
  STORE_META[s]?.color ?? "var(--color-line-3)";
