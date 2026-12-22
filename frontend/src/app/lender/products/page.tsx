"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { ProductFields } from "@/components/product-fields";
import { api } from "@/lib/api";
import { useCountry } from "@/lib/country";
import { emptyProductForm, productBody, productToForm, type Product } from "@/lib/products";
import { formatRate } from "@/lib/rates";

type LenderMe = { lender: { id: string; name: string; country_code: string }; email: string };

const fieldClass =
  "w-full rounded-sm border border-[#1f4d6b]/20 bg-white px-3 py-2.5 outline-none ring-[#1f4d6b] focus:ring-2";

export default function LenderProductsPage() {
  const { money } = useCountry();
  const [me, setMe] = useState<LenderMe | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyProductForm);

  const creating = editingId === "new";
  const editing = editingId && editingId !== "new" ? products.find((p) => p.id === editingId) : null;

  async function load() {
    const [m, p] = await Promise.all([
      api<LenderMe>("/api/v1/lender/me"),
      api<{ products: Product[] }>("/api/v1/lender/products"),
    ]);
    setMe(m);
    setProducts(p.products || []);
  }

  useEffect(() => {
    load()
      .catch((e) => setError(e instanceof Error ? e.message : "Could not load products."))
      .finally(() => setLoading(false));
  }, []);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((p) => {
      if (statusFilter !== "all" && p.status !== statusFilter) return false;
      if (!q) return true;
      return p.name.toLowerCase().includes(q) || p.mortgage_type.toLowerCase().includes(q);
    });
  }, [products, query, statusFilter]);

  function closePanel() {
    setEditingId(null);
    setForm(emptyProductForm);
  }

  function openCreate() {
    setError("");
    setMessage("");
    setForm(emptyProductForm);
    setEditingId("new");
  }

  function openEdit(p: Product) {
    setError("");
    setMessage("");
    setForm(productToForm(p));
    setEditingId(p.id);
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");
    setBusy(true);
    const body = productBody(form);
    try {
      if (creating) {
        const d = await api<{ product: Product }>("/api/v1/lender/products", {
          method: "POST",
          body: JSON.stringify(body),
        });
        setProducts((prev) => [d.product, ...prev.filter((x) => x.id !== d.product.id)]);
        setMessage(`${d.product.name} created. HomeOwners admin will verify before it stays fully trusted in the catalog.`);
      } else if (editing) {
        const d = await api<{ product: Product }>(`/api/v1/lender/products/${editing.id}`, {
          method: "PATCH",
          body: JSON.stringify(body),
        });
        setProducts((prev) => prev.map((x) => (x.id === d.product.id ? d.product : x)));
        setMessage(`${d.product.name} saved. Eligibility rules were refreshed; verification is pending again.`);
      }
      closePanel();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save product.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="lender-desk min-h-screen">
      <div className="mx-auto max-w-6xl px-5 py-10 md:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#1f4d6b]">Lender portal</p>
            <h1 className="mt-2 font-[family-name:var(--font-display)] text-4xl font-semibold tracking-tight">
              Your products
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted">
              Only mortgage products for {me?.lender.name || "your institution"}. Edit rates, fees, and eligibility
              bands — saving updates the matching rules buyers see. New or edited products need HomeOwners verification.
            </p>
          </div>
          <button
            type="button"
            onClick={openCreate}
            className="rounded-sm bg-[#1f4d6b] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#163a51]"
          >
            Add product
          </button>
        </div>

        {error && <p className="mt-6 text-sm text-[color:var(--danger)]">{error}</p>}
        {message && <p className="mt-6 text-sm text-leaf">{message}</p>}
        {loading && <p className="mt-8 text-sm text-muted">Loading your products…</p>}

        {editingId && (
          <form onSubmit={onSubmit} className="lender-jacket mt-8 rounded-sm border border-[#1f4d6b]/20 p-6">
            <div className="flex items-start justify-between gap-3">
              <h2 className="font-[family-name:var(--font-display)] text-xl font-semibold">
                {creating ? "New product" : `Edit ${editing?.name}`}
              </h2>
              <button type="button" onClick={closePanel} className="text-sm font-semibold text-muted hover:text-ink">
                Close
              </button>
            </div>
            <p className="mt-2 text-xs text-muted">
              Locked to {me?.lender.name} · {me?.lender.country_code || "—"}
            </p>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <ProductFields
                form={form}
                onChange={(patch) => setForm((f) => ({ ...f, ...patch }))}
                fieldClass={fieldClass}
                wideSourceUrl
              />
            </div>
            <div className="mt-6">
              <button
                type="submit"
                disabled={busy}
                className="rounded-sm bg-[#1f4d6b] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#163a51] disabled:opacity-60"
              >
                {busy ? "Saving…" : creating ? "Create product" : "Save changes"}
              </button>
            </div>
          </form>
        )}

        {!loading && (
          <>
            <div className="mt-8 flex flex-wrap gap-3">
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search products"
                className="min-w-[16rem] flex-1 rounded-sm border border-[#1f4d6b]/20 bg-white px-3 py-2 text-sm outline-none ring-[#1f4d6b] focus:ring-2"
              />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-sm border border-[#1f4d6b]/20 bg-white px-3 py-2 text-sm"
              >
                <option value="all">All statuses</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>

            <div className="lender-jacket mt-4 overflow-x-auto rounded-sm border border-[#1f4d6b]/15">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="border-b border-[#1f4d6b]/15 bg-[#1f4d6b]/5">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Product</th>
                    <th className="px-4 py-3 font-semibold">Rate</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold">Verified</th>
                    <th className="px-4 py-3 font-semibold"> </th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((p) => (
                    <tr key={p.id} className="border-b border-[#1f4d6b]/10 last:border-0">
                      <td className="px-4 py-3">
                        <Link href={`/mortgages/${p.id}`} className="font-medium text-[#1f4d6b] hover:underline">
                          {p.name}
                        </Link>
                        <div className="text-xs text-muted">{p.mortgage_type}</div>
                      </td>
                      <td className="px-4 py-3">
                        {formatRate(p)}
                        <div className="text-xs text-muted">
                          {p.min_equity_pct != null ? `${p.min_equity_pct}% equity` : "equity n/a"}
                          {p.max_loan_amount != null ? ` · up to ${money(p.max_loan_amount)}` : ""}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className={p.status === "active" ? "text-leaf" : "text-muted"}>{p.status}</span>
                      </td>
                      <td className="px-4 py-3 text-muted">{p.verification_status.replace(/_/g, " ")}</td>
                      <td className="px-4 py-3 text-right">
                        <button type="button" onClick={() => openEdit(p)} className="font-semibold text-[#1f4d6b] hover:underline">
                          Edit
                        </button>
                      </td>
                    </tr>
                  ))}
                  {visible.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-4 py-10 text-center text-muted">
                        {products.length === 0
                          ? "No products linked to your institution yet. Add one, or ask HomeOwners admin to attach existing catalog entries."
                          : "No products match that filter."}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
