import type { ReactNode } from "react";

/** A surface one elevation step above the canvas. */
export function Panel({
  children,
  className = "",
  title,
  hint,
}: {
  children: ReactNode;
  className?: string;
  title?: string;
  hint?: string;
}) {
  return (
    <section
      className={`rounded-[var(--radius-card)] border border-line bg-panel ${className}`}
    >
      {(title || hint) && (
        <header className="border-b border-line px-5 py-3.5">
          {title && (
            <h2 className="font-display text-[15px] font-600 tracking-tight text-ink">
              {title}
            </h2>
          )}
          {hint && <p className="mt-0.5 text-[13px] text-ink-3">{hint}</p>}
        </header>
      )}
      {children}
    </section>
  );
}

type BtnVariant = "primary" | "default" | "ghost" | "danger";

const BTN: Record<BtnVariant, string> = {
  primary: "bg-brand text-panel-2 hover:brightness-110 border-transparent",
  default: "bg-panel-2 text-ink border-line-2 hover:border-line-3 hover:bg-inset",
  ghost: "bg-transparent text-ink-2 border-transparent hover:bg-inset",
  danger: "bg-transparent text-up border-line-2 hover:bg-up hover:text-panel-2 hover:border-transparent",
};

export function Button({
  children,
  onClick,
  variant = "default",
  disabled,
  className = "",
  type = "button",
}: {
  children: ReactNode;
  onClick?: () => void;
  variant?: BtnVariant;
  disabled?: boolean;
  className?: string;
  type?: "button" | "submit";
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex items-center justify-center gap-1.5 rounded-[var(--radius-tag)] border px-3.5 py-2 text-[13px] font-600 transition-all duration-150 disabled:cursor-not-allowed disabled:opacity-40 ${BTN[variant]} ${className}`}
    >
      {children}
    </button>
  );
}

export function Input(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={`w-full rounded-[var(--radius-tag)] border border-line-2 bg-inset px-3.5 py-2.5 text-[14px] text-ink placeholder:text-ink-4 outline-none transition-colors focus:border-brand ${props.className ?? ""}`}
    />
  );
}

/** A rounded selection chip — store filter, product picker, etc. The optional
 *  dot is a store-colour cue; active = selected (inked) state. */
export function Chip({
  children,
  active = false,
  onClick,
  disabled,
  dotColor,
  className = "",
}: {
  children: ReactNode;
  active?: boolean;
  onClick?: () => void;
  disabled?: boolean;
  dotColor?: string;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[13px] font-500 transition-colors disabled:opacity-40 ${
        active
          ? "border-transparent bg-ink text-panel-2"
          : "border-line-2 text-ink-2 hover:bg-inset"
      } ${className}`}
    >
      {dotColor && (
        <span className="h-2 w-2 rounded-full" style={{ background: dotColor }} />
      )}
      {children}
    </button>
  );
}

export function PageHeader({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="mb-6">
      <h1 className="font-display text-2xl font-700 tracking-tight text-ink">{title}</h1>
      {hint && <p className="mt-1 text-[14px] text-ink-3">{hint}</p>}
    </div>
  );
}
