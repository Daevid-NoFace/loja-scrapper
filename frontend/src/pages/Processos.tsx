import { Play, Square } from "lucide-react";
import { useHealth, useStartScrape, useStats, useStopScrape } from "../api/hooks";
import { useEventSource } from "../api/useEventSource";
import { Button, Panel } from "../components/ui";
import { MetricTag } from "../components/MetricTag";
import { storeColor, storeLabel } from "../lib/stores";
import { hoursSince, num, timeAgo } from "../lib/format";
import { useI18n } from "../lib/i18n";
import type { Tick } from "../types";

/** Freshness bar: full & green when just scraped, draining toward stale (24h+). */
function HealthBar({
  store,
  atualizado,
  status,
}: {
  store: string;
  atualizado: string | null;
  status?: "ok" | "stale" | "empty";
}) {
  const { d } = useI18n();
  const h = hoursSince(atualizado);
  const pct = h == null ? 0 : Math.max(4, Math.round((1 - Math.min(h, 24) / 24) * 100));
  const flagged = status === "stale" || status === "empty";
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between">
        <span className="text-body font-500 text-ink-2">{storeLabel(store)}</span>
        {flagged ? (
          <span className="rounded-full bg-up/12 px-2 py-0.5 text-meta font-600 text-up">
            {status === "empty" ? d.healthNoData : d.healthStale}
          </span>
        ) : (
          <span className="font-mono text-meta text-ink-3">{timeAgo(atualizado)}</span>
        )}
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-inset">
        <div
          className="h-full rounded-full transition-all"
          style={{
            width: flagged ? "100%" : `${pct}%`,
            background: flagged ? "var(--color-up)" : storeColor(store),
          }}
        />
      </div>
    </div>
  );
}

export default function Processos() {
  const { d } = useI18n();
  const { data: stats } = useStats();
  const { data: health } = useHealth();
  const healthByStore = new Map((health?.stores ?? []).map((s) => [s.store, s.status]));
  const tick = useEventSource<Tick>("/api/scrape/stream", "tick");
  const start = useStartScrape();
  const stop = useStopScrape();

  const running = tick?.status.running ?? false;
  const runs = tick?.runs ?? [];
  const perStore = stats?.perStore ?? [];

  const totalProd = perStore.reduce((n, s) => n + s.produtos, 0);
  const totalPromo = perStore.reduce((n, s) => n + (s.em_promo ?? 0), 0);
  const errors = runs.filter((r) => r.status === "error" || r.status === "aborted").length;

  return (
    <div>
      <div className="mb-7 flex items-center justify-between">
        <div>
          <h1 className="reveal font-display text-h1 font-700 tracking-[-0.025em] text-ink">
            {d.procTitle}
          </h1>
          <p
            className="reveal mt-1.5 text-field text-ink-3"
            style={{ ["--reveal-delay" as string]: "70ms" }}
          >
            {d.procHint}
          </p>
        </div>
        <span
          className={`reveal inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-body font-600 transition-colors duration-200 ease-out-expo ${
            running
              ? "border-transparent bg-brand text-panel-2"
              : "border-line-2 bg-panel-2 text-ink-3"
          }`}
          style={{ ["--reveal-delay" as string]: "140ms" }}
        >
          <span
            className={`h-2 w-2 rounded-full ${
              running ? "animate-pulse bg-panel-2" : "bg-ink-4"
            }`}
          />
          {running ? d.procRunning : d.procIdle}
        </span>
      </div>

      {/* Freshness bars — the "system health" row */}
      <Panel className="mb-5 px-5 py-4">
        <div className="grid gap-5 sm:grid-cols-3">
          {perStore.map((s) => (
            <HealthBar
              key={s.store}
              store={s.store}
              atualizado={s.atualizado}
              status={healthByStore.get(s.store)}
            />
          ))}
        </div>
      </Panel>

      <div className="grid gap-5 lg:grid-cols-[1fr_20rem]">
        {/* Left: controls + metrics + log */}
        <div className="flex min-w-0 flex-col gap-5">
          <Panel title={d.procStartTitle} hint={d.procStartHint}>
            <div className="flex flex-wrap gap-2 px-5 py-4">
              {perStore.map((s) => (
                <Button
                  key={s.store}
                  disabled={running || start.isPending}
                  onClick={() => start.mutate([s.store])}
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ background: storeColor(s.store) }}
                  />
                  {storeLabel(s.store)}
                </Button>
              ))}
              <Button
                variant="primary"
                disabled={running || start.isPending}
                onClick={() => start.mutate([])}
              >
                <Play className="h-3.5 w-3.5" strokeWidth={2.25} />
                {d.procAll}
              </Button>
              <Button variant="danger" disabled={!running} onClick={() => stop.mutate()}>
                <Square className="h-3.5 w-3.5" strokeWidth={2.25} />
                {d.procStop}
              </Button>
            </div>
          </Panel>

          <div className="grid grid-cols-3 gap-4">
            <MetricTag
              label={d.procMetricProducts}
              value={num(totalProd)}
              foot={d.procMetricProductsFoot}
              accent="var(--color-brand)"
              className="reveal"
            />
            <MetricTag
              label={d.procMetricPromo}
              value={num(totalPromo)}
              foot={d.procMetricPromoFoot}
              accent="var(--color-promo)"
              className="reveal"
              style={{ ["--reveal-delay" as string]: "60ms" }}
            />
            <MetricTag
              label={d.procMetricErrors}
              value={errors}
              foot={d.procMetricErrorsFoot}
              accent="var(--color-up)"
              className="reveal"
              style={{ ["--reveal-delay" as string]: "120ms" }}
            />
          </div>

          <Panel title={d.procLogTitle} hint={d.procLogHint}>
            <pre className="max-h-72 overflow-auto px-5 py-4 font-mono text-meta leading-relaxed text-ink-2">
              {tick?.log ?? `(${d.loading})`}
            </pre>
          </Panel>

          <Panel title={d.procRunsTitle}>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="border-b border-line-2 text-left text-meta uppercase tracking-wider text-ink-3">
                    <th className="px-5 py-2.5">{d.procColStore}</th>
                    <th className="px-3 py-2.5">{d.procColStatus}</th>
                    <th className="px-3 py-2.5 text-right">{d.procColProducts}</th>
                    <th className="px-5 py-2.5 text-right">{d.procColStart}</th>
                  </tr>
                </thead>
                <tbody>
                  {runs.map((r, i) => (
                    <tr
                      key={i}
                      className="store-spine border-b border-line"
                      style={{ ["--spine" as string]: storeColor(r.store) }}
                    >
                      <td className="px-5 py-2.5 text-body text-ink-2">
                        {storeLabel(r.store)}
                      </td>
                      <td className="px-3 py-2.5">
                        <StatusPill status={r.status} />
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-body text-ink">
                        {num(r.products_seen)}
                      </td>
                      <td className="px-5 py-2.5 text-right text-meta text-ink-3">
                        {timeAgo(r.started_at)}
                      </td>
                    </tr>
                  ))}
                  {runs.length === 0 && (
                    <tr>
                      <td colSpan={4} className="px-5 py-8 text-center text-body text-ink-3">
                        {d.procNoRuns}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>

        {/* Right: store roster */}
        <Panel title={d.procStoresTitle} hint={d.procStoresHint} className="h-fit">
          <ul>
            {perStore.map((s) => (
              <li
                key={s.store}
                className="store-spine flex items-center justify-between border-b border-line px-5 py-3.5 last:border-0"
                style={{ ["--spine" as string]: storeColor(s.store) }}
              >
                <div>
                  <div className="text-field font-600 text-ink">{storeLabel(s.store)}</div>
                  <div className="text-meta text-ink-3">{timeAgo(s.atualizado)}</div>
                </div>
                <div className="text-right">
                  <div className="font-mono text-title font-600 text-ink">
                    {num(s.produtos)}
                  </div>
                  <div className="font-mono text-meta text-promo-ink">
                    {num(s.em_promo ?? 0)} {d.promoWord}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </div>
  );
}

function StatusPill({ status }: { status: string }) {
  const { d } = useI18n();
  const map: Record<string, { cls: string; label: string }> = {
    ok: { cls: "bg-brand/12 text-brand", label: d.statusOk },
    running: { cls: "bg-promo/20 text-promo-ink", label: d.statusRunning },
    error: { cls: "bg-up/12 text-up", label: d.statusError },
    aborted: { cls: "bg-up/12 text-up", label: d.statusAborted },
  };
  const s = map[status] ?? { cls: "bg-inset text-ink-3", label: status };
  return (
    <span className={`rounded-full px-2 py-0.5 text-meta font-600 ${s.cls}`}>{s.label}</span>
  );
}
