import type { ReactNode } from "react";
import { PRODUCT_TYPES, type ProductForm } from "@/lib/products";

const RATE_FIELDS: NumberField[] = [
  ["interest_rate", "Indicative rate % p.a."],
  ["interest_rate_min", "Min rate % p.a."],
  ["interest_rate_max", "Max rate % p.a."],
];

const LIMIT_AND_FEE_FIELDS: NumberField[] = [
  ["min_equity_pct", "Min equity %"],
  ["min_loan_amount", "Min loan amount"],
  ["max_loan_amount", "Max loan amount"],
  ["min_income", "Min monthly income"],
  ["max_tenor_years", "Max tenor (years)"],
  ["max_age", "Max age at maturity"],
  ["processing_fee", "Processing fee"],
  ["valuation_fee", "Valuation fee"],
  ["legal_fee", "Legal fee"],
];

type NumberField = [keyof ProductForm, string];

/** The product inputs shared by the admin and lender editors. Slots hold what only one of them shows. */
export function ProductFields({
  form,
  onChange,
  fieldClass,
  afterName,
  afterRates,
  afterStatus,
  wideSourceUrl = false,
}: {
  form: ProductForm;
  onChange: (patch: Partial<ProductForm>) => void;
  fieldClass: string;
  afterName?: ReactNode;
  afterRates?: ReactNode;
  afterStatus?: ReactNode;
  wideSourceUrl?: boolean;
}) {
  const numberField = ([key, label]: NumberField) => (
    <Field key={key} label={label}>
      <input inputMode="decimal" value={form[key]} onChange={(e) => onChange({ [key]: e.target.value })} className={fieldClass} />
    </Field>
  );

  return (
    <>
      <Field label="Product name" wide>
        <input required minLength={2} value={form.name} onChange={(e) => onChange({ name: e.target.value })} className={fieldClass} />
      </Field>
      {afterName}
      <Field label="Description" wide>
        <textarea rows={3} value={form.description} onChange={(e) => onChange({ description: e.target.value })} className={fieldClass} />
      </Field>
      <Field label="Type">
        <select value={form.mortgage_type} onChange={(e) => onChange({ mortgage_type: e.target.value })} className={fieldClass}>
          {PRODUCT_TYPES.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Interest rate type">
        <select value={form.interest_rate_type} onChange={(e) => onChange({ interest_rate_type: e.target.value })} className={fieldClass}>
          <option value="fixed">Fixed</option>
          <option value="variable">Variable</option>
          <option value="negotiable">Negotiable</option>
        </select>
      </Field>
      {RATE_FIELDS.map(numberField)}
      {afterRates}
      {LIMIT_AND_FEE_FIELDS.map(numberField)}
      <Field label="Catalog status">
        <select value={form.status} onChange={(e) => onChange({ status: e.target.value })} className={fieldClass}>
          <option value="active">Active (public)</option>
          <option value="inactive">Inactive (hidden)</option>
        </select>
      </Field>
      {afterStatus}
      <Field label="Source">
        <input value={form.source} onChange={(e) => onChange({ source: e.target.value })} className={fieldClass} />
      </Field>
      <Field label="Source URL" wide={wideSourceUrl}>
        <input value={form.source_url} onChange={(e) => onChange({ source_url: e.target.value })} className={fieldClass} />
      </Field>
    </>
  );
}

export function Field({ label, wide = false, children }: { label: string; wide?: boolean; children: ReactNode }) {
  return (
    <label className={wide ? "block text-sm sm:col-span-2" : "block text-sm"}>
      <span className="mb-1.5 block font-medium">{label}</span>
      {children}
    </label>
  );
}
