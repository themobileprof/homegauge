"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Icon } from "@/components/ui/icons";
import { Button, Card, IconBadge, JourneyPath, LinkButton, Pill, ProgressBar, Ring, type PathStep } from "@/components/ui/kit";
import { api } from "@/lib/api";
import type { DocItem, Note } from "@/lib/advisor-file";
import { monthsLabel } from "@/lib/budget";
import { useCountry } from "@/lib/country";
import { BUYER_PATH, buyerNextStep, deriveJourney, readinessCostsFromProduct, type FundingSnapshot } from "@/lib/journey";
import { scoreWord } from "@/lib/outcomes";

type Assessment = {
  id: string;
  status: string;
  results?: { product_id: string; outcome: string; product_name: string; lender_name: string; estimated_monthly_repayment: number | null }[];
  readiness?: { total: number };
  best_fit_product_id?: string;
  input_snapshot?: { desired_property_price?: number; available_deposit?: number; monthly_net_income?: number };
};

type Application = {
  id: string;
  status: string;
  next_action_text: string;
  preferred_product_id?: string;
  preferred_product_name?: string;
  lender_name?: string;
  assigned_advisor_name?: string;
  assigned_advisor_email?: string;
};

type ProductFees = {
  processing_fee?: number | null;
  valuation_fee?: number | null;
  legal_fee?: number | null;
  min_equity_pct?: number | null;
};

export default function AppHome() {
  const { money, short } = useCountry();
  const [assessment, setAssessment] = useState<Assessment | null>(null);
  const [app, setApp] = useState<Application | null>(null);
  const [docs, setDocs] = useState<DocItem[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [fees, setFees] = useState<ProductFees | null>(null);
  const [funding, setFunding] = useState<FundingSnapshot | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [advisorAsked, setAdvisorAsked] = useState(false);

  useEffect(() => {
    Promise.all([
      api<{ assessment: Assessment }>("/api/v1/assessments/latest")
        .then((d) => d.assessment)
        .catch(() => null),
      api<{ application: Application; documents: DocItem[]; notes: Note[] }>("/api/v1/applications/me").catch(() => null),
      api<FundingSnapshot>("/api/v1/applications/me/funding").catch(() => null),
    ])
      .then(([a, file, fund]) => {
        setAssessment(a);
        setApp(file?.application || null);
        setDocs(file?.documents || []);
        setNotes(file?.notes || []);
        setFunding(fund);
        const pid = file?.application?.preferred_product_id;
        if (pid) {
          return api<{ product: ProductFees }>(`/api/v1/mortgage-products/${pid}`)
            .then((d) => setFees(d.product))
            .catch(() => setFees(null));
        }
      })
      .finally(() => setLoaded(true));
  }, []);

  const completed = assessment?.status === "completed";
  const fitCount = (assessment?.results || []).filter((r) => r.outcome === "likely_eligible" || r.outcome === "potentially_eligible").length;
  const required = docs.filter((d) => d.required);
  const accepted = required.filter((d) => d.status === "accepted").length;
  const uploaded = required.filter((d) => d.status !== "not_started").length;
  const sentBack = docs.filter((d) => d.status === "requires_replacement" || d.status === "rejected");

  const journeyInput = {
    assessmentCompleted: completed,
    hasLikelyProduct: fitCount > 0,
    preferredProductId: app?.preferred_product_id,
    requiredDocs: required.length,
    acceptedRequiredDocs: accepted,
    sentBackDocs: sentBack.length,
    caseStatus: app?.status,
    fundingSettled: Boolean(funding?.all_settled),
    fundingEnabled: Boolean(funding?.enabled),
    chargesAwaiting: funding?.awaiting_agreement ?? 0,
    fundingOutstanding: funding?.total_outstanding ?? 0,
  };
  const journey = deriveJourney(journeyInput);
  const next = buyerNextStep({ ...journeyInput, assessmentId: assessment?.id, lenderName: app?.lender_name, uploadedRequiredDocs: uploaded });

  const path: PathStep[] = journey.phases.map((p) => ({ id: p.id, title: BUYER_PATH[p.id].title, icon: BUYER_PATH[p.id].icon, state: p.state }));

  const price = assessment?.input_snapshot?.desired_property_price || 0;
  const saved = assessment?.input_snapshot?.available_deposit || 0;
  const income = assessment?.input_snapshot?.monthly_net_income || 0;
  const equityPct = fees?.min_equity_pct ?? 10;
  const depositNeeded = price * (equityPct / 100);
  const savedPct = depositNeeded > 0 ? (saved / depositNeeded) * 100 : 0;
  const gap = Math.max(0, depositNeeded - saved);
  const monthsToSave = gap > 0 && income > 0 ? Math.ceil(gap / (income * 0.2)) : 0;
  const chosenResult = (assessment?.results || []).find((r) => r.product_id === (app?.preferred_product_id || assessment?.best_fit_product_id));
  const costs = useMemo(() => (fees ? readinessCostsFromProduct(fees).filter((c) => c.amount != null) : []), [fees]);
  const advisor = app?.assigned_advisor_name || app?.assigned_advisor_email;

  if (!loaded) {
    return (
      <div className="mx-auto max-w-2xl space-y-4 px-5 pt-6">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-32 animate-pulse rounded-3xl bg-white/70" />
        ))}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-5 pb-28 pt-5">
      <h1 className="font-[family-name:var(--font-display)] text-3xl font-semibold">My home plan</h1>

      <Card className="mt-5 px-3 py-5">
        <JourneyPath steps={path} />
      </Card>

      {/* The one next step. */}
      <section className="mt-4 rounded-[2rem] bg-ink p-6 text-paper">
        <div className="flex items-start gap-4">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gold text-ink">
            <Icon name={next.icon} size={28} />
          </span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-gold">Next step</p>
            <h2 className="mt-1 font-[family-name:var(--font-display)] text-2xl font-semibold leading-tight">{next.title}</h2>
            <p className="mt-1 text-paper/75">{next.sub}</p>
          </div>
        </div>
        {next.href && next.cta && (
          <LinkButton href={next.href} tone="gold" size="lg" block iconRight="arrowRight" className="mt-5">
            {next.cta}
          </LinkButton>
        )}
      </section>

      {sentBack.length > 0 && (
        <Card className="mt-4 border-[color:var(--danger)]/30">
          <p className="flex items-center gap-2 font-semibold text-[color:var(--danger)]">
            <Icon name="alert" size={18} /> Needs a new copy
          </p>
          <ul className="mt-2 space-y-1 text-sm">
            {sentBack.map((d) => (
              <li key={d.document_type_code}>
                <strong>{d.label}</strong>
                {d.review_notes ? <span className="text-muted"> — {d.review_notes}</span> : null}
              </li>
            ))}
          </ul>
        </Card>
      )}

      {completed && (
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {/* Home */}
          <Card>
            <div className="flex items-center justify-between">
              <IconBadge name="home" />
              {assessment?.readiness && <Pill tone="good">Readiness {assessment.readiness.total} · {scoreWord(assessment.readiness.total)}</Pill>}
            </div>
            <p className="mt-4 text-sm font-semibold text-muted">Target home</p>
            <p className="font-[family-name:var(--font-display)] text-3xl font-semibold">{short(price)}</p>
            {chosenResult?.estimated_monthly_repayment != null && (
              <p className="mt-1 text-sm text-ink-soft">
                About <strong>{short(chosenResult.estimated_monthly_repayment)}</strong> a month
              </p>
            )}
            {app?.preferred_product_name ? (
              <p className="mt-3 flex items-center gap-1.5 text-sm text-muted">
                <Icon name="bank" size={16} /> {app.preferred_product_name}
              </p>
            ) : (
              <Link href={`/app/assessment/${assessment?.id}/results`} className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-leaf">
                Pick a loan <Icon name="chevronRight" size={16} />
              </Link>
            )}
          </Card>

          {/* Deposit */}
          <Card>
            <div className="flex items-center gap-4">
              <Ring value={savedPct} size={92} stroke={10} tone={savedPct >= 100 ? "leaf" : "gold"}>
                <Icon name="piggy" size={22} className="text-ink-soft" />
                <span className="text-sm font-bold">{Math.min(100, Math.round(savedPct))}%</span>
              </Ring>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-muted">Deposit</p>
                <p className="font-[family-name:var(--font-display)] text-2xl font-semibold">
                  {short(saved)} <span className="text-base text-muted">/ {short(depositNeeded)}</span>
                </p>
                <p className="text-xs text-muted">{equityPct}% of the home price</p>
              </div>
            </div>
            <p className="mt-4 rounded-2xl bg-paper px-3 py-2.5 text-sm">
              {gap > 0 ? (
                <>
                  <strong>{short(gap)}</strong> to go{monthsToSave ? ` · about ${monthsLabel(monthsToSave)} saving ${short(income * 0.2)}/month` : ""}
                </>
              ) : (
                <span className="flex items-center gap-1.5 font-semibold text-leaf">
                  <Icon name="checkCircle" size={16} /> Deposit covered
                </span>
              )}
            </p>
          </Card>

          {/* Papers */}
          {app?.preferred_product_id && required.length > 0 && (
            <Card>
              <div className="flex items-center justify-between">
                <IconBadge name="doc" />
                <span className="font-[family-name:var(--font-display)] text-2xl font-semibold">
                  {accepted}/{required.length}
                </span>
              </div>
              <p className="mt-4 font-semibold">Papers approved</p>
              <ProgressBar value={(accepted / required.length) * 100} className="mt-2" />
              <p className="mt-2 text-xs text-muted">{uploaded} uploaded · {accepted} checked</p>
              <LinkButton href="/app/documents" tone="soft" className="mt-4" block>
                Open checklist
              </LinkButton>
            </Card>
          )}

          {/* Advisor */}
          <Card>
            <IconBadge name="user" tone={advisor ? "leaf" : "gold"} />
            <p className="mt-4 font-semibold">{advisor ? "Your advisor" : "Want a human to help?"}</p>
            <p className="mt-1 text-sm text-muted">{advisor || "A HomeOwners advisor checks your papers and takes your file to the bank."}</p>
            {!advisor &&
              (advisorAsked ? (
                <p className="mt-4 flex items-center gap-1.5 text-sm font-semibold text-leaf">
                  <Icon name="checkCircle" size={16} /> Request sent
                </p>
              ) : (
                <Button
                  tone="ghost"
                  className="mt-4"
                  block
                  icon="chat"
                  onClick={() =>
                    api("/api/v1/applications/request-advisor", { method: "POST" })
                      .then(() => setAdvisorAsked(true))
                      .catch(() => setAdvisorAsked(false))
                  }
                >
                  Ask for an advisor
                </Button>
              ))}
          </Card>
        </div>
      )}

      {costs.length > 0 && (
        <Card className="mt-4">
          <p className="flex items-center gap-2 font-semibold">
            <Icon name="coins" className="text-gold" /> Lender fees to plan for
          </p>
          <p className="mt-1 text-xs text-muted">Paid to your lender, valuer and lawyer — not to HomeOwners.</p>
          <ul className="mt-3 divide-y divide-[color:var(--line)] text-sm">
            {costs.map((c) => (
              <li key={c.key} className="flex justify-between gap-3 py-2.5">
                <span>{c.label}</span>
                <strong>{money(c.amount)}</strong>
              </li>
            ))}
          </ul>
          <LinkButton href="/app/funding" tone="soft" className="mt-3" block>
            All my fees
          </LinkButton>
        </Card>
      )}

      {notes.length > 0 && (
        <Card className="mt-4">
          <p className="flex items-center gap-2 font-semibold">
            <Icon name="chat" className="text-leaf" /> Messages
          </p>
          <ul className="mt-3 space-y-3">
            {notes.slice(0, 3).map((n) => (
              <li key={n.id} className="rounded-2xl bg-paper px-4 py-3 text-sm">
                <p>{n.body}</p>
                <p className="mt-1 text-xs text-muted">{new Date(n.created_at).toLocaleDateString("en-NG", { day: "numeric", month: "short" })}</p>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {completed && (
        <div className="mt-6 grid grid-cols-2 gap-3">
          <LinkButton href="/app/assessment" tone="ghost" icon="pencil">
            Update answers
          </LinkButton>
          <LinkButton href="/learn" tone="ghost" icon="book">
            Learn basics
          </LinkButton>
        </div>
      )}

      {!completed && (
        <div className="mt-6 grid gap-3">
          {[
            { icon: "wallet" as const, t: "Your salary sets your budget", s: "Most lenders cap repayments near a third of take-home pay." },
            { icon: "piggy" as const, t: "You'll need a deposit", s: "Usually 10–25% of the home price." },
            { icon: "home" as const, t: "NHF can cut your rate", s: "About 6% a year if you contribute for 6+ months." },
          ].map((x) => (
            <Card key={x.t} className="flex items-center gap-4 p-4">
              <IconBadge name={x.icon} />
              <div>
                <p className="font-semibold">{x.t}</p>
                <p className="text-sm text-muted">{x.s}</p>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
