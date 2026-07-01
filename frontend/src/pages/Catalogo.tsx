import { useState } from "react";
import { useCatalogo, useStores } from "../api/hooks";
import { Chip, Input, PageHeader, Panel } from "../components/ui";
import { ProductTable } from "../components/ProductTable";
import { useI18n } from "../lib/i18n";
import { storeColor, storeLabel } from "../lib/stores";

export default function Catalogo() {
  const { d } = useI18n();
  const { data: stores = [] } = useStores();
  const [q, setQ] = useState("");
  const [active, setActive] = useState<string[]>([]);
  const [promos, setPromos] = useState(false);

  const { data, isFetching } = useCatalogo(q, active, promos);

  const toggle = (s: string) =>
    setActive((cur) => (cur.includes(s) ? cur.filter((x) => x !== s) : [...cur, s]));

  return (
    <div>
      <PageHeader title={d.catTitle} hint={d.catHint} />

      <Panel className="mb-5 px-5 py-4">
        <Input
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={d.catPlaceholder}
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
          <Chip
            active={promos}
            onClick={() => setPromos((p) => !p)}
            dotColor="var(--color-promo)"
            className="ml-auto"
          >
            {d.catOnlyPromos}
          </Chip>
        </div>
      </Panel>

      <Panel>
        <div className="flex items-center justify-between border-b border-line px-5 py-3 text-body text-ink-3">
          <span>
            <strong className="font-mono text-ink">{data?.count ?? 0}</strong> {d.catResults}
            {active.length > 0 && ` · ${active.map(storeLabel).join(", ")}`}
          </span>
          {isFetching && <span className="text-ink-4">{d.searching}</span>}
        </div>
        <ProductTable items={data?.items ?? []} />
      </Panel>
    </div>
  );
}
