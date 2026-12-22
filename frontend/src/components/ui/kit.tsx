"use client";

import Link from "next/link";
import { useId, type ReactNode } from "react";
import { Icon, type IconName } from "@/components/ui/icons";

/* ── Buttons ──────────────────────────────────────────────────────────────── */

type Tone = "primary" | "gold" | "ghost" | "dark" | "soft";

const toneClass: Record<Tone, string> = {
  primary: "bg-leaf text-white hover:bg-leaf-deep shadow-[0_8px_20px_-10px_rgba(31,107,69,0.8)]",
  gold: "bg-gold text-ink hover:brightness-105 shadow-[0_8px_20px_-10px_rgba(196,163,90,0.9)]",
  dark: "bg-ink text-paper hover:bg-ink-soft",
  ghost: "border border-[color:var(--line)] bg-white text-ink hover:bg-paper",
  soft: "bg-leaf/10 text-leaf-deep hover:bg-leaf/15",
};

const sizeClass = {
  md: "min-h-11 px-4 text-sm",
  lg: "min-h-14 px-6 text-base",
};

function buttonClass(tone: Tone, size: keyof typeof sizeClass, block?: boolean) {
  return `inline-flex items-center justify-center gap-2 rounded-2xl font-semibold transition active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 ${toneClass[tone]} ${sizeClass[size]} ${block ? "w-full" : ""}`;
}

type ButtonBase = {
  tone?: Tone;
  size?: keyof typeof sizeClass;
  block?: boolean;
  icon?: IconName;
  iconRight?: IconName;
  children: ReactNode;
  className?: string;
};

export function LinkButton({ href, tone = "primary", size = "md", block, icon, iconRight, children, className = "" }: ButtonBase & { href: string }) {
  return (
    <Link href={href} className={`${buttonClass(tone, size, block)} ${className}`}>
      {icon && <Icon name={icon} size={size === "lg" ? 22 : 18} />}
      {children}
      {iconRight && <Icon name={iconRight} size={size === "lg" ? 22 : 18} />}
    </Link>
  );
}

export function Button({
  tone = "primary",
  size = "md",
  block,
  icon,
  iconRight,
  children,
  className = "",
  ...rest
}: ButtonBase & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "children">) {
  return (
    <button type="button" className={`${buttonClass(tone, size, block)} ${className}`} {...rest}>
      {icon && <Icon name={icon} size={size === "lg" ? 22 : 18} />}
      {children}
      {iconRight && <Icon name={iconRight} size={size === "lg" ? 22 : 18} />}
    </button>
  );
}

/* ── Surfaces ─────────────────────────────────────────────────────────────── */

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-3xl border border-[color:var(--line)] bg-white p-5 shadow-[0_10px_30px_-24px_rgba(12,31,23,0.5)] ${className}`}>{children}</div>;
}

const badgeTones = {
  leaf: "bg-leaf/10 text-leaf",
  gold: "bg-gold/20 text-[#7a5e1f]",
  ink: "bg-ink text-gold",
  danger: "bg-[color:var(--danger)]/10 text-[color:var(--danger)]",
  muted: "bg-paper-2 text-muted",
  white: "bg-white/15 text-white",
};

export type BadgeTone = keyof typeof badgeTones;

/** A rounded square holding an icon: the visual anchor for each row and card. */
export function IconBadge({ name, tone = "leaf", size = "md" }: { name: IconName; tone?: BadgeTone; size?: "sm" | "md" | "lg" }) {
  const box = size === "lg" ? "h-14 w-14 rounded-2xl" : size === "sm" ? "h-9 w-9 rounded-xl" : "h-11 w-11 rounded-2xl";
  const icon = size === "lg" ? 28 : size === "sm" ? 18 : 22;
  return (
    <span className={`inline-flex items-center justify-center ${box} ${badgeTones[tone]}`}>
      <Icon name={name} size={icon} />
    </span>
  );
}

const pillTones = {
  good: "bg-leaf/10 text-leaf-deep",
  warn: "bg-gold/20 text-[#7a5e1f]",
  bad: "bg-[color:var(--danger)]/10 text-[color:var(--danger)]",
  info: "bg-[#1f4d6b]/10 text-[#1f4d6b]",
  muted: "bg-paper-2 text-muted",
};

export type PillTone = keyof typeof pillTones;

export function Pill({ tone = "muted", icon, children }: { tone?: PillTone; icon?: IconName; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${pillTones[tone]}`}>
      {icon && <Icon name={icon} size={14} strokeWidth={2.2} />}
      {children}
    </span>
  );
}

/* ── Progress ─────────────────────────────────────────────────────────────── */

export function ProgressBar({ value, tone = "leaf", className = "" }: { value: number; tone?: "leaf" | "gold"; className?: string }) {
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div className={`h-2.5 overflow-hidden rounded-full bg-paper-2 ${className}`} role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
      <div className={`h-full rounded-full transition-[width] duration-700 ${tone === "gold" ? "bg-gold" : "bg-leaf"}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

/** Circular progress with a label in the middle — used for savings and readiness. */
export function Ring({
  value,
  size = 120,
  stroke = 12,
  tone = "leaf",
  children,
}: {
  value: number;
  size?: number;
  stroke?: number;
  tone?: "leaf" | "gold" | "white";
  children?: ReactNode;
}) {
  const pct = Math.max(0, Math.min(100, value));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const color = tone === "gold" ? "var(--gold)" : tone === "white" ? "#fff" : "var(--leaf)";
  const track = tone === "white" ? "rgba(255,255,255,0.18)" : "var(--paper-2)";
  return (
    <div className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={stroke} fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c - (pct / 100) * c}
          style={{ transition: "stroke-dashoffset 0.9s ease" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  );
}

/* ── Journey path ─────────────────────────────────────────────────────────── */

export type PathStep = { id: string; title: string; icon: IconName; state: "done" | "current" | "upcoming" | "locked" };

/** Four big circles joined by a line: where you are on the road to your keys. */
export function JourneyPath({ steps }: { steps: PathStep[] }) {
  const firstOpen = steps.findIndex((s) => s.state !== "done");
  const reached = firstOpen === -1 ? steps.length - 1 : firstOpen;
  return (
    <ol className="relative grid grid-cols-4 gap-1">
      <span aria-hidden="true" className="absolute left-[12.5%] right-[12.5%] top-6 h-1 rounded-full bg-paper-2" />
      <span
        aria-hidden="true"
        className="absolute left-[12.5%] top-6 h-1 rounded-full bg-leaf transition-[width] duration-700"
        style={{ width: `${(reached / Math.max(1, steps.length - 1)) * 75}%` }}
      />
      {steps.map((s) => {
        const ring =
          s.state === "done"
            ? "bg-leaf text-white border-leaf"
            : s.state === "current"
              ? "bg-white text-leaf border-leaf ring-4 ring-leaf/15"
              : "bg-white text-muted border-[color:var(--line)]";
        return (
          <li key={s.id} className="relative z-10 flex flex-col items-center text-center">
            <span className={`flex h-12 w-12 items-center justify-center rounded-full border-2 ${ring}`}>
              <Icon name={s.state === "done" ? "check" : s.state === "locked" ? "lock" : s.icon} size={22} strokeWidth={2.2} />
            </span>
            <span className={`mt-2 text-xs font-semibold leading-tight ${s.state === "current" ? "text-leaf-deep" : s.state === "done" ? "text-ink" : "text-muted"}`}>
              {s.title}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/* ── Inputs ───────────────────────────────────────────────────────────────── */

export type Choice<T extends string | number> = { value: T; label: string; hint?: string; icon?: IconName };

/** Big tap targets instead of dropdowns. */
export function ChoiceGrid<T extends string | number>({
  options,
  value,
  onChange,
  columns = 2,
}: {
  options: Choice<T>[];
  value: T | null | undefined;
  onChange: (v: T) => void;
  columns?: 1 | 2 | 3;
}) {
  const cols = columns === 1 ? "grid-cols-1" : columns === 3 ? "grid-cols-3" : "grid-cols-2";
  return (
    <div role="radiogroup" className={`grid gap-3 ${cols}`}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.value)}
            className={`flex min-h-16 items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left transition active:scale-[0.98] ${
              on ? "border-leaf bg-leaf/5 shadow-[0_0_0_4px_rgba(31,107,69,0.12)]" : "border-[color:var(--line)] bg-white hover:border-leaf/40"
            }`}
          >
            {o.icon && (
              <span className={`${columns === 1 ? "flex" : "hidden sm:flex"} h-10 w-10 shrink-0 items-center justify-center rounded-xl ${on ? "bg-leaf text-white" : "bg-paper-2 text-ink-soft"}`}>
                <Icon name={o.icon} size={20} />
              </span>
            )}
            <span className={`min-w-0 flex-1 ${columns === 3 ? "text-center" : ""}`}>
              <span className="block font-semibold leading-tight">{o.label}</span>
              {o.hint && <span className="mt-0.5 block text-xs text-muted">{o.hint}</span>}
            </span>
            {columns !== 3 && (
              <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${on ? "border-leaf bg-leaf text-white" : "border-[color:var(--line)]"}`}>
                {on && <Icon name="check" size={14} strokeWidth={3} />}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

function digitsOnly(s: string) {
  return Number(s.replace(/[^0-9]/g, "")) || 0;
}

/**
 * A money amount you can type or slide, with one-tap presets.
 * The big number stays readable on a phone; the slider makes "what if" play easy.
 */
export function MoneyField({
  label,
  value,
  onChange,
  symbol,
  min = 0,
  max,
  step,
  presets = [],
  format,
  dark,
}: {
  label?: string;
  value: number;
  onChange: (v: number) => void;
  symbol: string;
  min?: number;
  max: number;
  step: number;
  presets?: number[];
  format: (n: number) => string;
  dark?: boolean;
}) {
  const id = useId();
  const pct = max > min ? ((Math.min(value, max) - min) / (max - min)) * 100 : 0;
  return (
    <div>
      {label && (
        <label htmlFor={id} className={`mb-2 block text-sm font-semibold ${dark ? "text-paper/80" : "text-ink-soft"}`}>
          {label}
        </label>
      )}
      <div className={`flex items-baseline gap-1 rounded-2xl border-2 px-4 py-3 focus-within:border-leaf ${dark ? "border-white/15 bg-white/10" : "border-[color:var(--line)] bg-white"}`}>
        <span className={`text-2xl font-semibold ${dark ? "text-gold" : "text-muted"}`}>{symbol}</span>
        <input
          id={id}
          inputMode="numeric"
          value={value ? value.toLocaleString("en-NG") : ""}
          placeholder="0"
          onChange={(e) => onChange(digitsOnly(e.target.value))}
          className={`w-full min-w-0 bg-transparent font-[family-name:var(--font-display)] text-3xl font-semibold outline-none placeholder:opacity-30 ${dark ? "text-white" : "text-ink"}`}
        />
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={Math.min(value, max)}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-label={label ? `${label} slider` : "Amount slider"}
        className="hg-range mt-4 w-full"
        style={{ "--pct": `${pct}%` } as React.CSSProperties}
      />
      {presets.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {presets.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => onChange(p)}
              className={`rounded-full px-3 py-1.5 text-sm font-semibold transition ${
                p === value
                  ? "bg-leaf text-white"
                  : dark
                    ? "bg-white/10 text-paper hover:bg-white/20"
                    : "bg-paper-2 text-ink-soft hover:bg-leaf/10"
              }`}
            >
              {format(p)}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ── Rows ─────────────────────────────────────────────────────────────────── */

/** An icon, a title, a short line and an optional right-hand value or arrow. */
export function Row({
  icon,
  tone = "leaf",
  title,
  sub,
  right,
  href,
}: {
  icon: IconName;
  tone?: BadgeTone;
  title: ReactNode;
  sub?: ReactNode;
  right?: ReactNode;
  href?: string;
}) {
  const body = (
    <>
      <IconBadge name={icon} tone={tone} size="sm" />
      <span className="min-w-0 flex-1">
        <span className="block font-semibold leading-tight">{title}</span>
        {sub && <span className="mt-0.5 block text-sm text-muted">{sub}</span>}
      </span>
      {right}
      {href && <Icon name="chevronRight" className="text-muted" />}
    </>
  );
  return href ? (
    <Link href={href} className="flex items-center gap-3 py-3 transition hover:opacity-80">
      {body}
    </Link>
  ) : (
    <div className="flex items-center gap-3 py-3">{body}</div>
  );
}

/** A one-line plain-English explainer, tucked behind an info icon. */
export function Explain({ q, children }: { q: string; children: ReactNode }) {
  return (
    <details className="group rounded-2xl bg-paper-2/60 px-4 py-3 text-sm">
      <summary className="flex cursor-pointer list-none items-center gap-2 font-semibold text-ink-soft marker:content-none">
        <Icon name="info" size={18} className="text-leaf" />
        {q}
        <Icon name="chevronDown" size={16} className="ml-auto transition group-open:rotate-180" />
      </summary>
      <div className="mt-2 leading-relaxed text-muted">{children}</div>
    </details>
  );
}
