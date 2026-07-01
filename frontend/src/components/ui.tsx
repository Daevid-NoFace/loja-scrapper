import type { ReactNode } from "react";

/** A surface one elevation step above the canvas. */
export function Panel({
  children,
  className = "",
  title,
  hint,
  style,
}: {
  children: ReactNode;
  className?: string;
  title?: string;
  hint?: string;
  style?: React.CSSProperties;
}) {
  return (
    <section
      style={style}
      className={`rounded-[var(--radius-card)] border border-line bg-panel ${className}`}
    >
      {(title || hint) && (
        <header className="border-b border-line px-5 py-3.5">
          {title && (
            <h2 className="font-display text-title font-600 tracking-tight text-ink">
              {title}
            </h2>
          )}
          {hint && <p className="mt-0.5 text-body text-ink-3">{hint}</p>}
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

const BTN_BASE =
  "inline-flex items-center justify-center gap-1.5 rounded-[var(--radius-tag)] border px-3.5 py-2 text-body font-600 transition-all duration-200 ease-out-expo active:scale-[0.98]";

/** An anchor dressed as a Button — downloads, external links. */
export function ButtonLink({
  href,
  children,
  className = "",
  target,
}: {
  href: string;
  children: ReactNode;
  className?: string;
  target?: string;
}) {
  return (
    <a
      href={href}
      target={target}
      rel={target === "_blank" ? "noreferrer" : undefined}
      className={`${BTN_BASE} ${BTN.default} ${className}`}
    >
      {children}
    </a>
  );
}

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
      className={`${BTN_BASE} disabled:cursor-not-allowed disabled:opacity-40 disabled:active:scale-100 ${BTN[variant]} ${className}`}
    >
      {children}
    </button>
  );
}

export function Input(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={`w-full rounded-[var(--radius-tag)] border border-line-2 bg-inset px-3.5 py-2.5 text-field text-ink placeholder:text-ink-4 outline-none transition-colors duration-200 ease-out-expo focus:border-brand focus:bg-panel-2 ${props.className ?? ""}`}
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
  style,
}: {
  children: ReactNode;
  active?: boolean;
  onClick?: () => void;
  disabled?: boolean;
  dotColor?: string;
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      style={style}
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-body font-500 transition-all duration-200 ease-out-expo active:scale-95 disabled:opacity-40 disabled:active:scale-100 ${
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

/** Product thumbnail, hotlinked from the store CDN. Size comes from className
 *  (e.g. "h-10 w-10"). Falls back to a neutral tile when missing or broken. */
export function Thumb({
  src,
  alt,
  className = "",
}: {
  src: string | null;
  alt: string;
  className?: string;
}) {
  if (!src)
    return <div className={`shrink-0 rounded-[var(--radius-tag)] bg-inset ${className}`} />;
  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      onError={(e) => {
        e.currentTarget.style.visibility = "hidden";
      }}
      className={`shrink-0 rounded-[var(--radius-tag)] bg-inset object-contain ${className}`}
    />
  );
}

export function PageHeader({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="mb-7">
      <h1 className="reveal font-display text-h1 font-700 tracking-[-0.025em] text-ink">
        {title}
      </h1>
      {hint && (
        <p
          className="reveal mt-1.5 text-field text-ink-3"
          style={{ ["--reveal-delay" as string]: "70ms" }}
        >
          {hint}
        </p>
      )}
    </div>
  );
}
