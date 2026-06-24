import { useState } from "react";
import { useCatalogo, useStores } from "../api/hooks";
import { Chip, Input, PageHeader, Panel } from "../components/ui";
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
          {stores.map((s) => (
            <Chip
              key={s}
              active={active.includes(s)}
              onClick={() => toggle(s)}
              dotColor={storeColor(s)}
            >
              {storeLabel(s)}
            </Chip>
          ))}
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
