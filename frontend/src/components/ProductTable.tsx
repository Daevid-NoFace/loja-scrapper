import { useMemo, useState } from "react";
import { eur, perUnit } from "../lib/format";
import { storeColor, storeLabel } from "../lib/stores";
import type { ProductRow } from "../types";

type SortKey = "store" | "name" | "price" | "unit_price";

/** Catalog grid: every row carries its store colour spine; promos flagged. */
export function ProductTable({ items }: { items: ProductRow[] }) {
  const [sort, setSort] = useState<SortKey>("name");
  const [asc, setAsc] = useState(true);

  const sorted = useMemo(() => {
    const dir = asc ? 1 : -1;
    return [...items].sort((a, b) => {
      const av = a[sort];
      const bv = b[sort];
      if (av == null) return 1;
      if (bv == null) return -1;
      if (typeof av === "number" && typeof bv === "number") return (av - bv) * dir;
      return String(av).localeCompare(String(bv)) * dir;
    });
  }, [items, sort, asc]);

  const head = (key: SortKey, label: string, right = false) => (
    <th
      onClick={() => (sort === key ? setAsc(!asc) : (setSort(key), setAsc(true)))}
      className={`cursor-pointer select-none px-3 py-2.5 text-[12px] font-600 uppercase tracking-wider text-ink-3 hover:text-ink ${right ? "text-right" : "text-left"}`}
    >
      {label}
      {sort === key && <span className="ml-1 text-ink-4">{asc ? "▲" : "▼"}</span>}
    </th>
  );

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse">
        <thead>
          <tr className="border-b border-line-2">
            {head("store", "Loja")}
            {head("name", "Produto")}
            {head("price", "Preço", true)}
            {head("unit_price", "€/unid.", true)}
            <th className="px-3 py-2.5" />
          </tr>
        </thead>
        <tbody>
          {sorted.map((p) => (
            <tr
              key={p.id}
              className="store-spine border-b border-line transition-colors hover:bg-inset/60"
              style={{ ["--spine" as string]: storeColor(p.store) }}
            >
              <td className="whitespace-nowrap px-3 py-2.5 text-[13px] text-ink-2">
                {storeLabel(p.store)}
              </td>
              <td className="px-3 py-2.5">
                <div className="text-[14px] text-ink">{p.name}</div>
                {(p.brand || p.quantity) && (
                  <div className="text-[12px] text-ink-3">
                    {[p.brand, p.quantity].filter(Boolean).join(" · ")}
                  </div>
                )}
              </td>
              <td className="whitespace-nowrap px-3 py-2.5 text-right">
                {p.promo_price != null ? (
                  <span className="inline-flex items-center gap-1.5">
                    <span className="rounded bg-promo px-1.5 py-0.5 font-mono text-[13px] font-600 text-promo-ink">
                      {eur(p.promo_price)}
                    </span>
                    <span className="font-mono text-[12px] text-ink-4 line-through">
                      {eur(p.list_price ?? p.price)}
                    </span>
                  </span>
                ) : (
                  <span className="font-mono text-[14px] text-ink">{eur(p.price)}</span>
                )}
              </td>
              <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono text-[13px] text-ink-2">
                {p.unit_price != null ? perUnit(p.unit_price, p.unit) : "—"}
              </td>
              <td className="px-3 py-2.5 text-right">
                {p.url && (
                  <a
                    href={p.url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[13px] font-600 text-brand hover:underline"
                  >
                    abrir ↗
                  </a>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {items.length === 0 && (
        <p className="px-3 py-10 text-center text-[14px] text-ink-3">Sem resultados</p>
      )}
    </div>
  );
}
