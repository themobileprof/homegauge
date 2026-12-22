import type { IconName } from "@/components/ui/icons";

export type ServicePrice = {
  key: string;
  name: string;
  description: string;
  stage: "check" | "papers" | "bank" | "home";
  pricing: "flat" | "percent";
  amount: number;
  percent: number;
  min_amount: number | null;
  max_amount: number | null;
  charge_when: "manual" | "advisor_requested" | "submitted_to_lender" | "offer";
  active: boolean;
  sort_order: number;
  updated_at?: string;
};

export const STAGES: { id: ServicePrice["stage"]; label: string; icon: IconName }[] = [
  { id: "check", label: "Check", icon: "checkCircle" },
  { id: "papers", label: "Papers", icon: "doc" },
  { id: "bank", label: "Bank", icon: "bank" },
  { id: "home", label: "Home", icon: "home" },
];

export const CHARGE_WHEN: { id: ServicePrice["charge_when"]; label: string }[] = [
  { id: "advisor_requested", label: "When the buyer asks for an advisor" },
  { id: "submitted_to_lender", label: "When the file goes to the bank" },
  { id: "offer", label: "When the buyer gets an offer letter" },
  { id: "manual", label: "Only when an advisor adds it" },
];

/** "₦25,000" or "0.5% of the loan (₦100k–₦500k)". */
export function priceLabel(p: ServicePrice, money: (n: number) => string, short: (n: number) => string) {
  if (p.pricing === "flat") return money(p.amount);
  const range =
    p.min_amount && p.max_amount
      ? ` (${short(p.min_amount)}–${short(p.max_amount)})`
      : p.max_amount
        ? ` (max ${short(p.max_amount)})`
        : p.min_amount
          ? ` (min ${short(p.min_amount)})`
          : "";
  return `${p.percent}% of the loan${range}`;
}

/** Who the buyer's fee transfers go to. Shown wherever we ask for money. */
export const PAYEE_NOTE = "Payments go to TheMobileProf, the company behind HomeOwners.";
