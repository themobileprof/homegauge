"use client";

import { Icon, type IconName } from "@/components/ui/icons";
import { Card, LinkButton } from "@/components/ui/kit";
import { useAuth } from "@/lib/auth";

const basics: { icon: IconName; title: string; body: string }[] = [
  { icon: "home", title: "A mortgage is a home loan", body: "The bank pays for the home. You pay the bank back monthly, like rent — then the home is yours." },
  { icon: "wallet", title: "Your salary sets the limit", body: "Banks keep your repayment to about a third of your take-home pay." },
  { icon: "piggy", title: "You pay a deposit first", body: "Usually 10–25% of the price. The loan covers the rest." },
  { icon: "trendUp", title: "Lower rate = more home", body: "NHF loans are about 6% a year. Bank loans are often 18–25%." },
  { icon: "calendar", title: "More years = smaller payments", body: "Up to 30 years, but the loan must end before you turn 60." },
  { icon: "doc", title: "Papers prove your story", body: "Bank statements, ID, payslips and a letter from work." },
];

const words: { w: string; m: string }[] = [
  { w: "Equity", m: "Your deposit — the part of the price you pay yourself." },
  { w: "Tenor", m: "How many years you take to pay the loan back." },
  { w: "Interest rate", m: "What the bank charges each year for lending to you." },
  { w: "NHF", m: "National Housing Fund. 2.5% of your basic salary, unlocks ~6% loans." },
  { w: "Salary domiciliation", m: "Moving your salary to the lender's bank so repayments come out automatically." },
  { w: "Title documents", m: "Papers proving the seller really owns the home, e.g. a C of O." },
];

export function BuyerBasics() {
  const { user } = useAuth();
  return (
    <div className="mx-auto max-w-3xl px-5 pb-12 pt-6">
      <span className="inline-flex items-center gap-2 rounded-full bg-leaf/10 px-3 py-1.5 text-sm font-semibold text-leaf-deep">
        <Icon name="book" size={16} /> Mortgage basics
      </span>
      <h1 className="mt-4 font-[family-name:var(--font-display)] text-4xl font-semibold leading-tight">Owning a home, in 6 cards</h1>

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        {basics.map((b, i) => (
          <Card key={b.title} className="relative">
            <span className="absolute right-5 top-4 font-[family-name:var(--font-display)] text-3xl font-semibold text-leaf/15">{i + 1}</span>
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-leaf text-white">
              <Icon name={b.icon} size={24} />
            </span>
            <h2 className="mt-4 text-lg font-semibold leading-tight">{b.title}</h2>
            <p className="mt-1 text-ink-soft">{b.body}</p>
          </Card>
        ))}
      </div>

      <h2 className="mt-12 font-[family-name:var(--font-display)] text-2xl font-semibold">Words you&apos;ll hear</h2>
      <div className="mt-4 space-y-2">
        {words.map((x) => (
          <details key={x.w} className="group rounded-2xl border border-[color:var(--line)] bg-white px-5 py-4">
            <summary className="flex cursor-pointer list-none items-center justify-between font-semibold marker:content-none">
              {x.w}
              <Icon name="chevronDown" className="text-muted transition group-open:rotate-180" />
            </summary>
            <p className="mt-2 text-ink-soft">{x.m}</p>
          </details>
        ))}
      </div>

      <div className="mt-10 grid gap-3 sm:grid-cols-2">
        <LinkButton href={user ? "/app/assessment" : "/register?next=/app/assessment"} size="lg" iconRight="arrowRight">
          See what I can afford
        </LinkButton>
        <LinkButton href="/calculator" tone="ghost" size="lg" icon="calculator">
          Play with numbers
        </LinkButton>
      </div>
      <p className="mt-6 text-center text-xs text-muted">Educational only — not financial advice or a loan offer.</p>
    </div>
  );
}
