import { useMemo, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useHistSearch, useHistSeries } from "../api/hooks";
import { Input, PageHeader, Panel } from "../components/ui";
import { storeColor } from "../lib/stores";
import type { HistHit } from "../types";

const LINE_COLORS = [
  "var(--color-continente)",
  "var(--color-pingo)",
  "var(--color-auchan)",
  "var(--color-ink-2)",
  "var(--color-promo-ink)",
];

export default function Historico() {
  const [q, setQ] = useState("");
  const [picks, setPicks] = useState<HistHit[]>([]);
  const { data: hits = [] } = useHistSearch(q);
  const ids = picks.map((p) => p.id);
  const { data: seriesData } = useHistSeries(ids);
  const series = seriesData?.series ?? [];

  const chart = useMemo(() => {
    const byTime = new Map<string, Record<string, number | string>>();
    for (const s of series) {
      for (const pt of s.points) {
        const row = byTime.get(pt.t) ?? { t: pt.t };
        row[s.label] = pt.price;
        byTime.set(pt.t, row);
      }
    }
    return [...byTime.values()].sort((a, b) => String(a.t).localeCompare(String(b.t)));
  }, [series]);

  const toggle = (h: HistHit) =>
    setPicks((cur) =>
      cur.find((x) => x.id === h.id)
        ? cur.filter((x) => x.id !== h.id)
        : cur.length >= 5
          ? cur
          : [...cur, h],
    );

  return (
    <div>
      <PageHeader
        title="Evolução de Preços"
        hint="Acompanhe variações ao longo do tempo. Uma linha só muda quando o preço muda."
      />

      <Panel className="mb-5 px-5 py-4">
        <Input
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="azeite"
        />
        {hits.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {hits.map((h) => {
              const on = ids.includes(h.id);
              return (
                <button
                  key={h.id}
                  onClick={() => toggle(h)}
                  disabled={!on && picks.length >= 5}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] transition-colors disabled:opacity-40 ${
                    on
                      ? "border-transparent bg-ink text-panel-2"
                      : "border-line-2 text-ink-2 hover:bg-inset"
                  }`}
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ background: storeColor(h.store) }}
                  />
                  {h.name.slice(0, 36)}
                </button>
              );
            })}
          </div>
        )}
        {picks.length >= 5 && (
          <p className="mt-2 text-[12px] text-ink-3">Máximo de 5 produtos.</p>
        )}
      </Panel>

      <Panel title="Gráfico" hint="€ ao longo do tempo (preço com promoção quando ativa).">
        <div className="px-3 py-4">
          {chart.length === 0 ? (
            <p className="py-16 text-center text-[14px] text-ink-3">
              Selecione produtos para ver o histórico.
            </p>
          ) : (
            <ResponsiveContainer width="100%" height={360}>
              <LineChart data={chart} margin={{ top: 8, right: 16, bottom: 8, left: 0 }}>
                <CartesianGrid stroke="var(--color-line)" vertical={false} />
                <XAxis
                  dataKey="t"
                  tickFormatter={(t: string) => t.slice(5, 10)}
                  stroke="var(--color-ink-4)"
                  fontSize={11}
                />
                <YAxis
                  stroke="var(--color-ink-4)"
                  fontSize={11}
                  tickFormatter={(v: number) => `${v}€`}
                  width={48}
                />
                <Tooltip
                  contentStyle={{
                    background: "var(--color-panel-2)",
                    border: "1px solid var(--color-line-2)",
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                />
                {series.map((s, i) => (
                  <Line
                    key={s.id}
                    type="stepAfter"
                    dataKey={s.label}
                    stroke={LINE_COLORS[i % LINE_COLORS.length]}
                    strokeWidth={2}
                    dot={false}
                    connectNulls
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>
      </Panel>
    </div>
  );
}
