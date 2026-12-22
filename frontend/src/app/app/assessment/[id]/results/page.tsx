"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Icon } from "@/components/ui/icons";
import { Button, Card, IconBadge, LinkButton, Pill, ProgressBar, Ring } from "@/components/ui/kit";
import { api } from "@/lib/api";
import { useCountry } from "@/lib/country";
import { outcomeBadge, readinessParts, scoreWord } from "@/lib/outcomes";
import { formatRate } from "@/lib/rates";

type Result = {
  product_id: string;
  product_name: string;
  lender_name: string;
  outcome: string;
  explanation: string;
  estimated_monthly_repayment: number | null;
  interest_rate: number | null;
  interest_rate_min: number | null;
  interest_rate_max: number | null;
  interest_rate_type: string;
  min_equity_pct: number | null;
  verification_status: string;
  last_verified_at: string | null;
};

type Assessment = {
  id: string;
  status: string;
  results?: Result[];
  readiness?: {
    total: number;
    narrative: string;
    components: { key: string; label: string; score: number; max: number; note: string }[];
  };
  best_fit_product_id?: string;
  best_fit_why?: string;
  input_snapshot?: { desired_property_price?: number; available_deposit?: number };
};

export default function ResultsPage() {
  const { money, short } = useCountry();
  const { id } = useParams<{ id: string }>();
  const [assessment, setAssessment] = useState<Assessment | null>(null);
  const [error, setError] = useState("");
  const [chosen, setChosen] = useState("");
  const [busy, setBusy] = useState("");
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    api<{ assessment: Assessment }>(`/api/v1/assessments/${id}`)
      .then((d) => setAssessment(d.assessment))
      .catch((e) => setError(e.message));
    api<{ application: { preferred_product_id?: string } }>("/api/v1/applications/me")
      .then((d) => setChosen(d.application.preferred_product_id || ""))
      .catch(() => undefined);
  }, [id]);

  const results = useMemo(() => assessment?.results || [], [assessment]);
  const fits = results.filter((r) => outcomeBadge(r.outcome).fits);
  const notYet = results.filter((r) => !outcomeBadge(r.outcome).fits);
  const best = results.find((r) => r.product_id === assessment?.best_fit_product_id) || fits[0];
  const others = fits.filter((r) => r.product_id !== best?.product_id);
  const readiness = assessment?.readiness;

  async function choose(productId: string) {
    setBusy(productId);
    setError("");
    try {
      await api("/api/v1/applications/me/product", { method: "PATCH", body: JSON.stringify({ product_id: productId }) });
      setChosen(productId);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save your choice.");
    } finally {
      setBusy("");
    }
  }

  if (!assessment && !error) {
    return <p className="px-5 py-16 text-center text-muted">Finding your matches…</p>;
  }

  return (
    <div className="mx-auto max-w-2xl px-5 pb-28 pt-5">
      <Link href="/app" className="inline-flex items-center gap-1 text-sm font-semibold text-leaf">
        <Icon name="arrowLeft" size={16} /> My plan
      </Link>

      {/* Verdict */}
      <section className="mt-4 overflow-hidden rounded-[2rem] bg-ink p-6 text-paper">
        <div className="flex items-center gap-5">
          {readiness && (
            <Ring value={readiness.total} size={108} stroke={11} tone="white">
              <span className="font-[family-name:var(--font-display)] text-3xl font-semibold">{readiness.total}</span>
              <span className="text-[11px] font-semibold uppercase tracking-wide text-paper/60">of 100</span>
            </Ring>
          )}
          <div>
            <p className="text-sm font-semibold text-gold">{readiness ? `Readiness: ${scoreWord(readiness.total)}` : "Your results"}</p>
            <h1 className="mt-1 font-[family-name:var(--font-display)] text-2xl font-semibold leading-tight md:text-3xl">
              {fits.length > 0 ? `${fits.length} home loan${fits.length === 1 ? "" : "s"} could fit you` : "Not yet — but you can get there"}
            </h1>
          </div>
        </div>
        <p className="mt-4 flex items-center gap-2 text-xs text-paper/60">
          <Icon name="shield" size={14} /> Based on what you told us. Only a lender can approve a loan.
        </p>
      </section>

      {error && (
        <p role="alert" className="mt-4 rounded-2xl bg-[color:var(--danger)]/10 px-4 py-3 text-sm font-medium text-[color:var(--danger)]">
          {error}
        </p>
      )}

      {/* Best match */}
      {best && (
        <section className="mt-6">
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <Icon name="sparkle" className="text-gold" /> Your best match
          </h2>
          <Card className="mt-3 border-2 border-leaf/30">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-muted">{best.lender_name}</p>
                <p className="mt-0.5 text-lg font-semibold leading-tight">{best.product_name}</p>
              </div>
              <Pill tone={outcomeBadge(best.outcome).tone} icon={outcomeBadge(best.outcome).icon}>
                {outcomeBadge(best.outcome).label}
              </Pill>
            </div>
            <div className="mt-5 grid grid-cols-3 gap-2 text-center">
              <Fact icon="calendar" label="Per month" value={short(best.estimated_monthly_repayment)} />
              <Fact icon="trendUp" label="Rate" value={formatRate(best)} />
              <Fact icon="piggy" label="Deposit" value={best.min_equity_pct != null ? `${best.min_equity_pct}%` : "—"} />
            </div>
            {assessment?.best_fit_why && <p className="mt-4 text-sm text-ink-soft">{assessment.best_fit_why}</p>}
            <div className="mt-5">
              {chosen === best.product_id ? (
                <LinkButton href="/app/documents" size="lg" block iconRight="arrowRight">
                  Chosen · Next: upload papers
                </LinkButton>
              ) : (
                <Button size="lg" block icon="check" disabled={busy === best.product_id} onClick={() => choose(best.product_id)}>
                  {busy === best.product_id ? "Saving…" : "Choose this loan"}
                </Button>
              )}
              <Link href={`/mortgages/${best.product_id}`} className="mt-3 block text-center text-sm font-semibold text-leaf">
                See full details
              </Link>
            </div>
          </Card>
        </section>
      )}

      {/* Other fits */}
      {others.length > 0 && (
        <section className="mt-8">
          <h2 className="text-lg font-semibold">Other options</h2>
          <div className="mt-3 space-y-3">
            {others.map((r) => (
              <OptionRow key={r.product_id} r={r} money={short} chosen={chosen === r.product_id} busy={busy === r.product_id} onChoose={() => choose(r.product_id)} />
            ))}
          </div>
        </section>
      )}

      {/* Score breakdown */}
      {readiness && (
        <section className="mt-8">
          <h2 className="text-lg font-semibold">What lenders will look at</h2>
          <Card className="mt-3 divide-y divide-[color:var(--line)] py-1">
            {readiness.components.map((c) => {
              const part = readinessParts[c.key] || { label: c.label, icon: "info" as const, tip: c.note };
              const ratio = c.max ? c.score / c.max : 0;
              return (
                <div key={c.key} className="flex items-center gap-3 py-3">
                  <IconBadge name={part.icon} tone={ratio >= 0.7 ? "leaf" : ratio >= 0.4 ? "gold" : "danger"} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-semibold">{part.label}</span>
                      <span className="text-sm font-semibold text-muted">
                        {c.score}/{c.max}
                      </span>
                    </div>
                    <ProgressBar value={ratio * 100} tone={ratio >= 0.7 ? "leaf" : "gold"} className="mt-1.5" />
                    {ratio < 0.7 && <p className="mt-1.5 text-xs text-muted">{part.tip}</p>}
                  </div>
                </div>
              );
            })}
          </Card>
        </section>
      )}

      {/* Not yet */}
      {notYet.length > 0 && (
        <section className="mt-8">
          <button type="button" onClick={() => setShowAll((v) => !v)} className="flex w-full items-center justify-between rounded-2xl bg-white px-4 py-4 font-semibold">
            <span className="flex items-center gap-2">
              <Icon name="lock" className="text-muted" /> Not a fit yet ({notYet.length})
            </span>
            <Icon name="chevronDown" className={`transition ${showAll ? "rotate-180" : ""}`} />
          </button>
          {showAll && (
            <div className="mt-3 space-y-3">
              {notYet.map((r) => (
                <OptionRow key={r.product_id} r={r} money={short} />
              ))}
            </div>
          )}
        </section>
      )}

      {fits.length === 0 && (
        <Card className="mt-6">
          <h2 className="font-semibold">How to get closer</h2>
          <ul className="mt-3 space-y-3 text-sm">
            <li className="flex gap-3">
              <IconBadge name="bank" size="sm" /> Keep your salary in one account for 6+ months.
            </li>
            <li className="flex gap-3">
              <IconBadge name="home" size="sm" /> Join NHF through your employer — it opens 6% loans.
            </li>
            <li className="flex gap-3">
              <IconBadge name="piggy" size="sm" /> Save a little each month toward a 10–20% deposit.
            </li>
          </ul>
          <LinkButton href="/app/assessment" tone="soft" className="mt-5" icon="pencil">
            Update my answers
          </LinkButton>
        </Card>
      )}

      {assessment?.input_snapshot?.desired_property_price ? (
        <p className="mt-8 text-center text-xs text-muted">
          Checked for a {money(assessment.input_snapshot.desired_property_price)} home. Repayments are estimates.
        </p>
      ) : null}
    </div>
  );
}

function Fact({ icon, label, value }: { icon: "calendar" | "trendUp" | "piggy"; label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-paper px-2 py-3">
      <Icon name={icon} size={18} className="mx-auto text-leaf" />
      <p className="mt-1 text-base font-bold leading-none">{value}</p>
      <p className="mt-1 text-[11px] font-semibold uppercase tracking-wide text-muted">{label}</p>
    </div>
  );
}

function OptionRow({
  r,
  money,
  chosen,
  busy,
  onChoose,
}: {
  r: Result;
  money: (n: number | null | undefined) => string;
  chosen?: boolean;
  busy?: boolean;
  onChoose?: () => void;
}) {
  const b = outcomeBadge(r.outcome);
  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-3">
        <Link href={`/mortgages/${r.product_id}`} className="min-w-0">
          <p className="text-xs font-semibold text-muted">{r.lender_name}</p>
          <p className="font-semibold leading-tight">{r.product_name}</p>
        </Link>
        <Pill tone={b.tone} icon={b.icon}>
          {b.label}
        </Pill>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-soft">
        <span>
          <strong>{money(r.estimated_monthly_repayment)}</strong>/mth
        </span>
        <span>{formatRate(r)}</span>
        {r.min_equity_pct != null && <span>{r.min_equity_pct}% deposit</span>}
      </div>
      {!b.fits && <p className="mt-2 text-xs text-muted">{r.explanation}</p>}
      {onChoose && (
        <div className="mt-3">
          {chosen ? (
            <Pill tone="good" icon="check">
              Chosen
            </Pill>
          ) : (
            <Button tone="ghost" disabled={busy} onClick={onChoose}>
              {busy ? "Saving…" : "Choose this"}
            </Button>
          )}
        </div>
      )}
    </Card>
  );
}
