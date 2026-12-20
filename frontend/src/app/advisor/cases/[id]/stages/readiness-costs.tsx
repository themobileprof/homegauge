import { useState } from "react";
import { api } from "@/lib/api";
import type { Money } from "@/lib/country";
import { readinessCostsFromProduct, type FundingSnapshot } from "@/lib/journey";

export type ProductFees = {
  processing_fee?: number | null;
  valuation_fee?: number | null;
  legal_fee?: number | null;
  min_equity_pct?: number | null;
};

export function ReadinessCosts({
  money,
  hasProduct,
  productName,
  fees,
  funding,
  caseId,
  onRefreshFunding,
}: {
  money: Money;
  hasProduct: boolean;
  productName?: string;
  fees: ProductFees | null;
  funding: FundingSnapshot | null;
  caseId: string;
  onRefreshFunding: () => void;
}) {
  const [busy, setBusy] = useState("");
  if (!hasProduct) {
    return (
      <p className="mt-6 text-sm text-muted">
        Choose a product first. Then this stage lists equity and processing costs the salaried buyer should budget before disbursement.
      </p>
    );
  }

  async function mark(oid: string, status: "waived" | "paid_offline" | "pending") {
    setBusy(oid + status);
    try {
      await api(`/api/v1/advisor/cases/${caseId}/funding/obligations/${oid}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      onRefreshFunding();
    } finally {
      setBusy("");
    }
  }

  if (funding) {
    return (
      <div className="mt-6">
        <p className="text-sm leading-relaxed text-muted">
          Pre-disbursement Fund &amp; settle for <strong>{productName}</strong>. Buyer pays collectable fees into a Paystack dedicated virtual account; you can waive or mark offline payments.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-3 text-sm">
          <p>Due: <strong>{money(funding.total_due)}</strong></p>
          <p>Received: <strong>{money(funding.total_received)}</strong></p>
          <p>Outstanding: <strong>{money(funding.total_outstanding)}</strong></p>
        </div>
        {funding.account?.account_number && (
          <p className="mt-3 text-sm">
            Collection account: <strong>{funding.account.bank_name}</strong> · {funding.account.account_number}
          </p>
        )}
        {!funding.enabled && (
          <p className="mt-3 text-sm text-muted">Paystack keys are not configured — obligations still track manually.</p>
        )}
        <ul className="mt-5 space-y-3">
          {funding.obligations.map((o) => (
            <li key={o.id} className="rounded-sm border border-[color:var(--line)] bg-white/70 px-4 py-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-semibold">{o.label}</p>
                  <p className="text-xs uppercase tracking-wide text-muted">{o.status.replaceAll("_", " ")}</p>
                </div>
                <p className="text-sm font-medium">{o.amount != null ? money(o.amount) : "Confirm"}</p>
              </div>
              {o.note && <p className="mt-1 text-sm text-muted">{o.note}</p>}
              {o.collectable && (
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" disabled={!!busy} onClick={() => mark(o.id, "paid_offline")} className="text-xs font-semibold text-[#8a6d28]">
                    Mark paid offline
                  </button>
                  <button type="button" disabled={!!busy} onClick={() => mark(o.id, "waived")} className="text-xs font-semibold text-muted">
                    Waive
                  </button>
                  <button type="button" disabled={!!busy} onClick={() => mark(o.id, "pending")} className="text-xs font-semibold text-muted">
                    Reset pending
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      </div>
    );
  }

  const costs = readinessCostsFromProduct(fees || {});
  return (
    <div className="mt-6">
      <p className="text-sm leading-relaxed text-muted">
        Pre-disbursement obligations for <strong>{productName}</strong>. Funding snapshot is loading or unavailable — showing product fee estimates.
      </p>
      <ul className="mt-5 space-y-3">
        {costs.map((c) => (
          <li key={c.key} className="rounded-sm border border-[color:var(--line)] bg-white/70 px-4 py-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <p className="font-semibold">{c.label}</p>
              <p className="text-sm font-medium">{c.amount != null ? money(c.amount) : "Confirm with lender"}</p>
            </div>
            <p className="mt-1 text-sm text-muted">{c.note}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
