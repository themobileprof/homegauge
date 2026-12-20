import type { FormEvent } from "react";
import type { CaseFile } from "@/lib/advisor-file";

export function Notes({
  notes,
  note,
  visibility,
  busy,
  onChange,
  onVisibility,
  onSubmit,
}: {
  notes: CaseFile["notes"];
  note: string;
  visibility: "internal" | "customer";
  busy: boolean;
  onChange: (v: string) => void;
  onVisibility: (v: "internal" | "customer") => void;
  onSubmit: (e: FormEvent) => void;
}) {
  return (
    <div className="mt-6">
      <p className="text-sm leading-relaxed text-muted">
        Internal notes stay on the desk. Buyer-visible notes appear on their journey — use them for what they must do next.
      </p>
      <form onSubmit={onSubmit} className="mt-4 space-y-3">
        <textarea
          value={note}
          onChange={(e) => onChange(e.target.value)}
          required
          rows={4}
          className="w-full rounded-sm border border-[color:var(--line)] bg-white px-3 py-2 text-sm"
          placeholder="What happened on this file today…"
        />
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={visibility === "customer"}
            onChange={(e) => onVisibility(e.target.checked ? "customer" : "internal")}
          />
          Visible to the buyer
        </label>
        <button type="submit" disabled={busy} className="rounded-sm bg-ink px-4 py-2 text-sm font-semibold text-paper">
          {busy ? "Saving…" : "Add note"}
        </button>
      </form>
      <ol className="mt-6 space-y-4 border-l border-[#c4a35a]/40 pl-5">
        {notes.map((n) => (
          <li key={n.id}>
            <p className="text-xs text-muted">
              {n.visibility === "customer" ? "Buyer can see" : "Internal"} · {n.author_email} · {new Date(n.created_at).toLocaleString("en-NG")}
            </p>
            <p className="mt-1 text-sm leading-relaxed">{n.body}</p>
          </li>
        ))}
      </ol>
      {notes.length === 0 && <p className="mt-4 text-sm text-muted">No notes yet.</p>}
    </div>
  );
}
