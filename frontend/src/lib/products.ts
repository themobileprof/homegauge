export type Product = {
  id: string;
  country_code: string;
  currency_code: string;
  lender_id: string;
  lender_name: string;
  name: string;
  description: string;
  mortgage_type: string;
  min_loan_amount: number | null;
  max_loan_amount: number | null;
  min_income: number | null;
  max_age: number | null;
  max_tenor_years: number | null;
  min_equity_pct: number | null;
  interest_rate: number | null;
  interest_rate_min: number | null;
  interest_rate_max: number | null;
  interest_rate_type: string;
  processing_fee: number | null;
  valuation_fee: number | null;
  legal_fee: number | null;
  status: string;
  source?: string | null;
  source_url?: string | null;
  verification_status: string;
  last_verified_at?: string | null;
};

export const PRODUCT_TYPES = [
  { value: "nhf", label: "NHF / housing scheme" },
  { value: "mreif", label: "MREIF" },
  { value: "commercial", label: "Commercial" },
  { value: "scheme", label: "Other scheme" },
  { value: "other", label: "Other" },
];

/** Product fields as typed into a form. Numbers stay as text until productBody. */
export const emptyProductForm = {
  name: "",
  description: "",
  mortgage_type: "commercial",
  interest_rate: "",
  interest_rate_min: "",
  interest_rate_max: "",
  interest_rate_type: "fixed",
  min_loan_amount: "",
  max_loan_amount: "",
  min_income: "",
  min_equity_pct: "",
  max_tenor_years: "",
  max_age: "",
  processing_fee: "",
  valuation_fee: "",
  legal_fee: "",
  status: "active",
  source: "",
  source_url: "",
};

export type ProductForm = typeof emptyProductForm;

function numOrNull(v: string): number | null {
  const t = v.trim();
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

function strNum(v: number | null | undefined) {
  return v == null ? "" : String(v);
}

export function productToForm(p: Product): ProductForm {
  return {
    name: p.name,
    description: p.description || "",
    mortgage_type: p.mortgage_type,
    interest_rate: strNum(p.interest_rate),
    interest_rate_min: strNum(p.interest_rate_min),
    interest_rate_max: strNum(p.interest_rate_max),
    interest_rate_type: p.interest_rate_type || "fixed",
    min_loan_amount: strNum(p.min_loan_amount),
    max_loan_amount: strNum(p.max_loan_amount),
    min_income: strNum(p.min_income),
    min_equity_pct: strNum(p.min_equity_pct),
    max_tenor_years: strNum(p.max_tenor_years),
    max_age: strNum(p.max_age),
    processing_fee: strNum(p.processing_fee),
    valuation_fee: strNum(p.valuation_fee),
    legal_fee: strNum(p.legal_fee),
    status: p.status || "active",
    source: p.source || "",
    source_url: p.source_url || "",
  };
}

export function productBody(form: ProductForm) {
  return {
    name: form.name,
    description: form.description,
    mortgage_type: form.mortgage_type,
    interest_rate: numOrNull(form.interest_rate),
    interest_rate_min: numOrNull(form.interest_rate_min),
    interest_rate_max: numOrNull(form.interest_rate_max),
    interest_rate_type: form.interest_rate_type,
    min_loan_amount: numOrNull(form.min_loan_amount),
    max_loan_amount: numOrNull(form.max_loan_amount),
    min_income: numOrNull(form.min_income),
    min_equity_pct: numOrNull(form.min_equity_pct),
    max_tenor_years: numOrNull(form.max_tenor_years),
    max_age: numOrNull(form.max_age),
    processing_fee: numOrNull(form.processing_fee),
    valuation_fee: numOrNull(form.valuation_fee),
    legal_fee: numOrNull(form.legal_fee),
    status: form.status,
    source: form.source,
    source_url: form.source_url,
    sync_rules: true,
  };
}
