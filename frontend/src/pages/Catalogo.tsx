import { useState } from "react";
import { useCatalogo, useStores } from "../api/hooks";
import { Input, PageHeader, Panel } from "../components/ui";
import { ProductTable } from "../components/ProductTable";
import { storeColor, storeLabel } from "../lib/stores";

export default function Catalogo() {
  const { data: stores = [] } = useStores();
  const [q, setQ] = useState("");
  const [active, setActive] = useState<string[]>([]);
  const [promos, setPromos] = useState(false);

  const { data, isFetching } = useCatalogo(q, active, promos);

  const toggle = (s: string) =>
    setActive((cur) => (cur.includes(s) ? cur.filter((x) => x !== s) : [...cur, s]));

  return (
    <div>
      <PageHeader
        title="Catálogo de Produtos"
        hint="Pesquise em português — a busca compreende acentos e variações."
      />

      <Panel className="mb-5 px-5 py-4">
        <Input
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="azeite virgem extra, leite meio gordo…"
        />
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {stores.map((s) => {
            const on = active.includes(s);
            return (
              <button
                key={s}
                onClick={() => toggle(s)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[13px] font-500 transition-colors ${
                  on
                    ? "border-transparent bg-ink text-panel-2"
                    : "border-line-2 text-ink-2 hover:bg-inset"
                }`}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ background: storeColor(s) }}
                />
                {storeLabel(s)}
              </button>
            );
          })}
          <label className="ml-auto inline-flex cursor-pointer items-center gap-2 text-[13px] text-ink-2">
            <input
              type="checkbox"
              checked={promos}
              onChange={(e) => setPromos(e.target.checked)}
              className="accent-[var(--color-promo)]"
            />
            Apenas promoções
          </label>
        </div>
      </Panel>

      <Panel>
        <div className="flex items-center justify-between border-b border-line px-5 py-3 text-[13px] text-ink-3">
          <span>
            <strong className="font-mono text-ink">{data?.count ?? 0}</strong> resultados
            {active.length > 0 && ` · ${active.map(storeLabel).join(", ")}`}
          </span>
          {isFetching && <span className="text-ink-4">a procurar…</span>}
        </div>
        <ProductTable items={data?.items ?? []} />
      </Panel>
    </div>
  );
}
