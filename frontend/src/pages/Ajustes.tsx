import { useEffect, useState } from "react";
import {
  useConfig,
  useMaintenance,
  usePutCategories,
  usePutSchedule,
  useStats,
} from "../api/hooks";
import { Button, Input, PageHeader, Panel } from "../components/ui";
import { storeColor, storeLabel } from "../lib/stores";

export default function Ajustes() {
  const { data: config } = useConfig();
  const { data: stats } = useStats();
  const putCats = usePutCategories();
  const putSched = usePutSchedule();
  const [open, setOpen] = useState<string | null>(null);

  return (
    <div>
      <PageHeader
        title="Ajustes e Manutenção"
        hint="Categorias por loja, horário do scrape diário e limpeza da base de dados."
      />

      {/* Categories */}
      <Panel title="Categorias por loja" hint="Desmarcar = fora do próximo scrape." className="mb-5">
        <ul>
          {(config?.stores ?? []).map((store) => {
            const cat = config!.categories[store];
            const disabled = new Set(cat.disabled);
            const nActive = cat.available.length - disabled.size;
            return (
              <li
                key={store}
                className="store-spine border-b border-line last:border-0"
                style={{ ["--spine" as string]: storeColor(store) }}
              >
                <button
                  onClick={() => setOpen(open === store ? null : store)}
                  className="flex w-full items-center justify-between px-5 py-3.5 text-left hover:bg-inset/50"
                >
                  <span className="text-[14px] font-600 text-ink">{storeLabel(store)}</span>
                  <span className="text-[13px] text-ink-3">
                    {cat.available.length === 0
                      ? "sem categorias ainda"
                      : `${nActive}/${cat.available.length} ativas`}
                    <span className="ml-2 text-ink-4">{open === store ? "▲" : "▼"}</span>
                  </span>
                </button>
                {open === store && cat.available.length > 0 && (
                  <div className="flex flex-wrap gap-2 px-5 pb-4">
                    {cat.available.map((c) => {
                      const on = !disabled.has(c);
                      return (
                        <label
                          key={c}
                          className={`inline-flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1 text-[12px] ${
                            on ? "border-line-2 text-ink-2" : "border-line text-ink-4 line-through"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={on}
                            className="accent-[var(--color-brand)]"
                            onChange={() => {
                              const next = on
                                ? [...cat.disabled, c]
                                : cat.disabled.filter((x) => x !== c);
                              putCats.mutate({ store, disabled: next });
                            }}
                          />
                          {c}
                        </label>
                      );
                    })}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </Panel>

      <div className="grid gap-5 md:grid-cols-2">
        <ScheduleCard
          initial={config?.schedule}
          onApply={(h, m) => putSched.mutate({ hour: h, minute: m })}
          applied={putSched.data?.applied}
          pending={putSched.isPending}
          error={putSched.error?.message}
        />
        <MaintenanceCard />
      </div>

      {/* Stats */}
      <Panel title="Estado geral" className="mt-5">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-line-2 text-left text-[12px] uppercase tracking-wider text-ink-3">
              <th className="px-5 py-2.5">Loja</th>
              <th className="px-3 py-2.5 text-right">Produtos</th>
              <th className="px-3 py-2.5 text-right">Em promo</th>
              <th className="px-5 py-2.5 text-right">Atualizado</th>
            </tr>
          </thead>
          <tbody>
            {(stats?.perStore ?? []).map((s) => (
              <tr
                key={s.store}
                className="store-spine border-b border-line last:border-0"
                style={{ ["--spine" as string]: storeColor(s.store) }}
              >
                <td className="px-5 py-2.5 text-[13px] text-ink-2">{storeLabel(s.store)}</td>
                <td className="px-3 py-2.5 text-right font-mono text-[13px] text-ink">
                  {s.produtos.toLocaleString("pt-PT")}
                </td>
                <td className="px-3 py-2.5 text-right font-mono text-[13px] text-promo-ink">
                  {(s.em_promo ?? 0).toLocaleString("pt-PT")}
                </td>
                <td className="px-5 py-2.5 text-right text-[12px] text-ink-3">
                  {s.atualizado?.replace("T", " ").replace("Z", "") ?? "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="px-5 py-3 font-mono text-[12px] text-ink-4">
          {stats?.dbPath} · {stats?.dbSizeMB} MB
        </p>
      </Panel>
    </div>
  );
}

function ScheduleCard({
  initial,
  onApply,
  applied,
  pending,
  error,
}: {
  initial?: { hour: number; minute: number };
  onApply: (h: number, m: number) => void;
  applied?: string;
  pending: boolean;
  error?: string;
}) {
  const [hour, setHour] = useState(4);
  const [minute, setMinute] = useState(30);
  useEffect(() => {
    if (initial) {
      setHour(initial.hour);
      setMinute(initial.minute);
    }
  }, [initial]);

  return (
    <Panel title="Horário do scrape diário" hint="Reagenda o serviço launchd.">
      <div className="flex items-end gap-3 px-5 py-4">
        <label className="flex-1">
          <span className="mb-1 block text-[12px] text-ink-3">Hora</span>
          <Input
            type="number"
            min={0}
            max={23}
            value={hour}
            onChange={(e) => setHour(Number(e.target.value))}
          />
        </label>
        <label className="flex-1">
          <span className="mb-1 block text-[12px] text-ink-3">Minuto</span>
          <Input
            type="number"
            min={0}
            max={59}
            value={minute}
            onChange={(e) => setMinute(Number(e.target.value))}
          />
        </label>
        <Button variant="primary" disabled={pending} onClick={() => onApply(hour, minute)}>
          Aplicar
        </Button>
      </div>
      {applied && <p className="px-5 pb-3 text-[13px] text-brand">Scrape agora às {applied}</p>}
      {error && <p className="px-5 pb-3 text-[13px] text-up">{error}</p>}
    </Panel>
  );
}

function MaintenanceCard() {
  const clear = useMaintenance("clear-history");
  const purge = useMaintenance("purge-inactive");
  const vacuum = useMaintenance("vacuum");
  const [days, setDays] = useState(60);

  return (
    <Panel title="Manutenção da base de dados">
      <div className="flex flex-col gap-3 px-5 py-4">
        <div className="flex items-center justify-between gap-3">
          <span className="text-[13px] text-ink-2">Limpar execuções com erro</span>
          <Button onClick={() => clear.mutate(undefined)} disabled={clear.isPending}>
            Limpar
          </Button>
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="flex items-center gap-2 text-[13px] text-ink-2">
            Purgar inativos &gt;
            <input
              type="number"
              min={7}
              max={365}
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
              className="w-16 rounded border border-line-2 bg-inset px-2 py-1 text-center font-mono text-[13px]"
            />
            dias
          </span>
          <Button onClick={() => purge.mutate({ days })} disabled={purge.isPending}>
            Purgar
          </Button>
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="text-[13px] text-ink-2">Compactar base (VACUUM)</span>
          <Button onClick={() => vacuum.mutate(undefined)} disabled={vacuum.isPending}>
            VACUUM
          </Button>
        </div>
        <div className="flex items-center justify-between gap-3 border-t border-line pt-3">
          <span className="text-[13px] text-ink-2">Exportar produtos ativos</span>
          <a
            href="/api/export/products.csv"
            className="inline-flex items-center justify-center gap-1.5 rounded-[var(--radius-tag)] border border-line-2 px-3.5 py-2 text-[13px] font-600 text-ink hover:bg-inset"
          >
            CSV ↓
          </a>
        </div>
        {Boolean(clear.data || purge.data || vacuum.data) && (
          <p className="text-[12px] text-brand">
            {clear.data ? `${(clear.data as { deleted: number }).deleted} execuções removidas. ` : ""}
            {purge.data ? `${(purge.data as { removed: number }).removed} produtos purgados. ` : ""}
            {vacuum.data ? "Base compactada." : ""}
          </p>
        )}
        {(clear.error || purge.error || vacuum.error) && (
          <p className="text-[12px] text-up">
            {(clear.error || purge.error || vacuum.error)?.message}
          </p>
        )}
      </div>
    </Panel>
  );
}
