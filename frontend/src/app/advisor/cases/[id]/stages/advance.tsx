import type { FormEvent } from "react";
import { ADVISOR_STATUSES, statusLabel } from "@/lib/cases";

export function Advance({
  working,
  status,
  nextAction,
  suggested,
  blockers,
  canMarkReady,
  busy,
  current,
  onStatus,
  onNextAction,
  onSubmit,
  onMarkReady,
}: {
  working: boolean;
  status: string;
  nextAction: string;
  suggested: string;
  blockers: string[];
  canMarkReady: boolean;
  busy: string;
  current: string;
  onStatus: (v: string) => void;
  onNextAction: (v: string) => void;
  onSubmit: (e: FormEvent) => void;
  onMarkReady: () => void;
}) {
  if (!working) {
    return (
      <div className="mt-6">
        <p className="text-sm leading-relaxed text-muted">
          This file is at <strong>{statusLabel(current)}</strong>. Admin owns approved, rejected, completed, and cancelled. Never treat those as a bank approval.
        </p>
      </div>
    );
  }

  return (
    <div className="mt-6">
      <p className="text-sm leading-relaxed text-muted">
        Move the working status so the next person knows what to do. Handing up to admin means the file is document-ready and product-fit — not that a lender has approved it.
      </p>

      {blockers.length > 0 && (
        <div className="mt-4 rounded-sm border border-[color:var(--line)] bg-white/70 px-4 py-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#8a6d28]">Before you hand this up</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
            {blockers.map((b) => (
              <li key={b}>{b}</li>
            ))}
          </ul>
        </div>
      )}

      <form onSubmit={onSubmit} className="mt-6 space-y-4">
        <label className="block text-sm">
          <span className="mb-1 block font-medium">Working status</span>
          <select
            value={status}
            onChange={(e) => onStatus(e.target.value)}
            className="w-full max-w-sm rounded-sm border border-[color:var(--line)] bg-white px-3 py-2"
          >
            {ADVISOR_STATUSES.map((s) => (
              <option key={s} value={s}>
                {statusLabel(s)}
                {s === suggested ? " — suggested" : ""}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm">
          <span className="mb-1 block font-medium">Next action</span>
          <textarea
            value={nextAction}
            onChange={(e) => onNextAction(e.target.value)}
            rows={3}
            className="w-full rounded-sm border border-[color:var(--line)] bg-white px-3 py-2 text-sm"
            placeholder="One sentence the next person can act on."
          />
        </label>
        <div className="flex flex-wrap gap-3">
          <button type="submit" disabled={busy === "advance"} className="rounded-sm border border-[color:var(--line)] px-4 py-2 text-sm font-semibold">
            {busy === "advance" ? "Saving…" : "Save status"}
          </button>
          <button
            type="button"
            disabled={!canMarkReady || busy === "ready"}
            onClick={onMarkReady}
            className="rounded-sm bg-ink px-4 py-2 text-sm font-semibold text-paper disabled:opacity-40"
          >
            {busy === "ready" ? "Handing up…" : "Ready for admin"}
          </button>
        </div>
      </form>
    </div>
  );
}
