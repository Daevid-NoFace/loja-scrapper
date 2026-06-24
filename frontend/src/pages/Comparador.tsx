import { useState } from "react";
import { useComparador } from "../api/hooks";
import { Etiqueta } from "../components/Etiqueta";
import { Input, PageHeader, Panel, Thumb } from "../components/ui";
import { eur, perUnit } from "../lib/format";
import { storeColor, storeLabel } from "../lib/stores";

export default function Comparador() {
  const [raw, setRaw] = useState("");
  const [q, setQ] = useState("");
  const { data, isFetching } = useComparador(q);

  return (
    <div>
      <PageHeader
        title="Comparador entre Lojas"
        hint="Compare preços. A melhor opção por €/kg ou €/L aparece em destaque."
      />

      <Panel className="mb-5 px-5 py-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setQ(raw);
          }}
        >
          <Input
            autoFocus
            value={raw}
            onChange={(e) => setRaw(e.target.value)}
            placeholder="leite uht meio gordo 1l"
          />
        </form>
        {data?.query_used && (
          <p className="mt-2 text-meta text-ink-3">
            a comparar por <span className="font-mono text-ink-2">{data.query_used}</span>
          </p>
        )}
      </Panel>

      {!q && (
        <p className="rounded-[var(--radius-card)] border border-dashed border-line-2 px-5 py-10 text-center text-field text-ink-3">
          Digite um produto para comparar entre as três lojas.
        </p>
      )}

      {data?.best && (
        <div className="mb-5">
          <Etiqueta product={data.best} caption="Melhor €/unidade" />
        </div>
      )}

      {q && (
        <div className="grid gap-4 md:grid-cols-3">
          {(data?.columns ?? []).map((col) => (
            <Panel key={col.store} className="h-fit">
              <header
                className="store-spine flex items-center gap-2 border-b border-line px-4 py-3"
                style={{ ["--spine" as string]: storeColor(col.store) }}
              >
                <span className="font-display text-title font-600 text-ink">
                  {storeLabel(col.store)}
                </span>
              </header>
              <ul>
                {col.items.map((p) => {
                  const isBest = data?.best?.id === p.id;
                  return (
                    <li
                      key={p.id}
                      className={`flex gap-3 border-b border-line px-4 py-3 last:border-0 ${isBest ? "bg-promo/10" : ""}`}
                    >
                      <Thumb src={p.image_url} alt={p.name} className="h-12 w-12" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="font-mono text-title font-600 text-ink">
                            {eur(p.promo_price ?? p.price)}
                          </span>
                          {p.promo_price != null && (
                            <span className="rounded bg-promo px-1.5 py-0.5 text-label font-600 text-promo-ink">
                              promo
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 truncate text-body text-ink-2">{p.name}</div>
                        <div className="font-mono text-meta text-ink-3">
                          {perUnit(p.unit_price, p.unit) || "—"}
                        </div>
                      </div>
                    </li>
                  );
                })}
                {col.items.length === 0 && (
                  <li className="px-4 py-6 text-center text-body text-ink-3">
                    Sem resultados
                  </li>
                )}
              </ul>
            </Panel>
          ))}
        </div>
      )}
      {isFetching && <p className="mt-4 text-center text-body text-ink-4">a procurar…</p>}
    </div>
  );
}
