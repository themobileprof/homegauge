"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon } from "@/components/ui/icons";
import { Button, Card, Explain, LinkButton, Pill, Ring } from "@/components/ui/kit";
import { api } from "@/lib/api";
import { useCountry } from "@/lib/country";
import type { FundingSnapshot } from "@/lib/journey";

export default function FundingPage() {
  const { money, short } = useCountry();
  const [snap, setSnap] = useState<FundingSnapshot | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [phone, setPhone] = useState("");
  const [copied, setCopied] = useState(false);

  async function load() {
    setSnap(await api<FundingSnapshot>("/api/v1/applications/me/funding"));
  }

  useEffect(() => {
    load().catch((e) => setError(e.message));
  }, []);

  async function openAccount() {
    setBusy(true);
    setError("");
    try {
      await api("/api/v1/applications/me/funding/account", { method: "POST", body: JSON.stringify({ phone: phone.trim() }) });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not open your payment account.");
    } finally {
      setBusy(false);
    }
  }

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  const paidPct = snap && snap.total_due > 0 ? (snap.total_received / snap.total_due) * 100 : 0;

  return (
    <div className="mx-auto max-w-2xl px-5 pb-28 pt-5">
      <Link href="/app" className="inline-flex items-center gap-1 text-sm font-semibold text-leaf">
        <Icon name="arrowLeft" size={16} /> My plan
      </Link>

      <h1 className="mt-4 font-[family-name:var(--font-display)] text-3xl font-semibold">Setup fees</h1>
      <p className="mt-1 text-ink-soft">One-off costs before the bank pays out. Not your monthly repayment.</p>

      {error && (
        <p role="alert" className="mt-4 rounded-2xl bg-[color:var(--danger)]/10 px-4 py-3 text-sm font-medium text-[color:var(--danger)]">
          {error}
        </p>
      )}

      {!snap && !error && <div className="mt-6 h-40 animate-pulse rounded-3xl bg-white/70" />}

      {snap && (
        <>
          {snap.total_due <= 0 ? (
            <Card className="mt-5 flex items-center gap-4">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-leaf/10 text-leaf">
                <Icon name="checkCircle" size={24} />
              </span>
              <div>
                <p className="font-semibold">No fees to pay here yet</p>
                <p className="text-sm text-muted">Your lender hasn&apos;t set amounts. We&apos;ll show them when they do.</p>
              </div>
            </Card>
          ) : (
          <Card className="mt-5 flex items-center gap-5">
            <Ring value={paidPct} size={100} stroke={10} tone={snap.all_settled ? "leaf" : "gold"}>
              <span className="text-lg font-bold">{Math.round(paidPct)}%</span>
              <span className="text-[11px] font-semibold uppercase text-muted">paid</span>
            </Ring>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-muted">Left to pay</p>
              <p className="font-[family-name:var(--font-display)] text-3xl font-semibold">{short(snap.total_outstanding)}</p>
              <p className="text-sm text-muted">
                {short(snap.total_received)} paid of {short(snap.total_due)}
              </p>
            </div>
          </Card>
          )}

          {/* Where to pay */}
          <section className="mt-4 rounded-[2rem] bg-ink p-6 text-paper">
            <p className="flex items-center gap-2 text-sm font-semibold text-gold">
              <Icon name="bank" size={18} /> Pay by bank transfer
            </p>
            {snap.account?.account_number ? (
              <>
                <p className="mt-3 text-sm text-paper/70">{snap.account.bank_name}</p>
                <div className="mt-1 flex items-center justify-between gap-3">
                  <p className="font-[family-name:var(--font-display)] text-4xl font-semibold tracking-wider">{snap.account.account_number}</p>
                  <Button tone="gold" icon={copied ? "check" : "copy"} onClick={() => copy(snap.account!.account_number)}>
                    {copied ? "Copied" : "Copy"}
                  </Button>
                </div>
                <p className="mt-1 text-sm text-paper/70">{snap.account.account_name}</p>
                <p className="mt-4 flex items-center gap-2 text-xs text-paper/60">
                  <Icon name="shield" size={14} /> Just for your file. Payments are matched to your fees automatically.
                </p>
              </>
            ) : snap.enabled ? (
              <div className="mt-3 space-y-3">
                <p className="text-paper/80">Get a personal account number for your fees. Transfer from any bank app.</p>
                <label className="block">
                  <span className="mb-1.5 block text-sm font-semibold text-paper/70">Phone number (optional)</span>
                  <span className="flex items-center gap-3 rounded-2xl border border-white/15 bg-white/10 px-4">
                    <Icon name="phone" className="text-paper/60" />
                    <input
                      inputMode="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="080…"
                      className="min-h-14 w-full bg-transparent text-base text-white outline-none placeholder:text-paper/40"
                    />
                  </span>
                </label>
                <Button tone="gold" size="lg" block disabled={busy} onClick={openAccount}>
                  {busy ? "Opening…" : "Get my account number"}
                </Button>
              </div>
            ) : (
              <p className="mt-3 text-paper/80">Online payment isn&apos;t switched on yet. Your advisor will tell you how to pay.</p>
            )}
          </section>

          <section className="mt-6">
            <h2 className="text-lg font-semibold">What you&apos;re paying for</h2>
            <div className="mt-3 space-y-3">
              {snap.obligations.map((o) => {
                const paid = ["paid", "paid_offline", "waived"].includes(o.status) || (o.amount != null && o.amount > 0 && o.amount_received >= o.amount);
                return (
                  <Card key={o.id} className="p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${paid ? "bg-leaf text-white" : "bg-paper-2 text-ink-soft"}`}>
                          <Icon name={paid ? "check" : "coins"} size={20} />
                        </span>
                        <div>
                          <p className="font-semibold leading-tight">{o.label}</p>
                          {o.note && <p className="mt-1 text-sm text-muted">{o.note}</p>}
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold">{o.amount != null ? money(o.amount) : "TBC"}</p>
                        {paid ? (
                          <Pill tone="good">{o.status === "waived" ? "Waived" : "Paid"}</Pill>
                        ) : !o.collectable ? (
                          <Pill tone="muted">Not paid here</Pill>
                        ) : o.amount_received > 0 ? (
                          <Pill tone="warn">{short(o.amount_received)} in</Pill>
                        ) : null}
                      </div>
                    </div>
                  </Card>
                );
              })}
              {snap.obligations.length === 0 && (
                <Card className="text-center">
                  <p className="text-muted">Pick a loan first and we&apos;ll list its fees.</p>
                  <LinkButton href="/app" tone="soft" className="mt-3">
                    Back to my plan
                  </LinkButton>
                </Card>
              )}
            </div>
          </section>

          {snap.movements.length > 0 && (
            <section className="mt-6">
              <h2 className="text-lg font-semibold">Payments received</h2>
              <Card className="mt-3 divide-y divide-[color:var(--line)] py-1">
                {snap.movements.map((m) => (
                  <div key={m.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                    <span className="flex items-center gap-2">
                      <Icon name="checkCircle" size={18} className="text-leaf" /> {money(m.amount)}
                    </span>
                    <span className="text-muted">{new Date(m.created_at).toLocaleDateString("en-NG", { day: "numeric", month: "short" })}</span>
                  </div>
                ))}
              </Card>
            </section>
          )}

          <div className="mt-6">
            <Explain q="Why pay fees before the loan?">
              The bank needs a valuer to confirm the home&apos;s worth and a lawyer to check the title. These are paid before the bank releases the money. Your deposit is paid separately, to the seller.
            </Explain>
          </div>
        </>
      )}
    </div>
  );
}
