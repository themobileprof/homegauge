"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/ui/icons";
import { fetchHomeBudget, loanTypeLabel, type BudgetOption } from "@/lib/budget";
import { useCountry } from "@/lib/country";

const SAMPLE_INCOME = 750_000;

/** Bars that show, at one salary, how much more home a low-rate loan buys. */
export function RateCompare() {
  const { short, countryCode } = useCountry();
  const [rows, setRows] = useState<BudgetOption[]>([]);

  useEffect(() => {
    fetchHomeBudget({ monthly_income: SAMPLE_INCOME, country_code: countryCode, nhf_known: false })
      .then((b) => {
        // One bar per loan type: the biggest home each type can reach.
        const byType = new Map<string, BudgetOption>();
        for (const o of b.options) {
          if (o.status === "not_yet") continue;
          const prev = byType.get(o.mortgage_type);
          if (!prev || o.home_price > prev.home_price) byType.set(o.mortgage_type, o);
        }
        setRows([...byType.values()].sort((a, c) => c.home_price - a.home_price));
      })
      .catch(() => setRows([]));
  }, [countryCode]);

  if (rows.length === 0) return null;
  const top = rows[0].home_price || 1;

  return (
    <div className="space-y-4">
      {rows.map((o, i) => (
        <div key={o.mortgage_type}>
          <div className="mb-1.5 flex items-baseline justify-between gap-3">
            <span className="flex min-w-0 items-center gap-2">
              <Icon name={i === 0 ? "sparkle" : "bank"} size={18} className={i === 0 ? "text-gold" : "text-muted"} />
              <span className="min-w-0">
                <span className="block font-semibold leading-tight">{loanTypeLabel(o.mortgage_type)}</span>
                <span className="block text-xs font-medium text-muted">{o.interest_rate}% a year</span>
              </span>
            </span>
            <span className="font-[family-name:var(--font-display)] text-xl font-semibold">{short(o.home_price)}</span>
          </div>
          <div className="h-4 overflow-hidden rounded-full bg-paper-2">
            <div
              className={`h-full rounded-full ${i === 0 ? "bg-leaf" : "bg-leaf/45"}`}
              style={{ width: `${Math.max(6, (o.home_price / top) * 100)}%` }}
            />
          </div>
        </div>
      ))}
      <p className="text-xs text-muted">Home each loan type could reach on {short(SAMPLE_INCOME)} a month take-home. Estimates only.</p>
    </div>
  );
}
