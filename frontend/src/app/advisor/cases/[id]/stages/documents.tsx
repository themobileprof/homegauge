import type { DocItem, FileState } from "@/lib/advisor-file";
import { documentStatusLabel } from "@/lib/cases";

export function Documents({
  docs,
  file,
  busy,
  sendBackId,
  sendBackNote,
  onOpen,
  onAccept,
  onSendBackStart,
  onSendBackNote,
  onSendBackConfirm,
  onSendBackCancel,
}: {
  docs: DocItem[];
  file: FileState;
  busy: string;
  sendBackId: string | null;
  sendBackNote: string;
  onOpen: (d: DocItem) => void;
  onAccept: (d: DocItem) => void;
  onSendBackStart: (d: DocItem) => void;
  onSendBackNote: (v: string) => void;
  onSendBackConfirm: (d: DocItem) => void;
  onSendBackCancel: () => void;
}) {
  return (
    <div className="mt-6">
      <p className="text-sm leading-relaxed text-muted">
        Accept what is clear. Send back anything incomplete with a reason the buyer can act on. Opening a new upload marks it in review.
      </p>
      <p className="mt-3 text-sm font-semibold text-[#8a6d28]">
        {file.acceptedRequired.length} of {file.required.length || docs.length} required accepted
        {file.pendingReview.length ? ` · ${file.pendingReview.length} to review` : ""}
      </p>
      <ul className="mt-5 divide-y divide-[color:var(--line)] border-y border-[color:var(--line)]">
        {docs.map((doc) => {
          const canAct = Boolean(doc.document_id) && (doc.status === "uploaded" || doc.status === "under_review");
          return (
            <li key={doc.document_type_code} className="py-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">{doc.category}</p>
                  <p className="font-semibold">
                    {doc.label}
                    {!doc.required && <span className="ml-2 text-xs font-normal text-muted">optional</span>}
                  </p>
                  {doc.instructions && <p className="mt-1 text-sm text-muted">{doc.instructions}</p>}
                  {doc.review_notes && (doc.status === "requires_replacement" || doc.status === "rejected") && (
                    <p className="mt-2 text-sm">{doc.review_notes}</p>
                  )}
                </div>
                <span className={`rounded-sm px-2 py-1 text-[11px] font-semibold uppercase tracking-wide ${docTone(doc.status)}`}>
                  {documentStatusLabel(doc.status)}
                </span>
              </div>
              {doc.document_id && (
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onOpen(doc)}
                    disabled={busy === doc.document_id}
                    className="rounded-sm border border-[color:var(--line)] px-3 py-1.5 text-xs font-semibold"
                  >
                    Open
                  </button>
                  {canAct && (
                    <>
                      <button
                        type="button"
                        onClick={() => onAccept(doc)}
                        disabled={busy.startsWith(doc.document_id)}
                        className="rounded-sm bg-leaf px-3 py-1.5 text-xs font-semibold text-white"
                      >
                        Accept
                      </button>
                      <button
                        type="button"
                        onClick={() => onSendBackStart(doc)}
                        className="rounded-sm bg-paper-2 px-3 py-1.5 text-xs font-semibold"
                      >
                        Send back
                      </button>
                    </>
                  )}
                </div>
              )}
              {sendBackId === doc.document_id && (
                <div className="mt-3 rounded-sm border border-[color:var(--line)] bg-white/70 p-3">
                  <label className="text-xs font-semibold">What should the buyer fix?</label>
                  <textarea
                    value={sendBackNote}
                    onChange={(e) => onSendBackNote(e.target.value)}
                    rows={2}
                    className="mt-1 w-full rounded-sm border border-[color:var(--line)] px-3 py-2 text-sm"
                    placeholder="e.g. Last two months missing from the salary statements."
                  />
                  <div className="mt-2 flex gap-2">
                    <button
                      type="button"
                      onClick={() => onSendBackConfirm(doc)}
                      className="rounded-sm bg-ink px-3 py-1.5 text-xs font-semibold text-paper"
                    >
                      Send back
                    </button>
                    <button type="button" onClick={onSendBackCancel} className="text-xs font-semibold text-muted">
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {docs.length === 0 && <p className="mt-4 text-sm text-muted">No checklist on this file yet.</p>}
    </div>
  );
}

function docTone(status: string) {
  if (status === "accepted") return "bg-leaf/10 text-leaf-deep";
  if (status === "uploaded" || status === "under_review") return "bg-[#c4a35a]/15 text-[#8a6d28]";
  if (status === "rejected" || status === "requires_replacement") return "bg-[color:var(--danger)]/10 text-[color:var(--danger)]";
  return "bg-paper-2 text-muted";
}
