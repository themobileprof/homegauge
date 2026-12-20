import Link from "next/link";
import type { FileState } from "@/lib/advisor-file";
import { outcomeLabel } from "@/lib/api";
import type { Money } from "@/lib/country";
import { formatRate } from "@/lib/rates";

export function Products({
  money,
  file,
}: {
  money: Money;
  file: FileState;
}) {
  if (!file.assessment) {
    return <p className="mt-6 text-sm text-muted">Complete eligibility first — product fit is generated from that assessment.</p>;
  }
  const ranked = [...file.results].sort((a, b) => rankOutcome(a.outcome) - rankOutcome(b.outcome));
  return (
    <div className="mt-6">
      <p className="text-sm leading-relaxed text-muted">
        How stated product rules look against this buyer. A “likely” result is still not an approval — lenders decide.
      </p>
      {file.assessment.best_fit_why && (
        <p className="mt-4 rounded-sm border border-[#c4a35a]/35 bg-[#c4a35a]/10 px-4 py-3 text-sm leading-relaxed">
          <span className="font-semibold">Best fit. </span>
          {file.assessment.best_fit_why}
        </p>
      )}
      <ul className="mt-5 space-y-3">
        {ranked.map((r) => (
          <li
            key={r.product_id}
            className={`rounded-sm border px-4 py-4 ${
              r.product_id === file.assessment?.best_fit_product_id ? "border-[#8a6d28] bg-white/80" : "border-[color:var(--line)] bg-white/50"
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <Link href={`/mortgages/${r.product_id}`} className="font-semibold text-leaf hover:underline">
                  {r.product_name}
                </Link>
                <p className="text-sm text-muted">{r.lender_name}</p>
              </div>
              <span className="text-xs font-semibold uppercase tracking-wide text-[#8a6d28]">{outcomeLabel(r.outcome)}</span>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-muted">{r.explanation}</p>
            <p className="mt-2 text-xs text-muted">
              {formatRate(r)}
              {r.estimated_monthly_repayment != null ? ` · est. ${money(r.estimated_monthly_repayment)} / month` : ""}
              {r.min_equity_pct != null ? ` · min equity ${r.min_equity_pct}%` : ""}
            </p>
            <Link href={`/mortgages/${r.product_id}`} className="mt-3 inline-block text-sm font-semibold text-leaf hover:underline">
              View product details →
            </Link>
          </li>
        ))}
      </ul>
      {ranked.length === 0 && <p className="mt-4 text-sm text-muted">No product outcomes on this assessment.</p>}
    </div>
  );
}

function rankOutcome(o: string) {
  if (o === "likely_eligible") return 0;
  if (o === "potentially_eligible") return 1;
  if (o === "may_require_review") return 2;
  if (o === "more_info_required") return 3;
  return 4;
}
