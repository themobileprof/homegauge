"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/ui/icons";
import { LinkButton, MoneyField, Pill } from "@/components/ui/kit";
import { fetchHomeBudget, loanTypeLabel, monthsLabel, saveQuickAnswers, type HomeBudget } from "@/lib/budget";
import { useCountry } from "@/lib/country";

const PRESETS = [500_000, 750_000, 1_000_000, 1_500_000, 2_500_000];

/** The landing-page hook: slide your salary, see the home it could buy. */
export function BudgetHero() {
  const { short, symbol, countryCode } = useCountry();
  const [income, setIncome] = useState(750_000);
  const [savings, setSavings] = useState(0);
  const [budget, setBudget] = useState<HomeBudget | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (income <= 0) {
      setBudget(null);
      return;
    }
    setLoading(true);
    const t = setTimeout(() => {
      fetchHomeBudget({ monthly_income: income, savings, country_code: countryCode })
        .then(setBudget)
        .catch(() => setBudget(null))
        .finally(() => setLoading(false));
      saveQuickAnswers({ monthly_income: income, savings });
    }, 250);
    return () => clearTimeout(t);
  }, [income, savings, countryCode]);

  const best = budget?.best;
  // If the top plan relies on NHF, also show the best plan that doesn't.
  const needsNHF = best?.reason_code === "nhf_check";
  const withoutNHF = needsNHF ? budget?.options.find((o) => o.status !== "not_yet" && o.reason_code !== "nhf_check") : undefined;

  return (
    <div className="rounded-[2rem] bg-ink p-5 text-paper shadow-[0_30px_80px_-30px_rgba(12,31,23,0.7)] md:p-7">
      <div className="flex items-center gap-2 text-sm font-semibold text-gold">
        <Icon name="calculator" size={18} />
        Try it — no sign-up
      </div>
      <div className="mt-4">
        <MoneyField
          dark
          label="My monthly take-home pay"
          value={income}
          onChange={setIncome}
          symbol={symbol}
          min={100_000}
          max={5_000_000}
          step={50_000}
          presets={PRESETS}
          format={short}
        />
      </div>

      <details className="mt-4 text-sm">
        <summary className="cursor-pointer list-none font-semibold text-paper/70 marker:content-none">
          <span className="inline-flex items-center gap-1">
            <Icon name="piggy" size={16} /> Already saving? Add it <Icon name="chevronDown" size={14} />
          </span>
        </summary>
        <div className="mt-3">
          <MoneyField dark value={savings} onChange={setSavings} symbol={symbol} max={30_000_000} step={250_000} format={short} />
        </div>
      </details>

      <div className={`mt-6 rounded-3xl bg-white p-5 text-ink transition-opacity ${loading ? "opacity-70" : ""}`} aria-live="polite">
        {best ? (
          <>
            <p className="flex items-center gap-2 text-sm font-semibold text-leaf">
              <Icon name="home" size={18} /> You could aim for a home worth up to
            </p>
            <p className="mt-1 font-[family-name:var(--font-display)] text-5xl font-semibold tracking-tight md:text-6xl">{short(best.home_price)}</p>
            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              <Stat icon="calendar" label="Monthly" value={short(best.monthly_repayment)} />
              <Stat icon="piggy" label="Deposit" value={short(best.deposit_needed)} />
              <Stat icon="clock" label="Years" value={String(best.tenor_years)} />
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Pill tone="good" icon="bank">
                {loanTypeLabel(best.mortgage_type)} · {best.interest_rate}%
              </Pill>
              {needsNHF && (
                <Pill tone="info" icon="info">
                  If you pay NHF 6+ months
                </Pill>
              )}
              {best.savings_gap > 0 ? (
                <Pill tone="warn" icon="piggy">
                  Save {short(best.savings_gap)} · about {monthsLabel(best.months_to_save)}
                </Pill>
              ) : (
                <Pill tone="good" icon="check">
                  Deposit covered
                </Pill>
              )}
            </div>
            {withoutNHF && (
              <p className="mt-4 flex items-start gap-2 border-t border-[color:var(--line)] pt-3 text-sm text-ink-soft">
                <Icon name="bank" size={16} className="mt-0.5 text-muted" />
                <span>
                  Without NHF: up to <strong>{short(withoutNHF.home_price)}</strong> with a {loanTypeLabel(withoutNHF.mortgage_type)} loan ({withoutNHF.interest_rate}%)
                </span>
              </p>
            )}
          </>
        ) : (
          <div className="flex items-center gap-3 py-4">
            <Icon name="info" className="text-muted" />
            <p className="text-sm text-muted">
              {loading ? "Working it out…" : "Move the slider to see the home your salary could support."}
            </p>
          </div>
        )}
      </div>

      <LinkButton href="/register?next=/app/assessment" tone="gold" size="lg" block iconRight="arrowRight" className="mt-5">
        Make my free home plan
      </LinkButton>
      <p className="mt-3 text-center text-xs text-paper/60">An estimate from real lender terms — not a loan approval.</p>
    </div>
  );
}

function Stat({ icon, label, value }: { icon: "calendar" | "piggy" | "clock"; label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-paper px-2 py-3">
      <Icon name={icon} size={18} className="mx-auto text-leaf" />
      <p className="mt-1 text-base font-bold leading-none">{value}</p>
      <p className="mt-1 text-[11px] font-semibold uppercase tracking-wide text-muted">{label}</p>
    </div>
  );
}
