"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Icon, type IconName } from "@/components/ui/icons";
import { Button, ChoiceGrid, Explain, LinkButton, MoneyField, Pill, type Choice } from "@/components/ui/kit";
import { api } from "@/lib/api";
import { fetchHomeBudget, loadQuickAnswers, loanTypeLabel, saveQuickAnswers, type HomeBudget } from "@/lib/budget";
import { useCountry } from "@/lib/country";

type Answers = {
  monthly_net_income: number;
  employment_type: string;
  years_employed: number;
  employer_name: string;
  salary_months: number;
  nhf_contributor_months: number;
  nhf_answer: string;
  available_deposit: number;
  existing_debt_repayments: number;
  date_of_birth: string;
  state_of_residence: string;
  desired_property_price: number;
  preferred_tenor_years: number;
  willing_to_domicile_salary: boolean;
};

const blank: Answers = {
  monthly_net_income: 0,
  employment_type: "",
  years_employed: 0,
  employer_name: "",
  salary_months: 0,
  nhf_contributor_months: 0,
  nhf_answer: "",
  available_deposit: 0,
  existing_debt_repayments: 0,
  date_of_birth: "",
  state_of_residence: "",
  desired_property_price: 0,
  preferred_tenor_years: 0,
  willing_to_domicile_salary: true,
};

const jobTypes: Choice<string>[] = [
  { value: "salaried", label: "Private company", hint: "Monthly salary", icon: "briefcase" },
  { value: "civil_servant", label: "Government", hint: "Civil servant", icon: "bank" },
  { value: "self_employed", label: "My own business", hint: "Self-employed", icon: "trendUp" },
];

const tenure: Choice<number>[] = [
  { value: 0.25, label: "Under 6 months", icon: "clock" },
  { value: 0.75, label: "6–12 months", icon: "clock" },
  { value: 1.5, label: "1–2 years", icon: "calendar" },
  { value: 3, label: "3+ years", icon: "calendar" },
];

const salaryMonths: Choice<number>[] = [
  { value: 2, label: "Under 3 months", icon: "bank" },
  { value: 4, label: "3–5 months", icon: "bank" },
  { value: 6, label: "6–11 months", icon: "bank" },
  { value: 12, label: "12+ months", icon: "bank" },
];

const nhf: Choice<string>[] = [
  { value: "long", label: "Yes, 6+ months", hint: "Unlocks ~6% loans", icon: "checkCircle" },
  { value: "short", label: "Yes, under 6 months", icon: "clock" },
  { value: "no", label: "No", icon: "x" },
  { value: "unsure", label: "Not sure", hint: "Check your payslip", icon: "info" },
];

const nhfMonths: Record<string, number> = { long: 12, short: 3, no: 0, unsure: 0 };

const tenors: Choice<number>[] = [10, 15, 20, 25, 30].map((y) => ({ value: y, label: `${y} yrs` }));

type StepId = "income" | "job" | "tenure" | "salary" | "nhf" | "money" | "you" | "goal";

export default function AssessmentPage() {
  const router = useRouter();
  const { country, countryCode, short, symbol, money } = useCountry();
  const regions = country?.regions?.length ? country.regions : ["Other"];
  const isNG = countryCode === "NG";

  const [a, setA] = useState<Answers>(blank);
  const [stepIndex, setStepIndex] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [budget, setBudget] = useState<HomeBudget | null>(null);

  const steps: StepId[] = useMemo(
    () => ["income", "job", "tenure", "salary", ...(isNG ? (["nhf"] as StepId[]) : []), "money", "you", "goal"],
    [isNG],
  );
  const step = steps[Math.min(stepIndex, steps.length - 1)];

  // Start from earlier answers: the landing-page slider, then the last check.
  useEffect(() => {
    const quick = loadQuickAnswers();
    setA((prev) => ({
      ...prev,
      monthly_net_income: quick.monthly_income || prev.monthly_net_income,
      available_deposit: quick.savings || prev.available_deposit,
    }));
    api<{ assessment: { input_snapshot?: Partial<Answers> } }>("/api/v1/assessments/latest")
      .then((d) => {
        const s = d.assessment?.input_snapshot;
        if (!s) return;
        setA((prev) => {
          const merged = { ...prev };
          for (const [k, v] of Object.entries(s)) {
            const cur = (merged as Record<string, unknown>)[k];
            if (k in blank && v !== undefined && v !== null && v !== "" && v !== 0 && !cur) (merged as Record<string, unknown>)[k] = v;
          }
          if (s.nhf_contributor_months !== undefined) merged.nhf_answer = (s.nhf_contributor_months || 0) >= 6 ? "long" : (s.nhf_contributor_months || 0) > 0 ? "short" : "";
          return merged;
        });
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!a.state_of_residence && regions.length) setA((p) => ({ ...p, state_of_residence: regions.includes("Lagos") ? "Lagos" : regions[0] }));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fill a default once regions load
  }, [regions.join("|")]);

  function set<K extends keyof Answers>(k: K, v: Answers[K]) {
    setA((p) => ({ ...p, [k]: v }));
  }

  const age = useMemo(() => {
    if (!a.date_of_birth) return 0;
    const d = new Date(a.date_of_birth);
    if (Number.isNaN(d.getTime())) return 0;
    const now = new Date();
    let y = now.getFullYear() - d.getFullYear();
    if (now < new Date(now.getFullYear(), d.getMonth(), d.getDate())) y--;
    return y;
  }, [a.date_of_birth]);

  // On the last screen, size the target home from everything they told us.
  useEffect(() => {
    if (step !== "goal" || a.monthly_net_income <= 0) return;
    fetchHomeBudget({
      monthly_income: a.monthly_net_income,
      savings: a.available_deposit,
      existing_debt: a.existing_debt_repayments,
      age,
      nhf_months: a.nhf_contributor_months,
      nhf_known: isNG && a.nhf_answer !== "" && a.nhf_answer !== "unsure",
      country_code: countryCode,
    })
      .then((b) => {
        setBudget(b);
        setA((p) => ({
          ...p,
          desired_property_price: p.desired_property_price || b.best?.home_price || 0,
          preferred_tenor_years: p.preferred_tenor_years || b.best?.tenor_years || 20,
        }));
      })
      .catch(() => setBudget(null));
  }, [step, a.monthly_net_income, a.available_deposit, a.existing_debt_repayments, a.nhf_contributor_months, a.nhf_answer, age, isNG, countryCode]);

  const canContinue = (() => {
    switch (step) {
      case "income":
        return a.monthly_net_income > 0;
      case "job":
        return a.employment_type !== "";
      case "tenure":
        return a.years_employed > 0;
      case "salary":
        return a.salary_months > 0;
      case "nhf":
        return a.nhf_answer !== "";
      case "you":
        return age >= 18 && age <= 75 && a.state_of_residence !== "";
      case "goal":
        return a.desired_property_price > 0 && a.preferred_tenor_years > 0;
      default:
        return true;
    }
  })();

  async function finish() {
    setSaving(true);
    setError("");
    try {
      saveQuickAnswers({ monthly_income: a.monthly_net_income, savings: a.available_deposit });
      const created = await api<{ assessment: { id: string } }>("/api/v1/assessments", { method: "POST" });
      const id = created.assessment.id;
      const payload = {
        country_code: countryCode,
        date_of_birth: a.date_of_birth,
        state_of_residence: a.state_of_residence,
        residency_type: "resident",
        employment_type: a.employment_type,
        employer_name: a.employer_name.trim(),
        years_employed: a.years_employed,
        monthly_net_income: a.monthly_net_income,
        salary_months: a.salary_months,
        nhf_contributor_months: a.nhf_contributor_months,
        willing_to_domicile_salary: a.willing_to_domicile_salary,
        existing_debt_repayments: a.existing_debt_repayments,
        available_deposit: a.available_deposit,
        desired_property_price: a.desired_property_price,
        preferred_tenor_years: a.preferred_tenor_years,
      };
      await api(`/api/v1/assessments/${id}`, { method: "PATCH", body: JSON.stringify(payload) });
      const done = await api<{ assessment: { id: string } }>(`/api/v1/assessments/${id}/complete`, { method: "POST" });
      router.push(`/app/assessment/${done.assessment.id}/results`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save your answers. Try again.");
      setSaving(false);
    }
  }

  function next() {
    if (!canContinue) return;
    if (step === "goal") {
      finish();
      return;
    }
    setStepIndex((i) => Math.min(i + 1, steps.length - 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const pct = ((stepIndex + 1) / steps.length) * 100;

  // Self-employed buyers are not served by automated checks yet: say so kindly and offer what does work.
  if (step === "tenure" && a.employment_type === "self_employed") {
    return (
      <Frame pct={pct} onBack={() => setStepIndex((i) => i - 1)}>
        <Screen icon="trendUp" title="Business owners: coming soon" sub="Our quick check works with a monthly salary for now. You can still explore.">
          <div className="grid gap-3">
            <LinkButton href="/calculator" tone="ghost" size="lg" icon="calculator" block>
              Try the calculator
            </LinkButton>
            <LinkButton href="/mortgages" tone="ghost" size="lg" icon="bank" block>
              See loan options
            </LinkButton>
            <Button tone="soft" size="lg" block onClick={() => set("employment_type", "")}>
              I&apos;m salaried — go back
            </Button>
          </div>
        </Screen>
      </Frame>
    );
  }

  return (
    <Frame pct={pct} onBack={stepIndex > 0 ? () => setStepIndex((i) => i - 1) : undefined} count={`${stepIndex + 1} of ${steps.length}`}>
      {step === "income" && (
        <Screen icon="wallet" title="What lands in your account each month?" sub="Your take-home pay, after tax and pension.">
          <MoneyField value={a.monthly_net_income} onChange={(v) => set("monthly_net_income", v)} symbol={symbol} min={50_000} max={5_000_000} step={25_000} presets={[300_000, 500_000, 750_000, 1_000_000, 1_500_000]} format={short} />
        </Screen>
      )}

      {step === "job" && (
        <Screen icon="briefcase" title="Where does your salary come from?">
          <ChoiceGrid columns={1} options={jobTypes} value={a.employment_type} onChange={(v) => set("employment_type", v)} />
        </Screen>
      )}

      {step === "tenure" && (
        <Screen icon="calendar" title="How long have you been in this job?">
          <ChoiceGrid options={tenure} value={a.years_employed} onChange={(v) => set("years_employed", v)} />
          <label className="mt-6 block">
            <span className="mb-1.5 block text-sm font-semibold text-ink-soft">Company name (optional)</span>
            <input
              value={a.employer_name}
              onChange={(e) => set("employer_name", e.target.value)}
              placeholder="e.g. Flutterwave"
              className="min-h-14 w-full rounded-2xl border-2 border-[color:var(--line)] bg-white px-4 text-base outline-none focus:border-leaf"
            />
          </label>
        </Screen>
      )}

      {step === "salary" && (
        <Screen icon="bank" title="How long has your salary gone into the same bank account?" sub="Lenders look for about 6 months.">
          <ChoiceGrid options={salaryMonths} value={a.salary_months} onChange={(v) => set("salary_months", v)} />
        </Screen>
      )}

      {step === "nhf" && (
        <Screen icon="home" title="Do you pay into NHF?" sub="It's 2.5% of basic salary, often shown on your payslip.">
          <ChoiceGrid
            options={nhf}
            value={a.nhf_answer}
            onChange={(v) => {
              set("nhf_answer", v);
              set("nhf_contributor_months", nhfMonths[v]);
            }}
          />
          <div className="mt-5">
            <Explain q="Why does NHF matter?">
              The National Housing Fund lends to contributors at about 6% a year — far below bank rates of 18–25%. Six months of contributions makes you eligible.
            </Explain>
          </div>
        </Screen>
      )}

      {step === "money" && (
        <Screen icon="piggy" title="Your money today" sub="Rough numbers are fine.">
          <MoneyField label="Saved for a deposit" value={a.available_deposit} onChange={(v) => set("available_deposit", v)} symbol={symbol} max={30_000_000} step={250_000} presets={[0, 1_000_000, 3_000_000, 5_000_000]} format={(n) => (n ? short(n) : "None yet")} />
          <div className="mt-8">
            <MoneyField label="Other loan repayments per month" value={a.existing_debt_repayments} onChange={(v) => set("existing_debt_repayments", v)} symbol={symbol} max={1_000_000} step={10_000} presets={[0, 50_000, 100_000, 200_000]} format={(n) => (n ? short(n) : "None")} />
          </div>
        </Screen>
      )}

      {step === "you" && (
        <Screen icon="user" title="A little about you" sub="Your age sets how many years you can repay.">
          <label className="block">
            <span className="mb-1.5 block text-sm font-semibold text-ink-soft">Date of birth</span>
            <input
              type="date"
              value={a.date_of_birth}
              max={new Date(Date.now() - 18 * 365.25 * 864e5).toISOString().slice(0, 10)}
              onChange={(e) => set("date_of_birth", e.target.value)}
              className="min-h-14 w-full rounded-2xl border-2 border-[color:var(--line)] bg-white px-4 text-base outline-none focus:border-leaf"
            />
            {age > 0 && <span className="mt-1.5 block text-sm font-semibold text-leaf">{age} years old</span>}
          </label>
          <label className="mt-6 block">
            <span className="mb-1.5 block text-sm font-semibold text-ink-soft">{country?.region_label || "State"} you live in</span>
            <span className="flex items-center gap-3 rounded-2xl border-2 border-[color:var(--line)] bg-white px-4 focus-within:border-leaf">
              <Icon name="map" className="text-muted" />
              <select value={a.state_of_residence} onChange={(e) => set("state_of_residence", e.target.value)} className="min-h-14 w-full bg-transparent text-base outline-none">
                {regions.map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </select>
            </span>
          </label>
        </Screen>
      )}

      {step === "goal" && (
        <Screen icon="key" title="Your target home" sub="We set this from your budget. Change it if you like.">
          {budget?.best && (
            <div className="mb-6 flex items-center gap-3 rounded-2xl bg-leaf/10 p-4">
              <Icon name="sparkle" className="text-leaf" />
              <p className="text-sm">
                Your salary could support up to <strong>{short(budget.best.home_price)}</strong> with a {loanTypeLabel(budget.best.mortgage_type)} loan.
              </p>
            </div>
          )}
          <MoneyField label="Home price" value={a.desired_property_price} onChange={(v) => set("desired_property_price", v)} symbol={symbol} min={5_000_000} max={Math.max(150_000_000, a.desired_property_price)} step={1_000_000} presets={budget?.best ? [budget.best.home_price, Math.round(budget.best.home_price * 0.75 / 1e6) * 1e6] : []} format={short} />
          <p className="mb-2 mt-8 text-sm font-semibold text-ink-soft">Years to pay back</p>
          <ChoiceGrid columns={3} options={tenors} value={a.preferred_tenor_years} onChange={(v) => set("preferred_tenor_years", v)} />
          <button
            type="button"
            onClick={() => set("willing_to_domicile_salary", !a.willing_to_domicile_salary)}
            className="mt-6 flex w-full items-center gap-3 rounded-2xl border-2 border-[color:var(--line)] bg-white p-4 text-left"
            aria-pressed={a.willing_to_domicile_salary}
          >
            <span className={`flex h-7 w-12 shrink-0 items-center rounded-full p-1 transition ${a.willing_to_domicile_salary ? "bg-leaf" : "bg-paper-2"}`}>
              <span className={`h-5 w-5 rounded-full bg-white shadow transition ${a.willing_to_domicile_salary ? "translate-x-5" : ""}`} />
            </span>
            <span className="text-sm">
              <strong className="block">I can move my salary to the lender&apos;s bank</strong>
              <span className="text-muted">Most lenders ask for this</span>
            </span>
          </button>
          {a.desired_property_price > 0 && (
            <p className="mt-4 text-center text-sm text-muted">
              Deposit you&apos;d need is often 10–25% · {money(a.desired_property_price * 0.1)} to {money(a.desired_property_price * 0.25)}
            </p>
          )}
        </Screen>
      )}

      {error && (
        <p role="alert" className="mt-6 rounded-2xl bg-[color:var(--danger)]/10 px-4 py-3 text-sm font-medium text-[color:var(--danger)]">
          {error}
        </p>
      )}

      <div className="sticky bottom-0 -mx-5 mt-8 border-t border-[color:var(--line)] bg-paper/95 px-5 py-4 backdrop-blur md:static md:mx-0 md:border-0 md:bg-transparent md:p-0">
        <Button size="lg" block disabled={!canContinue || saving} onClick={next} iconRight={step === "goal" ? "sparkle" : "arrowRight"}>
          {saving ? "Finding your matches…" : step === "goal" ? "See my matches" : "Continue"}
        </Button>
        {step === "goal" && (
          <p className="mt-2 text-center text-xs text-muted">
            <Pill tone="muted" icon="shield">
              Not a loan approval
            </Pill>
          </p>
        )}
      </div>
    </Frame>
  );
}

function Frame({ pct, onBack, count, children }: { pct: number; onBack?: () => void; count?: string; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-lg px-5 pb-6 pt-5">
      <div className="flex items-center gap-3">
        {onBack ? (
          <button type="button" onClick={onBack} aria-label="Back" className="flex h-11 w-11 items-center justify-center rounded-full bg-white shadow-sm">
            <Icon name="arrowLeft" />
          </button>
        ) : (
          <Link href="/app" aria-label="Close" className="flex h-11 w-11 items-center justify-center rounded-full bg-white shadow-sm">
            <Icon name="x" />
          </Link>
        )}
        <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-paper-2">
          <div className="h-full rounded-full bg-leaf transition-[width] duration-500" style={{ width: `${pct}%` }} />
        </div>
        {count && <span className="w-12 text-right text-xs font-semibold text-muted">{count}</span>}
      </div>
      <div key={pct} className="animate-[popIn_0.35s_ease_both]">
        {children}
      </div>
    </div>
  );
}

function Screen({ icon, title, sub, children }: { icon: IconName; title: string; sub?: string; children: ReactNode }) {
  return (
    <section className="mt-8">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-leaf text-white">
        <Icon name={icon} size={28} />
      </span>
      <h1 className="mt-5 font-[family-name:var(--font-display)] text-[1.9rem] font-semibold leading-tight">{title}</h1>
      {sub && <p className="mt-2 text-ink-soft">{sub}</p>}
      <div className="mt-7">{children}</div>
    </section>
  );
}
