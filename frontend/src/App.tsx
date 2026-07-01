import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import {
  ArrowLeftRight,
  Bell,
  Check,
  LayoutGrid,
  LineChart,
  PanelLeftClose,
  PanelLeftOpen,
  Radio,
  Settings,
  Sparkles,
  TriangleAlert,
} from "lucide-react";
import { LogoLockup, LogoMark } from "./components/Logo";
import { useHealth, useStats } from "./api/hooks";
import { LANGS, useI18n, type Dict } from "./lib/i18n";
import { num } from "./lib/format";

const SIDEBAR_KEY = "sidebar.collapsed";

const NAV: { to: string; label: keyof Dict; Icon: typeof Radio }[] = [
  { to: "/processos", label: "navProcessos", Icon: Radio },
  { to: "/catalogo", label: "navCatalogo", Icon: LayoutGrid },
  { to: "/comparador", label: "navComparador", Icon: ArrowLeftRight },
  { to: "/historico", label: "navHistorico", Icon: LineChart },
  { to: "/alertas", label: "navAlertas", Icon: Bell },
  { to: "/assistente", label: "navAssistente", Icon: Sparkles },
  { to: "/ajustes", label: "navAjustes", Icon: Settings },
];

export default function App() {
  const { pathname } = useLocation();
  const { lang, setLang, d } = useI18n();
  const { data: stats } = useStats();
  const { data: health } = useHealth();
  const total = stats?.perStore.reduce((n, s) => n + s.produtos, 0) ?? null;
  const issues = health?.stores.filter((s) => s.status !== "ok").length ?? 0;

  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(SIDEBAR_KEY) === "1";
    } catch {
      return false;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(SIDEBAR_KEY, collapsed ? "1" : "0");
    } catch {
      // storage unavailable — non-fatal
    }
  }, [collapsed]);

  return (
    <div className="flex min-h-screen">
      {/* Sidebar — same paper hue as canvas, separated only by a soft border */}
      <aside
        className={`sticky top-0 flex h-screen shrink-0 flex-col border-r border-line bg-paper py-5 transition-[width] duration-200 ${
          collapsed ? "w-16 px-2" : "w-60 px-3"
        }`}
      >
        <div
          className={`flex pb-6 ${
            collapsed ? "flex-col items-center gap-2 px-0" : "items-center justify-between px-3"
          }`}
        >
          {collapsed ? (
            <LogoMark className="h-8 w-8" />
          ) : (
            <LogoLockup className="h-12 w-auto" />
          )}
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            title={collapsed ? d.expandMenu : d.collapseMenu}
            aria-label={collapsed ? d.expandMenu : d.collapseMenu}
            aria-expanded={!collapsed}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[var(--radius-tag)] text-ink-3 transition-colors hover:bg-panel hover:text-ink"
          >
            {collapsed ? (
              <PanelLeftOpen className="h-[18px] w-[18px]" strokeWidth={1.75} />
            ) : (
              <PanelLeftClose className="h-[18px] w-[18px]" strokeWidth={1.75} />
            )}
          </button>
        </div>

        <nav className="flex flex-col gap-0.5">
          {NAV.map((n, i) => (
            <NavLink
              key={n.to}
              to={n.to}
              title={collapsed ? (d[n.label] as string) : undefined}
              style={{ ["--reveal-delay" as string]: `${i * 40}ms` }}
              className={({ isActive }) =>
                `reveal flex items-center gap-3 rounded-[var(--radius-tag)] py-2 text-field font-500 transition-colors duration-200 ease-out-expo ${
                  collapsed ? "justify-center px-0" : "px-3"
                } ${
                  isActive
                    ? "bg-panel-2 text-ink shadow-[inset_0_0_0_1px_var(--color-line)]"
                    : "text-ink-2 hover:bg-panel hover:text-ink"
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <n.Icon
                    className={`h-[18px] w-[18px] shrink-0 transition-colors duration-200 ${
                      isActive ? "text-brand" : "text-ink-3"
                    }`}
                    strokeWidth={1.75}
                  />
                  {!collapsed && (d[n.label] as string)}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <div
          className={`mt-auto flex flex-col gap-1.5 pt-6 ${collapsed ? "items-center px-0" : "px-3"}`}
        >
          {health &&
            (issues > 0 ? (
              <NavLink
                to="/processos"
                title={collapsed ? d.storesStale(issues) : undefined}
                className="flex items-center gap-1.5 text-meta font-600 text-up hover:underline"
              >
                <TriangleAlert className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
                {!collapsed && d.storesStale(issues)}
              </NavLink>
            ) : (
              <div
                className="flex items-center gap-1.5 text-meta text-ink-4"
                title={collapsed ? d.dataFresh : undefined}
              >
                <Check className="h-3.5 w-3.5 shrink-0 text-brand" strokeWidth={2.25} />
                {!collapsed && d.dataFresh}
              </div>
            ))}
          {!collapsed && (
            <div className="text-meta text-ink-4">
              {total != null ? `${num(total)} ${d.productsWord}` : "—"}
              {stats ? ` · ${stats.dbSizeMB} MB` : ""}
            </div>
          )}

          {/* Language switcher — quiet mono toggles, like a receipt footer */}
          <div
            className={`flex items-center gap-1 pt-2 font-mono text-label uppercase ${
              collapsed ? "flex-col" : ""
            }`}
          >
            {LANGS.map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => setLang(l)}
                className={`rounded px-1.5 py-0.5 transition-colors duration-200 ease-out-expo ${
                  lang === l
                    ? "bg-inset font-600 text-ink"
                    : "text-ink-4 hover:text-ink-2"
                }`}
              >
                {l}
              </button>
            ))}
          </div>
        </div>
      </aside>

      {/* Content — remounts per route so each page rises onto the paper */}
      <main className="min-w-0 flex-1 px-8 py-7">
        <div key={pathname} className="page-enter mx-auto max-w-6xl">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
