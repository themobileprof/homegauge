"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useCountry } from "@/lib/country";
import { CHARGE_WHEN, STAGES, priceLabel, type ServicePrice } from "@/lib/services";

const BLANK: ServicePrice = {
  key: "",
  name: "",
  description: "",
  stage: "papers",
  pricing: "flat",
  amount: 0,
  percent: 0,
  min_amount: null,
  max_amount: null,
  charge_when: "manual",
  active: false,
  sort_order: 50,
};

const input = "w-full rounded-md border border-[color:var(--line)] bg-white px-3 py-2 text-sm";

export default function AdminPricesPage() {
  const { money, short } = useCountry();
  const [prices, setPrices] = useState<ServicePrice[] | null>(null);
  const [editing, setEditing] = useState<{ price: ServicePrice; isNew: boolean } | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    const res = await api<{ prices: ServicePrice[] }>("/api/v1/admin/service-prices");
    setPrices(res.prices);
  }

  useEffect(() => {
    load().catch((e) => setError(e.message));
  }, []);

  async function save(p: ServicePrice, isNew: boolean) {
    setBusy(true);
    setError("");
    try {
      await api(isNew ? "/api/v1/admin/service-prices" : `/api/v1/admin/service-prices/${p.key}`, {
        method: isNew ? "POST" : "PUT",
        body: JSON.stringify(p),
      });
      setEditing(null);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-5 py-10 md:px-8">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gold">Admin console</p>
      <h1 className="mt-2 font-[family-name:var(--font-display)] text-4xl font-semibold">Service prices</h1>
      <p className="mt-3 max-w-2xl text-muted">
        What HomeOwners charges for its help. A charge is added to a buyer&apos;s file at the moment you choose, at today&apos;s price, and the
        buyer must agree before they owe anything. Changing a price here doesn&apos;t change charges already on files.
      </p>
      <p className="mt-2 max-w-2xl text-sm text-muted">
        The home budget, eligibility check, papers checklist and Learn are always free. Lender fees (valuation, legal, processing) are paid to
        the lender, not here.
      </p>

      {error && <p className="mt-6 rounded-md bg-[color:var(--danger)]/10 px-4 py-3 text-sm text-[color:var(--danger)]">{error}</p>}

      <div className="mt-8 flex justify-end">
        <button
          type="button"
          onClick={() => setEditing({ price: { ...BLANK }, isNew: true })}
          className="rounded-md bg-ink px-4 py-2.5 text-sm font-semibold text-paper"
        >
          Add a service
        </button>
      </div>

      {!prices && !error && <div className="mt-4 h-40 animate-pulse rounded-xl bg-white/70" />}

      <div className="mt-4 space-y-3">
        {prices?.map((p) =>
          editing && !editing.isNew && editing.price.key === p.key ? (
            <PriceForm key={p.key} value={editing.price} isNew={false} busy={busy} onCancel={() => setEditing(null)} onSave={save} />
          ) : (
            <div key={p.key} className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-[color:var(--line)] bg-white/80 p-5">
              <div className="min-w-0 max-w-xl">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-semibold">{p.name}</h2>
                  <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${p.active ? "bg-leaf/15 text-leaf" : "bg-paper-2 text-muted"}`}>
                    {p.active ? "On" : "Off"}
                  </span>
                  <span className="rounded-full bg-paper-2 px-2 py-0.5 text-xs font-semibold text-ink-soft">
                    {STAGES.find((s) => s.id === p.stage)?.label}
                  </span>
                </div>
                <p className="mt-1 text-sm text-muted">{p.description}</p>
                <p className="mt-2 text-xs text-muted">{CHARGE_WHEN.find((c) => c.id === p.charge_when)?.label}</p>
              </div>
              <div className="flex items-center gap-4">
                <p className="text-right font-semibold">{priceLabel(p, money, short)}</p>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => save({ ...p, active: !p.active }, false)}
                  className="rounded-md border border-[color:var(--line)] px-3 py-2 text-sm font-semibold"
                >
                  {p.active ? "Switch off" : "Switch on"}
                </button>
                <button
                  type="button"
                  onClick={() => setEditing({ price: { ...p }, isNew: false })}
                  className="rounded-md border border-[color:var(--line)] px-3 py-2 text-sm font-semibold"
                >
                  Edit
                </button>
              </div>
            </div>
          ),
        )}
        {editing?.isNew && <PriceForm value={editing.price} isNew busy={busy} onCancel={() => setEditing(null)} onSave={save} />}
      </div>
    </div>
  );
}

function PriceForm({
  value,
  isNew,
  busy,
  onSave,
  onCancel,
}: {
  value: ServicePrice;
  isNew: boolean;
  busy: boolean;
  onSave: (p: ServicePrice, isNew: boolean) => void;
  onCancel: () => void;
}) {
  const [p, setP] = useState(value);
  const set = <K extends keyof ServicePrice>(k: K, v: ServicePrice[K]) => setP((old) => ({ ...old, [k]: v }));
  const num = (s: string) => (s.trim() === "" ? null : Number(s));

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const key = isNew ? p.name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 40) : p.key;
        onSave({ ...p, key: /^[a-z]/.test(key) ? key : `svc_${key}` }, isNew);
      }}
      className="space-y-4 rounded-xl border-2 border-leaf/40 bg-white p-5"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-semibold">
          Name
          <input required maxLength={80} className={`${input} mt-1`} value={p.name} onChange={(e) => set("name", e.target.value)} />
        </label>
        <label className="block text-sm font-semibold">
          Stage
          <select className={`${input} mt-1`} value={p.stage} onChange={(e) => set("stage", e.target.value as ServicePrice["stage"])}>
            {STAGES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="block text-sm font-semibold">
        What the buyer gets (shown to them)
        <textarea maxLength={400} rows={2} className={`${input} mt-1`} value={p.description} onChange={(e) => set("description", e.target.value)} />
      </label>
      <div className="grid gap-4 sm:grid-cols-4">
        <label className="block text-sm font-semibold">
          Pricing
          <select className={`${input} mt-1`} value={p.pricing} onChange={(e) => set("pricing", e.target.value as ServicePrice["pricing"])}>
            <option value="flat">Flat price</option>
            <option value="percent">% of the loan</option>
          </select>
        </label>
        {p.pricing === "flat" ? (
          <label className="block text-sm font-semibold">
            Price (₦)
            <input type="number" min={0} step={500} className={`${input} mt-1`} value={p.amount || ""} onChange={(e) => set("amount", Number(e.target.value))} />
          </label>
        ) : (
          <>
            <label className="block text-sm font-semibold">
              Percent
              <input type="number" min={0} max={10} step={0.05} className={`${input} mt-1`} value={p.percent || ""} onChange={(e) => set("percent", Number(e.target.value))} />
            </label>
            <label className="block text-sm font-semibold">
              Minimum (₦)
              <input type="number" min={0} className={`${input} mt-1`} value={p.min_amount ?? ""} onChange={(e) => set("min_amount", num(e.target.value))} />
            </label>
            <label className="block text-sm font-semibold">
              Maximum (₦)
              <input type="number" min={0} className={`${input} mt-1`} value={p.max_amount ?? ""} onChange={(e) => set("max_amount", num(e.target.value))} />
            </label>
          </>
        )}
      </div>
      {p.pricing === "percent" && (
        <p className="text-xs text-muted">
          Worked out from the loan the buyer is going for. If that isn&apos;t known yet, the maximum is used; with no maximum, the advisor sets the
          price before the buyer can agree.
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-semibold">
          Add to the file
          <select className={`${input} mt-1`} value={p.charge_when} onChange={(e) => set("charge_when", e.target.value as ServicePrice["charge_when"])}>
            {CHARGE_WHEN.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2 self-end pb-2 text-sm font-semibold">
          <input type="checkbox" checked={p.active} onChange={(e) => set("active", e.target.checked)} /> Switched on
        </label>
      </div>
      <div className="flex gap-3">
        <button type="submit" disabled={busy} className="rounded-md bg-ink px-4 py-2.5 text-sm font-semibold text-paper">
          {busy ? "Saving…" : "Save"}
        </button>
        <button type="button" onClick={onCancel} className="rounded-md border border-[color:var(--line)] px-4 py-2.5 text-sm font-semibold">
          Cancel
        </button>
      </div>
    </form>
  );
}
