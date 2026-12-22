import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { Money } from "@/lib/country";
import { readinessCostsFromProduct, type FundingSnapshot } from "@/lib/journey";
import { priceLabel, type ServicePrice } from "@/lib/services";

const STATUS_LABEL: Record<string, string> = {
  proposed: "Waiting for the buyer to agree",
  pending: "Agreed — not paid yet",
  partial: "Part paid",
  paid: "Paid",
  paid_offline: "Paid another way",
  waived: "Free for this buyer",
  declined: "Buyer said not now",
};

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
  const [err, setErr] = useState("");
  const [prices, setPrices] = useState<ServicePrice[]>([]);
  const [pick, setPick] = useState("");
  const [priceDraft, setPriceDraft] = useState<Record<string, string>>({});

  useEffect(() => {
    api<{ prices: ServicePrice[] }>("/api/v1/advisor/service-prices")
      .then((r) => setPrices(r.prices))
      .catch(() => setPrices([]));
  }, []);

  async function run(key: string, fn: () => Promise<unknown>) {
    setBusy(key);
    setErr("");
    try {
      await fn();
      onRefreshFunding();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy("");
    }
  }

  const patch = (oid: string, body: object) =>
    api(`/api/v1/advisor/cases/${caseId}/funding/obligations/${oid}`, { method: "PATCH", body: JSON.stringify(body) });

  if (funding) {
    const services = funding.obligations.filter((o) => o.kind === "service" || o.collectable);
    const lender = funding.obligations.filter((o) => o.kind !== "service" && !o.collectable);
    const onFile = new Set(funding.obligations.filter((o) => o.status !== "declined").map((o) => o.service_key));
    const addable = prices.filter((p) => !onFile.has(p.key));
    return (
      <div className="mt-6">
        <p className="text-sm leading-relaxed text-muted">
          HomeOwners service fees for this file. The buyer sees each price and must agree before they owe it; payments to their account number
          are matched automatically. Lender fees are listed for planning only — the buyer pays those to the lender.
        </p>
        <div className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
          <p>Agreed: <strong>{money(funding.total_due)}</strong></p>
          <p>Received: <strong>{money(funding.total_received)}</strong></p>
          <p>Outstanding: <strong>{money(funding.total_outstanding)}</strong></p>
        </div>
        {funding.account?.account_number && (
          <p className="mt-3 text-sm">
            Buyer&apos;s account: <strong>{funding.account.bank_name}</strong> · {funding.account.account_number}
          </p>
        )}
        {!funding.enabled && <p className="mt-3 text-sm text-muted">Online payment isn&apos;t switched on — mark payments made another way by hand.</p>}
        {err && <p className="mt-3 text-sm text-[color:var(--danger)]">{err}</p>}

        <h3 className="mt-6 text-sm font-semibold uppercase tracking-wide text-muted">Our services</h3>
        {addable.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <select value={pick} onChange={(e) => setPick(e.target.value)} className="rounded-sm border border-[color:var(--line)] bg-white px-3 py-2 text-sm">
              <option value="">Add a service…</option>
              {addable.map((p) => (
                <option key={p.key} value={p.key}>
                  {p.name} — {priceLabel(p, money, money)}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={!pick || !!busy}
              onClick={() =>
                run("add", () =>
                  api(`/api/v1/advisor/cases/${caseId}/funding/services`, { method: "POST", body: JSON.stringify({ service_key: pick }) }).then(() => setPick("")),
                )
              }
              className="rounded-sm bg-ink px-3 py-2 text-sm font-semibold text-paper disabled:opacity-50"
            >
              Offer to buyer
            </button>
          </div>
        )}
        <ul className="mt-3 space-y-3">
          {services.length === 0 && <li className="text-sm text-muted">No services on this file yet.</li>}
          {services.map((o) => (
            <li key={o.id} className="rounded-sm border border-[color:var(--line)] bg-white/70 px-4 py-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-semibold">{o.label}</p>
                  <p className="text-xs uppercase tracking-wide text-muted">{STATUS_LABEL[o.status] ?? o.status.replaceAll("_", " ")}</p>
                </div>
                <p className="text-sm font-medium">{o.amount != null ? money(o.amount) : "Price needed"}</p>
              </div>
              {o.status === "proposed" && (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    placeholder="Price for this file (₦)"
                    value={priceDraft[o.id] ?? ""}
                    onChange={(e) => setPriceDraft((d) => ({ ...d, [o.id]: e.target.value }))}
                    className="w-48 rounded-sm border border-[color:var(--line)] bg-white px-2 py-1.5 text-sm"
                  />
                  <button
                    type="button"
                    disabled={!!busy || !(Number(priceDraft[o.id]) > 0)}
                    onClick={() => run(o.id + "price", () => patch(o.id, { amount: Number(priceDraft[o.id]) }).then(() => setPriceDraft((d) => ({ ...d, [o.id]: "" }))))}
                    className="text-xs font-semibold text-[#8a6d28] disabled:opacity-50"
                  >
                    Set price
                  </button>
                </div>
              )}
              {!["waived", "declined"].includes(o.status) && (
                <div className="mt-3 flex flex-wrap gap-3">
                  {o.status !== "proposed" && o.status !== "paid" && o.status !== "paid_offline" && (
                    <button type="button" disabled={!!busy} onClick={() => run(o.id, () => patch(o.id, { status: "paid_offline" }))} className="text-xs font-semibold text-[#8a6d28]">
                      Mark paid another way
                    </button>
                  )}
                  <button type="button" disabled={!!busy} onClick={() => run(o.id, () => patch(o.id, { status: "waived" }))} className="text-xs font-semibold text-muted">
                    Make it free
                  </button>
                </div>
              )}
              {(o.status === "waived" || o.status === "paid_offline") && o.agreed_at && (
                <button type="button" disabled={!!busy} onClick={() => run(o.id, () => patch(o.id, { status: "pending" }))} className="mt-3 text-xs font-semibold text-muted">
                  Undo — back to owed
                </button>
              )}
            </li>
          ))}
        </ul>

        {lender.length > 0 && (
          <>
            <h3 className="mt-6 text-sm font-semibold uppercase tracking-wide text-muted">Lender fees (paid to the lender)</h3>
            <ul className="mt-3 space-y-2">
              {lender.map((o) => (
                <li key={o.id} className="flex flex-wrap justify-between gap-2 rounded-sm border border-[color:var(--line)] bg-white/50 px-4 py-2.5 text-sm">
                  <span>{o.label}</span>
                  <span className="font-medium">{o.amount != null ? money(o.amount) : "Confirm with lender"}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    );
  }

  if (!hasProduct) {
    return (
      <p className="mt-6 text-sm text-muted">
        Choose a product first. Then this stage lists equity and processing costs the salaried buyer should budget before disbursement.
      </p>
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
