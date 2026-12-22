"use client";

import { useEffect, useState } from "react";
import { Icon, type IconName } from "@/components/ui/icons";
import { Card, Explain, LinkButton, Pill } from "@/components/ui/kit";
import { api } from "@/lib/api";
import { useCountry } from "@/lib/country";
import { PAYEE_NOTE, STAGES, priceLabel, type ServicePrice } from "@/lib/services";

const FREE: { icon: IconName; label: string }[] = [
  { icon: "calculator", label: "See the home your salary can buy" },
  { icon: "checkCircle", label: "Check which loans fit you" },
  { icon: "doc", label: "Your papers checklist" },
  { icon: "book", label: "Learn guides" },
];

export default function PricingPage() {
  const { money, short } = useCountry();
  const [prices, setPrices] = useState<ServicePrice[] | null>(null);

  useEffect(() => {
    api<{ prices: ServicePrice[] }>("/api/v1/service-prices")
      .then((r) => setPrices(r.prices))
      .catch(() => setPrices([]));
  }, []);

  return (
    <div className="mx-auto max-w-2xl px-5 pb-28 pt-8">
      <h1 className="font-[family-name:var(--font-display)] text-4xl font-semibold">Our prices</h1>
      <p className="mt-2 text-ink-soft">Start free. Pay only when an advisor does real work for you — and you always see the price first.</p>

      <Card className="mt-6">
        <p className="flex items-center gap-2 font-semibold">
          <Pill tone="good">Free</Pill> Always
        </p>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {FREE.map((f) => (
            <li key={f.label} className="flex items-center gap-3 text-sm font-medium">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-leaf/10 text-leaf">
                <Icon name={f.icon} size={18} />
              </span>
              {f.label}
            </li>
          ))}
        </ul>
      </Card>

      {!prices && <div className="mt-4 h-40 animate-pulse rounded-3xl bg-white/70" />}

      {prices && prices.length > 0 && (
        <section className="mt-6 space-y-3">
          <h2 className="text-lg font-semibold">When you want our help</h2>
          {prices.map((p) => {
            const stage = STAGES.find((s) => s.id === p.stage);
            return (
              <Card key={p.key} className="p-5">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gold/15 text-ink">
                      <Icon name={stage?.icon ?? "coins"} size={20} />
                    </span>
                    <div>
                      <p className="font-semibold leading-tight">{p.name}</p>
                      <p className="mt-1 text-sm text-muted">{p.description}</p>
                    </div>
                  </div>
                  <p className="shrink-0 text-right font-semibold">{priceLabel(p, money, short)}</p>
                </div>
              </Card>
            );
          })}
        </section>
      )}

      {prices && prices.length === 0 && (
        <Card className="mt-4 text-center">
          <p className="font-semibold">All our help is free right now.</p>
        </Card>
      )}

      <div className="mt-6 space-y-3">
        <Explain q="What about the bank's own fees?">
          Valuation, legal and processing fees belong to your lender, valuer and lawyer. We show them in your plan so you can save for them, but you
          pay them directly — not to us.
        </Explain>
        <Explain q="How do I pay?">
          By bank transfer to an account number made just for your file. {PAYEE_NOTE}
        </Explain>
        <LinkButton href="/register?next=/app/assessment" size="lg" block iconRight="arrowRight">
          Make my free home plan
        </LinkButton>
      </div>
    </div>
  );
}
