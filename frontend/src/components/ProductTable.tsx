import { useMemo, useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { Thumb } from "./ui";
import { eur, perUnit } from "../lib/format";
import { useI18n } from "../lib/i18n";
import { storeColor, storeLabel } from "../lib/stores";
import type { ProductRow } from "../types";

type SortKey = "store" | "name" | "price" | "unit_price";

/** Catalog grid: every row carries its store colour spine; promos flagged. */
export function ProductTable({ items }: { items: ProductRow[] }) {
  const { d } = useI18n();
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
      className={`cursor-pointer select-none px-3 py-2.5 text-meta font-600 uppercase tracking-wider text-ink-3 transition-colors duration-200 ease-out-expo hover:text-ink ${right ? "text-right" : "text-left"}`}
    >
      <span className={`inline-flex items-center gap-0.5 ${right ? "flex-row-reverse" : ""}`}>
        {label}
        {sort === key &&
          (asc ? (
            <ChevronUp className="h-3 w-3 text-ink-4" strokeWidth={2.5} />
          ) : (
            <ChevronDown className="h-3 w-3 text-ink-4" strokeWidth={2.5} />
          ))}
      </span>
    </th>
  );

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse">
        <thead>
          <tr className="border-b border-line-2">
            {head("store", d.tblStore)}
            {head("name", d.tblProduct)}
            {head("price", d.tblPrice, true)}
            {head("unit_price", d.tblUnitPrice, true)}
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
              <td className="whitespace-nowrap px-3 py-2.5 text-body text-ink-2">
                {storeLabel(p.store)}
              </td>
              <td className="px-3 py-2.5">
                <div className="flex items-center gap-3">
                  <Thumb src={p.image_url} alt={p.name} className="h-10 w-10" />
                  <div className="min-w-0">
                    <div className="text-field text-ink">{p.name}</div>
                    {(p.brand || p.quantity) && (
                      <div className="text-meta text-ink-3">
                        {[p.brand, p.quantity].filter(Boolean).join(" · ")}
                      </div>
                    )}
                  </div>
                </div>
              </td>
              <td className="whitespace-nowrap px-3 py-2.5 text-right">
                {p.promo_price != null ? (
                  <span className="inline-flex items-center gap-1.5">
                    <span className="rounded bg-promo px-1.5 py-0.5 font-mono text-body font-600 text-promo-ink">
                      {eur(p.promo_price)}
                    </span>
                    <span className="font-mono text-meta text-ink-4 line-through">
                      {eur(p.list_price ?? p.price)}
                    </span>
                  </span>
                ) : (
                  <span className="font-mono text-field text-ink">{eur(p.price)}</span>
                )}
              </td>
              <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono text-body text-ink-2">
                {p.unit_price != null ? perUnit(p.unit_price, p.unit) : "—"}
              </td>
              <td className="px-3 py-2.5 text-right">
                {p.url && (
                  <a
                    href={p.url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-body font-600 text-brand hover:underline"
                  >
                    {d.tblOpen} ↗
                  </a>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {items.length === 0 && (
        <div className="flex flex-col items-center gap-1.5 px-3 py-12 text-center">
          <span className="font-mono text-metric font-600 text-ink-4" aria-hidden>
            € —,——
          </span>
          <p className="text-field text-ink-3">{d.noResults}</p>
          <p className="text-meta text-ink-4">{d.tblEmptyHelp}</p>
        </div>
      )}
    </div>
  );
}
