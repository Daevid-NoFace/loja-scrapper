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
import { Chip, Input, PageHeader, Panel } from "../components/ui";
import { useI18n } from "../lib/i18n";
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
  const { d } = useI18n();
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
      <PageHeader title={d.histTitle} hint={d.histHint} />

      <Panel className="mb-5 px-5 py-4">
        <Input
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={d.histPlaceholder}
        />
        {hits.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {hits.map((h) => {
              const on = ids.includes(h.id);
              return (
                <Chip
                  key={h.id}
                  active={on}
                  onClick={() => toggle(h)}
                  disabled={!on && picks.length >= 5}
                  dotColor={storeColor(h.store)}
                >
                  {h.name.slice(0, 36)}
                </Chip>
              );
            })}
          </div>
        )}
        {picks.length >= 5 && <p className="mt-2 text-meta text-ink-3">{d.histMax}</p>}
      </Panel>

      <Panel title={d.histChartTitle} hint={d.histChartHint}>
        <div className="px-3 py-4">
          {chart.length === 0 ? (
            <div className="flex flex-col items-center gap-1.5 py-16 text-center">
              <span className="font-mono text-metric font-600 text-ink-4" aria-hidden>
                € —,——
              </span>
              <p className="text-field text-ink-3">{d.histEmptyMain}</p>
              <p className="text-meta text-ink-4">{d.histEmptyHelp}</p>
            </div>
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
                    animationDuration={550}
                    animationEasing="ease-out"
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
