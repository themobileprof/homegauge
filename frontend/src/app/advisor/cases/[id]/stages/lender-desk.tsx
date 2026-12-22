import type { CaseFile, FileState } from "@/lib/advisor-file";

export function LenderDesk({
  data,
  file,
  working,
  busy,
  extraAsk,
  onExtraAsk,
  onChoose,
  onRecord,
}: {
  data: CaseFile;
  file: FileState;
  working: boolean;
  busy: string;
  extraAsk: string;
  onExtraAsk: (v: string) => void;
  onChoose: (id: string) => void;
  onRecord: (status: string, next: string, note?: string) => void;
}) {
  const c = data.case;
  const hasProduct = Boolean(c.preferred_product_id);
  const hasPortal = Boolean(c.lender_has_account);
  const options = file.likely.length ? file.likely : file.results;

  return (
    <div className="mt-6">
      <p className="text-sm leading-relaxed text-muted">
        Point this file at a product. If that lender has a HomeOwners account, they update their own pipeline after you submit.
        If they do not, you are the liaison — record what they tell you here so the buyer can see it.
      </p>

      {hasProduct ? (
        <div className="mt-4 rounded-sm border border-[#c4a35a]/35 bg-[#c4a35a]/10 px-4 py-3 text-sm">
          <p className="font-semibold">{c.preferred_product_name}</p>
          <p className="mt-1 text-muted">{c.lender_name}</p>
          <p className="mt-2">
            {hasPortal
              ? "This lender has a portal. After you submit, they can mark review or ask for more information themselves. You can still record a phone or email update."
              : "This lender has not taken up a HomeOwners account. You record their updates on this file."}
          </p>
        </div>
      ) : (
        <p className="mt-4 text-sm">No product on this file yet. Choose from the buyer’s likely fits:</p>
      )}

      <ul className="mt-4 space-y-2">
        {options.map((r) => (
          <li key={r.product_id} className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-[color:var(--line)] bg-white/70 px-4 py-3">
            <div>
              <p className="font-semibold">{r.product_name}</p>
              <p className="text-sm text-muted">{r.lender_name}</p>
            </div>
            <button
              type="button"
              disabled={busy === "product" || c.preferred_product_id === r.product_id}
              onClick={() => onChoose(r.product_id)}
              className="text-sm font-semibold text-[#8a6d28] disabled:opacity-40"
            >
              {c.preferred_product_id === r.product_id ? "Selected" : "Use this product"}
            </button>
          </li>
        ))}
      </ul>
      {options.length === 0 && <p className="mt-3 text-sm text-muted">No product outcomes yet — finish eligibility first.</p>}

      {working && hasProduct && (
        <div className="mt-8 space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#8a6d28]">Record a lender update</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy === "lender"}
              onClick={() =>
                onRecord(
                  "SUBMITTED_TO_LENDER",
                  hasPortal
                    ? `File submitted to ${c.lender_name}. Waiting for their portal review.`
                    : `File submitted to ${c.lender_name} (no portal — advisor is the liaison).`,
                )
              }
              className="rounded-sm bg-ink px-4 py-2 text-sm font-semibold text-paper"
            >
              Submitted to lender
            </button>
            <button
              type="button"
              disabled={busy === "lender"}
              onClick={() => onRecord("LENDER_REVIEW", `${c.lender_name} is reviewing the file.`)}
              className="rounded-sm border border-[color:var(--line)] px-4 py-2 text-sm font-semibold"
            >
              Lender is reviewing
            </button>
          </div>
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              onRecord("ADDITIONAL_INFORMATION_REQUIRED", extraAsk, extraAsk);
            }}
          >
            <label className="block text-sm">
              <span className="mb-1 block font-medium">Lender asked for more (buyer will see this)</span>
              <textarea
                value={extraAsk}
                onChange={(e) => onExtraAsk(e.target.value)}
                rows={3}
                required
                className="w-full rounded-sm border border-[color:var(--line)] bg-white px-3 py-2 text-sm"
                placeholder="e.g. Stanbic asked for a more recent employment letter."
              />
            </label>
            <button type="submit" disabled={busy === "lender"} className="rounded-sm bg-paper-2 px-4 py-2 text-sm font-semibold">
              Record extra information needed
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
