import { api } from "@/lib/api";

export type BudgetStatus = "ready" | "save_more" | "not_yet";

export type BudgetOption = {
  product_id: string;
  product_name: string;
  lender_name: string;
  mortgage_type: string;
  interest_rate: number;
  tenor_years: number;
  equity_pct: number;
  max_monthly_payment: number;
  loan_amount: number;
  home_price: number;
  deposit_needed: number;
  monthly_repayment: number;
  savings_gap: number;
  months_to_save: number;
  status: BudgetStatus;
  reason: string;
  reason_code?: string;
};

export type HomeBudget = {
  max_monthly_payment: number;
  monthly_savings: number;
  best?: BudgetOption;
  options: BudgetOption[];
  reachable_count: number;
  disclaimer: string;
};

export type BudgetInput = {
  monthly_income: number;
  existing_debt?: number;
  savings?: number;
  monthly_savings?: number;
  age?: number;
  nhf_months?: number;
  nhf_known?: boolean;
  country_code?: string;
};

export function fetchHomeBudget(input: BudgetInput) {
  return api<HomeBudget>("/api/v1/home-budget", { method: "POST", body: JSON.stringify(input) });
}

/** Answers given before sign-up, so the full check never asks twice. */
export type QuickAnswers = {
  monthly_income?: number;
  savings?: number;
  existing_debt?: number;
};

const QUICK_KEY = "homegauge_quick";

export function saveQuickAnswers(q: QuickAnswers) {
  if (typeof window === "undefined") return;
  try {
    const prev = loadQuickAnswers();
    localStorage.setItem(QUICK_KEY, JSON.stringify({ ...prev, ...q }));
  } catch {
    /* storage can be full or blocked; answers are a convenience only */
  }
}

export function loadQuickAnswers(): QuickAnswers {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(localStorage.getItem(QUICK_KEY) || "{}") as QuickAnswers;
  } catch {
    return {};
  }
}

/** "2 yrs 3 mths" style, short enough for a badge. */
export function monthsLabel(months: number) {
  if (months <= 0) return "Now";
  if (months < 12) return `${months} mth${months === 1 ? "" : "s"}`;
  const y = Math.floor(months / 12);
  const m = months % 12;
  return m ? `${y} yr${y === 1 ? "" : "s"} ${m} mth${m === 1 ? "" : "s"}` : `${y} yr${y === 1 ? "" : "s"}`;
}

export function loanTypeLabel(t: string) {
  switch (t) {
    case "nhf":
      return "Government NHF";
    case "mreif":
      return "MREIF low-rate";
    case "commercial":
      return "Bank mortgage";
    default:
      return t.replaceAll("_", " ");
  }
}
