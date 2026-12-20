import { actionLabel, type CaseFile } from "@/lib/advisor-file";

export function WorkList({
  suggestions,
  busy,
  onResolve,
}: {
  suggestions: CaseFile["suggestions"];
  busy: string;
  onResolve: (id: string, d: "approved" | "rejected") => void;
}) {
  const pending = suggestions.filter((s) => s.status === "pending");
  const done = suggestions.filter((s) => s.status !== "pending");
  return (
    <div className="mt-6">
      <p className="text-sm leading-relaxed text-muted">
        Opening checklist for this file — built from assessment, readiness, and documents, not a chatbot. Tick what you have done; skip what does not apply.
      </p>
      {pending.length === 0 && <p className="mt-4 text-sm text-muted">Nothing outstanding on the work list.</p>}
      <ul className="mt-5 space-y-4">
        {pending.map((s) => (
          <li key={s.id} className="rounded-sm border border-[color:var(--line)] bg-white/70 p-4">
            {s.payload?.priority && (
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#8a6d28]">{s.payload.priority} priority</p>
            )}
            <p className="mt-1 text-sm leading-relaxed">{s.payload?.message || "Review this file."}</p>
            {(s.payload?.actions || []).length > 0 && (
              <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm">
                {s.payload.actions!.map((a) => (
                  <li key={a}>{actionLabel(a)}</li>
                ))}
              </ol>
            )}
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                disabled={busy === s.id}
                onClick={() => onResolve(s.id, "approved")}
                className="rounded-sm bg-leaf px-3 py-1.5 text-xs font-semibold text-white"
              >
                Done
              </button>
              <button
                type="button"
                disabled={busy === s.id}
                onClick={() => onResolve(s.id, "rejected")}
                className="rounded-sm bg-paper-2 px-3 py-1.5 text-xs font-semibold"
              >
                Skip
              </button>
            </div>
          </li>
        ))}
      </ul>
      {done.length > 0 && (
        <p className="mt-6 text-xs text-muted">
          {done.length} earlier item{done.length === 1 ? "" : "s"} already closed.
        </p>
      )}
    </div>
  );
}
