import { useEffect, useState } from "react";
import { ChevronDown, ChevronUp, Download } from "lucide-react";
import {
  useAssistantSettings,
  useConfig,
  useDeleteAssistantKey,
  useMaintenance,
  usePutAssistantSettings,
  usePutCategories,
  usePutSchedule,
  useStats,
  useTestAssistant,
} from "../api/hooks";
import { Button, ButtonLink, Input, PageHeader, Panel } from "../components/ui";
import { num } from "../lib/format";
import { useI18n } from "../lib/i18n";
import { storeColor, storeLabel } from "../lib/stores";

export default function Ajustes() {
  const { d } = useI18n();
  const { data: config } = useConfig();
  const { data: stats } = useStats();
  const putCats = usePutCategories();
  const putSched = usePutSchedule();
  const [open, setOpen] = useState<string | null>(null);

  return (
    <div>
      <PageHeader title={d.ajTitle} hint={d.ajHint} />

      {/* Categories */}
      <Panel title={d.ajCatsTitle} hint={d.ajCatsHint} className="mb-5">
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
                  className="flex w-full items-center justify-between px-5 py-3.5 text-left transition-colors duration-200 ease-out-expo hover:bg-inset/50"
                >
                  <span className="text-field font-600 text-ink">{storeLabel(store)}</span>
                  <span className="inline-flex items-center gap-2 text-body text-ink-3">
                    {cat.available.length === 0
                      ? d.ajNoCats
                      : d.ajActive(nActive, cat.available.length)}
                    {open === store ? (
                      <ChevronUp className="h-3.5 w-3.5 text-ink-4" strokeWidth={2.25} />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5 text-ink-4" strokeWidth={2.25} />
                    )}
                  </span>
                </button>
                {open === store && cat.available.length > 0 && (
                  <div className="flex flex-wrap gap-2 px-5 pb-4">
                    {cat.available.map((c) => {
                      const on = !disabled.has(c);
                      return (
                        <label
                          key={c}
                          className={`inline-flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1 text-meta transition-colors duration-200 ease-out-expo hover:border-line-3 ${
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

      <AssistantCard />

      {/* Stats */}
      <Panel title={d.ajStateTitle} className="mt-5">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-line-2 text-left text-meta uppercase tracking-wider text-ink-3">
              <th className="px-5 py-2.5">{d.tblStore}</th>
              <th className="px-3 py-2.5 text-right">{d.procColProducts}</th>
              <th className="px-3 py-2.5 text-right">{d.ajColPromo}</th>
              <th className="px-5 py-2.5 text-right">{d.ajColUpdated}</th>
            </tr>
          </thead>
          <tbody>
            {(stats?.perStore ?? []).map((s) => (
              <tr
                key={s.store}
                className="store-spine border-b border-line last:border-0"
                style={{ ["--spine" as string]: storeColor(s.store) }}
              >
                <td className="px-5 py-2.5 text-body text-ink-2">{storeLabel(s.store)}</td>
                <td className="px-3 py-2.5 text-right font-mono text-body text-ink">
                  {num(s.produtos)}
                </td>
                <td className="px-3 py-2.5 text-right font-mono text-body text-promo-ink">
                  {num(s.em_promo ?? 0)}
                </td>
                <td className="px-5 py-2.5 text-right font-mono text-meta text-ink-3">
                  {s.atualizado?.replace("T", " ").replace("Z", "") ?? "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="px-5 py-3 font-mono text-meta text-ink-4">
          {stats?.dbPath} · {stats?.dbSizeMB} MB
        </p>
      </Panel>
    </div>
  );
}

function AssistantCard() {
  const { d } = useI18n();
  const { data } = useAssistantSettings();
  const save = usePutAssistantSettings();
  const del = useDeleteAssistantKey();
  const test = useTestAssistant();

  const [label, setLabel] = useState("");
  const [baseUrl, setBaseUrl] = useState("");
  const [model, setModel] = useState("");
  const [key, setKey] = useState("");

  useEffect(() => {
    if (data) {
      setLabel(data.provider_label);
      setBaseUrl(data.base_url);
      setModel(data.model);
    }
  }, [data]);

  const onSave = () => {
    const trimmed = key.trim();
    save.mutate(
      {
        provider_label: label,
        base_url: baseUrl,
        model,
        ...(trimmed ? { api_key: trimmed } : {}),
      },
      { onSuccess: () => setKey("") },
    );
  };

  return (
    <Panel title={d.ajAiTitle} hint={d.ajAiHint} className="mt-5">
      <div className="flex flex-col gap-4 px-5 py-4">
        <div className="grid gap-4 md:grid-cols-3">
          <label className="block">
            <span className="mb-1 block text-meta text-ink-3">{d.ajProvider}</span>
            <Input
              placeholder="OpenAI, Ollama…"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
            />
          </label>
          <label className="block md:col-span-2">
            <span className="mb-1 block text-meta text-ink-3">Base URL</span>
            <Input
              placeholder="https://api.openai.com/v1"
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
              className="font-mono"
            />
          </label>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          <label className="block">
            <span className="mb-1 block text-meta text-ink-3">{d.ajModel}</span>
            <Input
              placeholder="gpt-4o-mini"
              value={model}
              onChange={(e) => setModel(e.target.value)}
              className="font-mono"
            />
          </label>
          <label className="block md:col-span-2">
            <span className="mb-1 block text-meta text-ink-3">
              {d.ajApiKey}
              {data?.has_key && (
                <span className="ml-1 font-mono text-ink-4">
                  · {d.ajKeySaved} {data.key_masked}
                </span>
              )}
            </span>
            <Input
              type="password"
              autoComplete="off"
              placeholder={data?.has_key ? d.ajKeyPlaceholderHas : d.ajKeyPlaceholderNone}
              value={key}
              onChange={(e) => setKey(e.target.value)}
              className="font-mono"
            />
          </label>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="primary" disabled={save.isPending} onClick={onSave}>
            {d.ajSave}
          </Button>
          <Button disabled={test.isPending || !data?.configured} onClick={() => test.mutate()}>
            {test.isPending ? d.ajTesting : d.ajTest}
          </Button>
          {data?.has_key && (
            <Button variant="danger" disabled={del.isPending} onClick={() => del.mutate()}>
              {d.ajRemoveKey}
            </Button>
          )}
          <span className="ml-auto text-meta">
            {data?.configured ? (
              <span className="text-brand">{d.ajConfigured}</span>
            ) : (
              <span className="text-ink-4">{d.ajUnconfigured}</span>
            )}
          </span>
        </div>
        {save.isSuccess && !save.isPending && (
          <p className="text-meta text-brand">{d.ajSaved}</p>
        )}
        {save.error && <p className="text-meta text-up">{save.error.message}</p>}
        {test.data && (
          <p className={`text-meta ${test.data.ok ? "text-brand" : "text-up"}`}>
            {test.data.ok ? d.ajTestOk : d.ajTestFail(test.data.error ?? "")}
          </p>
        )}
      </div>
    </Panel>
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
  const { d } = useI18n();
  const [hour, setHour] = useState(4);
  const [minute, setMinute] = useState(30);
  useEffect(() => {
    if (initial) {
      setHour(initial.hour);
      setMinute(initial.minute);
    }
  }, [initial]);

  return (
    <Panel title={d.ajSchedTitle} hint={d.ajSchedHint}>
      <div className="flex items-end gap-3 px-5 py-4">
        <label className="flex-1">
          <span className="mb-1 block text-meta text-ink-3">{d.ajHour}</span>
          <Input
            type="number"
            min={0}
            max={23}
            value={hour}
            onChange={(e) => setHour(Number(e.target.value))}
          />
        </label>
        <label className="flex-1">
          <span className="mb-1 block text-meta text-ink-3">{d.ajMinute}</span>
          <Input
            type="number"
            min={0}
            max={59}
            value={minute}
            onChange={(e) => setMinute(Number(e.target.value))}
          />
        </label>
        <Button variant="primary" disabled={pending} onClick={() => onApply(hour, minute)}>
          {d.ajApply}
        </Button>
      </div>
      {applied && <p className="px-5 pb-3 text-body text-brand">{d.ajSchedApplied(applied)}</p>}
      {error && <p className="px-5 pb-3 text-body text-up">{error}</p>}
    </Panel>
  );
}

function MaintenanceCard() {
  const { d } = useI18n();
  const clear = useMaintenance("clear-history");
  const purge = useMaintenance("purge-inactive");
  const vacuum = useMaintenance("vacuum");
  const [days, setDays] = useState(60);

  return (
    <Panel title={d.ajMaintTitle}>
      <div className="flex flex-col gap-3 px-5 py-4">
        <div className="flex items-center justify-between gap-3">
          <span className="text-body text-ink-2">{d.ajClearRuns}</span>
          <Button onClick={() => clear.mutate(undefined)} disabled={clear.isPending}>
            {d.ajClear}
          </Button>
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="flex items-center gap-2 text-body text-ink-2">
            {d.ajPurgePre}
            <input
              type="number"
              min={7}
              max={365}
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
              className="w-16 rounded border border-line-2 bg-inset px-2 py-1 text-center font-mono text-body"
            />
            {d.ajPurgePost}
          </span>
          <Button onClick={() => purge.mutate({ days })} disabled={purge.isPending}>
            {d.ajPurge}
          </Button>
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="text-body text-ink-2">{d.ajVacuum}</span>
          <Button onClick={() => vacuum.mutate(undefined)} disabled={vacuum.isPending}>
            VACUUM
          </Button>
        </div>
        <div className="flex items-center justify-between gap-3 border-t border-line pt-3">
          <span className="text-body text-ink-2">{d.ajExport}</span>
          <ButtonLink href="/api/export/products.csv">
            <Download className="h-3.5 w-3.5" strokeWidth={2.25} />
            CSV
          </ButtonLink>
        </div>
        {Boolean(clear.data || purge.data || vacuum.data) && (
          <p className="text-meta text-brand">
            {clear.data ? d.ajRunsRemoved((clear.data as { deleted: number }).deleted) : ""}
            {purge.data ? d.ajPurged((purge.data as { removed: number }).removed) : ""}
            {vacuum.data ? d.ajVacuumed : ""}
          </p>
        )}
        {(clear.error || purge.error || vacuum.error) && (
          <p className="text-meta text-up">
            {(clear.error || purge.error || vacuum.error)?.message}
          </p>
        )}
      </div>
    </Panel>
  );
}
