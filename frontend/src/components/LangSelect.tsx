import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { LANGS, useI18n, type Lang } from "../lib/i18n";

const NAMES: Record<Lang, string> = { pt: "Português", es: "Español", en: "English" };

/* Tiny inline SVG flags — emoji flags don't render on every platform.
   Real-world flag colours are literal hex on purpose (like brand logos),
   not design tokens. */
function Flag({ lang, className = "" }: { lang: Lang; className?: string }) {
  const common = {
    viewBox: "0 0 20 14",
    className: `h-[13px] w-[18px] shrink-0 rounded-[2px] shadow-[inset_0_0_0_1px_rgba(33,28,20,0.15)] ${className}`,
    "aria-hidden": true as const,
  };
  if (lang === "pt")
    return (
      <svg {...common}>
        <rect width="8" height="14" fill="#046a38" />
        <rect x="8" width="12" height="14" fill="#da291c" />
        <circle cx="8" cy="7" r="2.6" fill="#ffe900" />
        <circle cx="8" cy="7" r="1.5" fill="#da291c" />
      </svg>
    );
  if (lang === "es")
    return (
      <svg {...common}>
        <rect width="20" height="14" fill="#aa151b" />
        <rect y="3.5" width="20" height="7" fill="#f1bf00" />
      </svg>
    );
  return (
    <svg {...common}>
      <rect width="20" height="14" fill="#012169" />
      <path d="M0 0 L20 14 M20 0 L0 14" stroke="#fff" strokeWidth="2.8" />
      <path d="M0 0 L20 14 M20 0 L0 14" stroke="#c8102e" strokeWidth="1.1" />
      <path d="M10 0 V14 M0 7 H20" stroke="#fff" strokeWidth="4.6" />
      <path d="M10 0 V14 M0 7 H20" stroke="#c8102e" strokeWidth="2.6" />
    </svg>
  );
}

/** Language picker: flag + name button opening an upward dropdown (it lives at
 *  the bottom of the sidebar). Collapsed sidebar shows the flag only. */
export function LangSelect({ collapsed = false }: { collapsed?: boolean }) {
  const { lang, setLang } = useI18n();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        title={NAMES[lang]}
        className={`flex w-full items-center gap-2 rounded-[var(--radius-tag)] py-1.5 text-body font-500 text-ink-2 transition-colors duration-200 ease-out-expo hover:bg-panel hover:text-ink ${
          collapsed ? "justify-center px-0" : "px-2"
        }`}
      >
        <Flag lang={lang} />
        {!collapsed && (
          <>
            <span className="min-w-0 truncate">{NAMES[lang]}</span>
            <ChevronDown
              className={`ml-auto h-3.5 w-3.5 shrink-0 text-ink-4 transition-transform duration-200 ease-out-expo ${
                open ? "rotate-180" : ""
              }`}
              strokeWidth={2.25}
            />
          </>
        )}
      </button>

      {open && (
        <div
          role="menu"
          className="reveal absolute bottom-full left-0 z-10 mb-1.5 min-w-[10rem] overflow-hidden rounded-[var(--radius-tag)] border border-line-2 bg-panel-2 py-1"
        >
          {LANGS.map((l) => (
            <button
              key={l}
              type="button"
              role="menuitemradio"
              aria-checked={l === lang}
              onClick={() => {
                setLang(l);
                setOpen(false);
              }}
              className={`flex w-full items-center gap-2.5 px-3 py-2 text-left text-body transition-colors duration-150 ease-out-expo hover:bg-inset ${
                l === lang ? "font-600 text-ink" : "text-ink-2"
              }`}
            >
              <Flag lang={l} />
              <span className="flex-1">{NAMES[l]}</span>
              {l === lang && (
                <Check className="h-3.5 w-3.5 shrink-0 text-brand" strokeWidth={2.5} />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
