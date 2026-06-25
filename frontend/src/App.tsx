import { NavLink, Outlet } from "react-router-dom";
import { useStats } from "./api/hooks";

const NAV = [
  { to: "/processos", label: "Processos", glyph: "◉" },
  { to: "/catalogo", label: "Catálogo", glyph: "▦" },
  { to: "/comparador", label: "Comparador", glyph: "⇄" },
  { to: "/historico", label: "Histórico", glyph: "↗" },
  { to: "/assistente", label: "Assistente", glyph: "✦" },
  { to: "/ajustes", label: "Ajustes", glyph: "⚙" },
];

export default function App() {
  const { data: stats } = useStats();
  const total = stats?.perStore.reduce((n, s) => n + s.produtos, 0) ?? null;

  return (
    <div className="flex min-h-screen">
      {/* Sidebar — same paper hue as canvas, separated only by a soft border */}
      <aside className="sticky top-0 flex h-screen w-60 shrink-0 flex-col border-r border-line bg-paper px-3 py-5">
        <div className="px-3 pb-6">
          <div className="font-display text-brand font-700 tracking-tight text-ink">
            loja<span className="text-brand">·</span>scrapper
          </div>
          <div className="mt-0.5 text-meta text-ink-3">preços de supermercado</div>
        </div>

        <nav className="flex flex-col gap-0.5">
          {NAV.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-[var(--radius-tag)] px-3 py-2 text-field font-500 transition-colors ${
                  isActive
                    ? "bg-panel-2 text-ink shadow-[inset_0_0_0_1px_var(--color-line)]"
                    : "text-ink-2 hover:bg-panel hover:text-ink"
                }`
              }
            >
              <span className="w-4 text-center text-ink-3">{n.glyph}</span>
              {n.label}
            </NavLink>
          ))}
        </nav>

        <div className="mt-auto px-3 pt-6 text-meta text-ink-4">
          {total != null ? `${total.toLocaleString("pt-PT")} produtos` : "—"}
          {stats ? ` · ${stats.dbSizeMB} MB` : ""}
        </div>
      </aside>

      {/* Content */}
      <main className="min-w-0 flex-1 px-8 py-7">
        <div className="mx-auto max-w-6xl">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
