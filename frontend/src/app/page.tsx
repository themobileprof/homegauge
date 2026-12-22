import Image from "next/image";
import Link from "next/link";
import { BudgetHero } from "@/components/budget-hero";
import { RateCompare } from "@/components/rate-compare";
import { Icon, type IconName } from "@/components/ui/icons";
import { LinkButton } from "@/components/ui/kit";

const bp = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

const steps: { icon: IconName; title: string; body: string }[] = [
  { icon: "calculator", title: "See your budget", body: "Your salary → your home price." },
  { icon: "checkCircle", title: "Check your fit", body: "2 minutes. Tap, don't type." },
  { icon: "upload", title: "Upload your papers", body: "A simple checklist." },
  { icon: "key", title: "Go to the bank", body: "An advisor walks you in." },
];

const trust: { icon: IconName; title: string; body: string }[] = [
  { icon: "shield", title: "Not a bank", body: "We never hold your loan." },
  { icon: "check", title: "No fake approvals", body: "Only a lender says yes." },
  { icon: "user", title: "Real advisors", body: "A person checks your file." },
  { icon: "lock", title: "Private", body: "Only people on your file see your papers." },
];

const faqs = [
  { q: "Can I really buy a home on my salary?", a: "Often, yes. A mortgage spreads the price over 15–30 years, so you pay monthly instead of saving the full amount. You usually need a deposit of 10–25% first." },
  { q: "What is NHF?", a: "The National Housing Fund. If 2.5% of your salary goes to NHF for 6+ months, you can borrow at about 6% a year — far cheaper than most bank loans." },
  { q: "What do I need to start?", a: "A salaried job and about 6 months of salary paid into one bank account. That's it to begin." },
  { q: "Is HomeOwners a bank?", a: "No. We help you get ready and match you to lenders. Only a licensed lender can approve a mortgage." },
];

export default function HomePage() {
  return (
    <main className="text-ink">
      {/* Hero: the promise on the left, the proof (live budget) on the right. */}
      <section className="mx-auto grid w-full max-w-6xl items-start gap-8 px-5 pb-14 pt-6 md:grid-cols-[1fr_0.95fr] md:px-8 md:pb-20 md:pt-12">
        <div className="animate-[fadeUp_0.6s_ease_both]">
          <span className="inline-flex items-center gap-2 rounded-full bg-leaf/10 px-3 py-1.5 text-sm font-semibold text-leaf-deep">
            <Icon name="home" size={16} /> For first-time buyers in Nigeria
          </span>
          <h1 className="mt-5 font-[family-name:var(--font-display)] text-[2.6rem] font-semibold leading-[1.02] tracking-tight md:text-6xl">
            Your salary can <span className="text-leaf">open a door.</span>
          </h1>
          <p className="mt-4 max-w-md text-lg text-ink-soft">See the home you could own — then we help you get there, step by step.</p>

          <div className="relative mt-8 hidden aspect-[4/3] overflow-hidden rounded-[2rem] md:block">
            <Image
              src={`${bp}/images/hero-couple.jpg`}
              alt="A young couple standing in front of a house"
              fill
              priority
              className="object-cover object-[50%_25%]"
              sizes="45vw"
            />
            <div className="absolute bottom-4 left-4 flex items-center gap-3 rounded-2xl bg-white/95 px-4 py-3 shadow-lg">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-leaf text-white">
                <Icon name="key" />
              </span>
              <span className="text-sm">
                <strong className="block">From renting to owning</strong>
                <span className="text-muted">Monthly, like rent</span>
              </span>
            </div>
          </div>
        </div>

        <div className="animate-[fadeUp_0.8s_ease_both]">
          <BudgetHero />
        </div>
      </section>

      {/* How it works: four icons, four words each. */}
      <section id="how" className="border-y border-[color:var(--line)] bg-white">
        <div className="mx-auto max-w-6xl px-5 py-14 md:px-8 md:py-20">
          <h2 className="font-[family-name:var(--font-display)] text-3xl font-semibold md:text-4xl">4 steps to your keys</h2>
          <ol className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-4">
            {steps.map((s, i) => (
              <li key={s.title} className="relative rounded-3xl bg-paper p-5">
                <span className="absolute right-4 top-4 font-[family-name:var(--font-display)] text-3xl font-semibold text-leaf/20">{i + 1}</span>
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-leaf text-white">
                  <Icon name={s.icon} size={24} />
                </span>
                <h3 className="mt-4 font-semibold">{s.title}</h3>
                <p className="mt-1 text-sm text-muted">{s.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Why rate matters: one picture instead of a paragraph. */}
      <section className="mx-auto grid max-w-6xl gap-10 px-5 py-14 md:grid-cols-2 md:items-center md:px-8 md:py-20">
        <div>
          <span className="inline-flex items-center gap-2 text-sm font-semibold text-leaf">
            <Icon name="sparkle" size={16} /> Same salary, bigger home
          </span>
          <h2 className="mt-3 font-[family-name:var(--font-display)] text-3xl font-semibold md:text-4xl">The right loan changes everything.</h2>
          <p className="mt-3 text-ink-soft">A lower rate means more home for the same monthly payment. We find the cheapest loan you qualify for.</p>
          <LinkButton href="/learn" tone="soft" className="mt-5" icon="book">
            How mortgages work
          </LinkButton>
        </div>
        <div className="rounded-[2rem] border border-[color:var(--line)] bg-white p-6">
          <RateCompare />
        </div>
      </section>

      {/* Trust: icons, not paragraphs. */}
      <section className="bg-ink text-paper">
        <div className="mx-auto grid max-w-6xl grid-cols-2 gap-6 px-5 py-12 md:grid-cols-4 md:px-8">
          {trust.map((t) => (
            <div key={t.title}>
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/10 text-gold">
                <Icon name={t.icon} />
              </span>
              <h3 className="mt-3 font-semibold">{t.title}</h3>
              <p className="mt-1 text-sm text-paper/70">{t.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-3xl px-5 py-14 md:py-20">
        <h2 className="font-[family-name:var(--font-display)] text-3xl font-semibold">Quick answers</h2>
        <div className="mt-6 space-y-3">
          {faqs.map((f) => (
            <details key={f.q} className="group rounded-2xl border border-[color:var(--line)] bg-white px-5 py-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-semibold marker:content-none">
                {f.q}
                <Icon name="chevronDown" className="text-muted transition group-open:rotate-180" />
              </summary>
              <p className="mt-3 text-ink-soft">{f.a}</p>
            </details>
          ))}
        </div>
        <div className="mt-10 rounded-[2rem] bg-leaf p-6 text-center text-white md:p-10">
          <h2 className="font-[family-name:var(--font-display)] text-3xl font-semibold">Ready to see your plan?</h2>
          <p className="mt-2 text-white/80">Free. Takes about 2 minutes.</p>
          <LinkButton href="/register?next=/app/assessment" tone="gold" size="lg" iconRight="arrowRight" className="mt-6">
            Start my home plan
          </LinkButton>
        </div>
      </section>

      <footer className="border-t border-[color:var(--line)] py-8 text-center text-sm text-muted">
        HomeOwners is not a bank or lender. Estimates only. ·{" "}
        <Link href="/mortgages" className="font-semibold text-leaf">
          All loan options
        </Link>
      </footer>
    </main>
  );
}
