import type { FileState } from "@/lib/advisor-file";
import type { Money } from "@/lib/country";

export function Situation({
  money,
  file,
  buyer,
}: {
  money: Money;
  file: FileState;
  buyer: string;
}) {
  const in_ = file.input;
  if (!file.assessment) {
    return (
      <div className="mt-6">
        <p className="text-sm leading-relaxed text-muted">
          {buyer} has not completed eligibility yet. Ask them to finish Check Eligibility so you can see income, deposit, and product fit on this file.
        </p>
      </div>
    );
  }

  const facts = [
    { k: "Employer", v: in_?.employer_name || in_?.employment_type || "—" },
    { k: "Years in role", v: in_?.years_employed != null ? String(in_.years_employed) : "—" },
    { k: "Monthly net income", v: money(in_?.monthly_net_income) },
    { k: "Other income", v: money(in_?.other_monthly_income) },
    { k: "Expenses", v: money(in_?.monthly_expenses) },
    { k: "Existing debt", v: money(in_?.existing_debt_repayments) },
    { k: "Deposit", v: money(in_?.available_deposit) },
    { k: "Property in mind", v: money(in_?.desired_property_price) },
    { k: "Loan sought", v: money(in_?.desired_loan_amount) },
    { k: "Tenor", v: in_?.preferred_tenor_years ? `${in_.preferred_tenor_years} years` : "—" },
    { k: "Salary months", v: in_?.salary_months != null ? `${in_.salary_months}` : "—" },
    { k: "Salary domicile", v: in_?.willing_to_domicile_salary ? "Willing" : "Not confirmed" },
  ];

  return (
    <div className="mt-6">
      <p className="text-sm leading-relaxed text-muted">
        Snapshot from the buyer’s eligibility answers. Use it to brief the conversation — it is not a credit score or a lender decision.
      </p>
      {in_?.salary_months != null && in_.salary_months < 6 && (
        <p className="mt-4 rounded-sm border border-[#c4a35a]/40 bg-[#c4a35a]/10 px-4 py-3 text-sm">
          Only {in_.salary_months} salary month{in_.salary_months === 1 ? "" : "s"} declared. HomeOwners underwriting is built around ~6 months of salary-account evidence.
        </p>
      )}
      <dl className="mt-6 grid gap-px overflow-hidden rounded-sm border border-[color:var(--line)] bg-[color:var(--line)] sm:grid-cols-2">
        {facts.map((f) => (
          <div key={f.k} className="bg-[#fffcf4] px-4 py-3">
            <dt className="text-[11px] font-semibold uppercase tracking-wide text-muted">{f.k}</dt>
            <dd className="mt-0.5 text-sm font-medium">{f.v}</dd>
          </div>
        ))}
      </dl>
      {file.assessment.readiness && (
        <div className="mt-8">
          <p className="text-sm font-semibold">Mortgage readiness</p>
          <p className="mt-2 text-sm leading-relaxed text-muted">{file.assessment.readiness.narrative}</p>
          <ul className="mt-4 space-y-3">
            {file.assessment.readiness.components.map((c) => (
              <li key={c.key}>
                <div className="mb-1 flex justify-between text-sm">
                  <span>{c.label}</span>
                  <span className="text-muted">
                    {c.score}/{c.max}
                  </span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-paper-2">
                  <div className="h-full bg-[#8a6d28]" style={{ width: `${(c.score / c.max) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
