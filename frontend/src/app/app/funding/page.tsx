"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon } from "@/components/ui/icons";
import { Button, Card, Explain, LinkButton, Pill, Ring } from "@/components/ui/kit";
import { api } from "@/lib/api";
import { useCountry } from "@/lib/country";
import type { FundingSnapshot } from "@/lib/journey";
import { PAYEE_NOTE } from "@/lib/services";

type Line = FundingSnapshot["obligations"][number];

const DONE = ["paid", "paid_offline", "waived"];

export default function FundingPage() {
  const { money, short } = useCountry();
  const [snap, setSnap] = useState<FundingSnapshot | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [phone, setPhone] = useState("");
  const [copied, setCopied] = useState(false);

  async function load() {
    setSnap(await api<FundingSnapshot>("/api/v1/applications/me/funding"));
  }

  useEffect(() => {
    load().catch((e) => setError(e.message));
  }, []);

  async function answer(o: Line, agree: boolean) {
    setBusy(o.id);
    setError("");
    try {
      setSnap(await api<FundingSnapshot>(`/api/v1/applications/me/funding/charges/${o.id}/${agree ? "agree" : "decline"}`, { method: "POST" }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save your answer.");
    } finally {
      setBusy(null);
    }
  }

  async function openAccount() {
    setBusy("account");
    setError("");
    try {
      await api("/api/v1/applications/me/funding/account", { method: "POST", body: JSON.stringify({ phone: phone.trim() }) });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not open your payment account.");
    } finally {
      setBusy(null);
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

  const lines = snap?.obligations ?? [];
  const toApprove = lines.filter((o) => o.kind === "service" && o.status === "proposed");
  const services = lines.filter((o) => (o.kind === "service" && o.status !== "proposed") || (o.kind !== "service" && o.collectable));
  const lenderFees = lines.filter((o) => o.kind !== "service" && !o.collectable && o.obligation_key !== "repayment_setup");
  const paidPct = snap && snap.total_due > 0 ? (snap.total_received / snap.total_due) * 100 : 0;
  const owes = Boolean(snap && snap.total_outstanding > 0);

  return (
    <div className="mx-auto max-w-2xl px-5 pb-28 pt-5">
      <Link href="/app" className="inline-flex items-center gap-1 text-sm font-semibold text-leaf">
        <Icon name="arrowLeft" size={16} /> My plan
      </Link>

      <h1 className="mt-4 font-[family-name:var(--font-display)] text-3xl font-semibold">My fees</h1>
      <p className="mt-1 text-ink-soft">What you pay us for help, and what you pay your lender. Never your monthly repayment.</p>

      {error && (
        <p role="alert" className="mt-4 rounded-2xl bg-[color:var(--danger)]/10 px-4 py-3 text-sm font-medium text-[color:var(--danger)]">
          {error}
        </p>
      )}

      {!snap && !error && <div className="mt-6 h-40 animate-pulse rounded-3xl bg-white/70" />}

      {snap && (
        <>
          {/* 1. Anything waiting for the buyer's yes */}
          {toApprove.length > 0 && (
            <section className="mt-5 space-y-3">
              <h2 className="flex items-center gap-2 text-lg font-semibold">
                <Icon name="alert" size={20} className="text-gold" /> For you to approve
              </h2>
              {toApprove.map((o) => (
                <Card key={o.id} className="border-2 border-gold/50 p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold leading-tight">{o.label}</p>
                      {o.note && <p className="mt-1 text-sm text-muted">{o.note}</p>}
                    </div>
                    <p className="shrink-0 font-[family-name:var(--font-display)] text-2xl font-semibold">
                      {o.amount != null ? short(o.amount) : "—"}
                    </p>
                  </div>
                  {o.amount != null ? (
                    <div className="mt-4 grid grid-cols-2 gap-3">
                      <Button tone="primary" icon="check" disabled={busy === o.id} onClick={() => answer(o, true)}>
                        Agree
                      </Button>
                      <Button tone="soft" disabled={busy === o.id} onClick={() => answer(o, false)}>
                        Not now
                      </Button>
                    </div>
                  ) : (
                    <p className="mt-3 flex items-center gap-2 text-sm text-muted">
                      <Icon name="clock" size={16} /> Your advisor is confirming the price.
                    </p>
                  )}
                  <p className="mt-3 text-xs text-muted">You owe nothing until you agree. &ldquo;Not now&rdquo; is fine — your advisor will talk it through with you.</p>
                </Card>
              ))}
            </section>
          )}

          {/* 2. What's owed and paid */}
          {snap.total_due > 0 ? (
            <Card className="mt-5 flex items-center gap-5">
              <Ring value={paidPct} size={100} stroke={10} tone={owes ? "gold" : "leaf"}>
                <span className="text-lg font-bold">{Math.round(paidPct)}%</span>
                <span className="text-[11px] font-semibold uppercase text-muted">paid</span>
              </Ring>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-muted">{owes ? "Left to pay" : "All paid"}</p>
                <p className="font-[family-name:var(--font-display)] text-3xl font-semibold">{short(snap.total_outstanding)}</p>
                <p className="text-sm text-muted">
                  {short(snap.total_received)} paid of {short(snap.total_due)}
                </p>
              </div>
            </Card>
          ) : (
            toApprove.length === 0 && (
              <Card className="mt-5 flex items-center gap-4">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-leaf/10 text-leaf">
                  <Icon name="checkCircle" size={24} />
                </span>
                <div>
                  <p className="font-semibold">Nothing to pay us right now</p>
                  <p className="text-sm text-muted">If you use a paid service, you&apos;ll see the price here first.</p>
                </div>
              </Card>
            )
          )}

          {/* 3. Where to pay — only when something is owed or an account exists */}
          {(owes || snap.account?.account_number) && (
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
                  <p className="text-paper/80">Get a personal account number. Transfer from any bank app.</p>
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
                  <Button tone="gold" size="lg" block disabled={busy === "account"} onClick={openAccount}>
                    {busy === "account" ? "Opening…" : "Get my account number"}
                  </Button>
                </div>
              ) : (
                <p className="mt-3 text-paper/80">Online payment isn&apos;t switched on yet. Your advisor will tell you how to pay.</p>
              )}
              <p className="mt-3 flex items-center gap-2 text-xs text-paper/60">
                <Icon name="info" size={14} /> {PAYEE_NOTE}
              </p>
            </section>
          )}

          {/* 4. HomeOwners services on this file */}
          {services.length > 0 && (
            <section className="mt-6">
              <h2 className="text-lg font-semibold">Our help</h2>
              <div className="mt-3 space-y-3">
                {services.map((o) => (
                  <LineCard key={o.id} o={o} money={money} short={short} />
                ))}
              </div>
            </section>
          )}

          {/* 5. Lender fees: shown so the buyer can plan, paid elsewhere */}
          {lenderFees.length > 0 && (
            <section className="mt-6">
              <h2 className="text-lg font-semibold">Paid to your lender</h2>
              <p className="mt-1 text-sm text-muted">Plan for these. You pay them to the lender, valuer or lawyer — not to us.</p>
              <div className="mt-3 space-y-3">
                {lenderFees.map((o) => (
                  <LineCard key={o.id} o={o} money={money} short={short} />
                ))}
              </div>
            </section>
          )}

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

          <div className="mt-6 space-y-3">
            <LinkButton href="/pricing" tone="soft" icon="coins" block>
              See all our prices
            </LinkButton>
            <Explain q="Why does HomeOwners charge?">
              Checking what you can afford, matching loans and the papers checklist are free. We charge only when an advisor does real work for
              you — checking your papers, preparing your file, or getting it through the bank. You always see the price first.
            </Explain>
          </div>
        </>
      )}
    </div>
  );
}

function LineCard({ o, money, short }: { o: Line; money: (n: number) => string; short: (n: number) => string }) {
  const done = DONE.includes(o.status);
  const lender = o.kind !== "service" && !o.collectable;
  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${done ? "bg-leaf text-white" : "bg-paper-2 text-ink-soft"}`}>
            <Icon name={done ? "check" : lender ? "bank" : "coins"} size={20} />
          </span>
          <div>
            <p className="font-semibold leading-tight">{o.label}</p>
            {o.note && <p className="mt-1 text-sm text-muted">{o.note}</p>}
          </div>
        </div>
        <div className="shrink-0 text-right">
          <p className="font-semibold">{o.amount != null ? money(o.amount) : "TBC"}</p>
          {o.status === "waived" ? (
            <Pill tone="good">Free for you</Pill>
          ) : done ? (
            <Pill tone="good">Paid</Pill>
          ) : o.status === "declined" ? (
            <Pill tone="muted">Not taken</Pill>
          ) : lender ? (
            <Pill tone="muted">Pay lender</Pill>
          ) : o.amount_received > 0 ? (
            <Pill tone="warn">{short(o.amount_received)} in</Pill>
          ) : (
            <Pill tone="warn">To pay</Pill>
          )}
        </div>
      </div>
    </Card>
  );
}
