"use client";

import { type ReactNode } from "react";
import { Icon, type IconName } from "@/components/ui/icons";

/** Same-site paths only, so a crafted ?next= link cannot send people elsewhere. */
export function safeNext(raw: string | null | undefined, fallback: string) {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\")) return fallback;
  return raw;
}

export function AuthShell({ title, subtitle, children, perks }: { title: string; subtitle: string; children: ReactNode; perks?: { icon: IconName; text: string }[] }) {
  return (
    <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-md flex-col justify-center px-5 py-10">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-leaf text-white">
        <Icon name="key" size={28} />
      </span>
      <h1 className="mt-5 font-[family-name:var(--font-display)] text-3xl font-semibold">{title}</h1>
      <p className="mt-2 text-ink-soft">{subtitle}</p>
      {perks && (
        <ul className="mt-5 flex flex-wrap gap-2">
          {perks.map((p) => (
            <li key={p.text} className="inline-flex items-center gap-1.5 rounded-full bg-leaf/10 px-3 py-1.5 text-sm font-semibold text-leaf-deep">
              <Icon name={p.icon} size={16} /> {p.text}
            </li>
          ))}
        </ul>
      )}
      <div className="mt-8">{children}</div>
    </div>
  );
}

export function AuthInput({
  label,
  value,
  onChange,
  type = "text",
  icon,
  autoComplete,
  inputMode,
  hint,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  icon: IconName;
  autoComplete?: string;
  inputMode?: "email" | "text";
  hint?: string;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold text-ink-soft">{label}</span>
      <span className="flex items-center gap-3 rounded-2xl border-2 border-[color:var(--line)] bg-white px-4 focus-within:border-leaf">
        <Icon name={icon} className="text-muted" />
        <input
          required
          type={type}
          value={value}
          autoComplete={autoComplete}
          inputMode={inputMode}
          onChange={(e) => onChange(e.target.value)}
          className="min-h-14 w-full bg-transparent text-base outline-none"
        />
      </span>
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}
