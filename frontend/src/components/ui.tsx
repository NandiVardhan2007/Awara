import React from "react";

export function Card({
  children,
  className = "",
  interactive = false,
  onClick,
}: {
  children: React.ReactNode;
  className?: string;
  interactive?: boolean;
  onClick?: React.MouseEventHandler<HTMLDivElement>;
}) {
  return (
    <div
      onClick={onClick}
      className={`bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-subtle)] shadow-card ${
        interactive
          ? "cursor-pointer transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--border-strong)] hover:shadow-card-hover"
          : ""
      } ${className}`}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`px-6 pt-6 pb-4 border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-4 ${className}`}>
      {children}
    </div>
  );
}

export function CardTitle({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <h2 className={`font-display text-lg font-semibold tracking-tight text-[var(--text-primary)] leading-snug ${className}`}>
      {children}
    </h2>
  );
}

export function CardDescription({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <p className={`text-sm text-[var(--text-secondary)] leading-relaxed ${className}`}>
      {children}
    </p>
  );
}

export function CardContent({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <div className={`p-6 ${className}`}>{children}</div>;
}

type ButtonVariant = "primary" | "secondary" | "brass" | "ghost" | "danger";

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary:
    "bg-[var(--bg-ink)] text-white hover:bg-[#2B2926] border border-transparent shadow-sm",
  secondary:
    "bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-subtle)] hover:bg-[var(--bg-subtle)] hover:border-[var(--border-strong)]",
  brass:
    "bg-[var(--accent-brass)] text-white hover:bg-[var(--accent-brass-hover)] border border-transparent shadow-sm",
  ghost:
    "bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] border border-transparent",
  danger:
    "bg-rose-50 text-rose-800 border border-rose-200 hover:bg-rose-100",
};

export function Button({
  children,
  variant = "primary",
  className = "",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
}) {
  return (
    <button
      {...props}
      className={`cursor-pointer inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium transition-all duration-150 active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-brass)] focus-visible:ring-offset-2 ${BUTTON_VARIANTS[variant]} ${className}`}
    >
      {children}
    </button>
  );
}

type BadgeTone = "neutral" | "brass" | "emerald" | "amber" | "sky" | "violet" | "rose";

const BADGE_TONES: Record<BadgeTone, string> = {
  neutral: "bg-[var(--bg-subtle)] text-[var(--text-secondary)] border-[var(--border-subtle)]",
  brass: "bg-[var(--accent-brass-soft)] text-[var(--accent-brass)] border-[#F3DFC1]",
  emerald: "bg-emerald-50 text-emerald-800 border-emerald-200",
  amber: "bg-amber-50 text-amber-800 border-amber-200",
  sky: "bg-sky-50 text-sky-800 border-sky-200",
  violet: "bg-violet-50 text-violet-800 border-violet-200",
  rose: "bg-rose-50 text-rose-800 border-rose-200",
};

export function Badge({
  children,
  tone = "neutral",
  className = "",
}: {
  children: React.ReactNode;
  tone?: BadgeTone;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-2 px-3 py-1 rounded-full border text-xs font-medium leading-none ${BADGE_TONES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export function KpiCard({
  label,
  value,
  subtext,
  icon: Icon,
  accentTone = "neutral",
  onClick,
}: {
  label: string;
  value: string | number;
  subtext: string;
  icon: React.ComponentType<{ className?: string }>;
  accentTone?: "neutral" | "brass" | "emerald";
  onClick?: React.MouseEventHandler<HTMLDivElement>;
}) {
  const valueColor =
    accentTone === "brass"
      ? "text-[var(--accent-brass)]"
      : accentTone === "emerald"
      ? "text-emerald-700"
      : "text-[var(--text-primary)]";

  return (
    <Card interactive={Boolean(onClick)} onClick={onClick} className="p-6 flex flex-col justify-between gap-4">
      <div className="flex items-center justify-between gap-4">
        <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
          {label}
        </span>
        <span className="w-10 h-10 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] flex items-center justify-center shrink-0">
          <Icon className="w-5 h-5 text-[var(--accent-brass)]" />
        </span>
      </div>
      <div className="space-y-1">
        <p className={`font-display text-3xl font-semibold tabular-nums leading-tight ${valueColor}`}>
          {value}
        </p>
        <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{subtext}</p>
      </div>
    </Card>
  );
}

export function FieldLabel({
  htmlFor,
  children,
}: {
  htmlFor?: string;
  children: React.ReactNode;
}) {
  return (
    <label
      htmlFor={htmlFor}
      className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] mb-2"
    >
      {children}
    </label>
  );
}

export const inputBaseClass =
  "w-full min-h-[44px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl px-4 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-brass)] focus-visible:border-[var(--accent-brass)]";

export const textareaBaseClass =
  "w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-4 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-brass)] focus-visible:border-[var(--accent-brass)]";

export function EmptyState({
  icon: Icon,
  title,
  description,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
}) {
  return (
    <div className="py-12 px-6 flex flex-col items-center justify-center text-center gap-4">
      <div className="w-12 h-12 rounded-2xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] flex items-center justify-center">
        <Icon className="w-6 h-6 text-[var(--accent-brass)]" />
      </div>
      <div className="space-y-1 max-w-md">
        <p className="font-display text-base font-semibold text-[var(--text-primary)]">{title}</p>
        <p className="text-sm text-[var(--text-secondary)] leading-relaxed">{description}</p>
      </div>
    </div>
  );
}

export function Switch({
  checked,
  onChange,
  label,
  disabled = false,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`cursor-pointer relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-brass)] focus-visible:ring-offset-2 disabled:opacity-50 ${
        checked
          ? "bg-emerald-600 border-emerald-600"
          : "bg-[var(--border-strong)] border-[var(--border-strong)]"
      }`}
    >
      <span
        className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform duration-200 ${
          checked ? "translate-x-6" : "translate-x-1"
        }`}
      />
    </button>
  );
}
