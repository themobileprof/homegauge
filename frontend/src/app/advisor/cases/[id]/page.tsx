"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { JourneyStrip } from "@/components/journey-strip";
import { STAGES, deriveFile, isWorkingStatus, type CaseFile, type DocItem } from "@/lib/advisor-file";
import { api } from "@/lib/api";
import { fileRef, statusLabel } from "@/lib/cases";
import { useCountry } from "@/lib/country";
import { deriveJourney, type FundingSnapshot } from "@/lib/journey";
import { Advance } from "./stages/advance";
import { Documents } from "./stages/documents";
import { LenderDesk } from "./stages/lender-desk";
import { Notes } from "./stages/notes";
import { Products } from "./stages/products";
import { ReadinessCosts, type ProductFees } from "./stages/readiness-costs";
import { Situation } from "./stages/situation";
import { WorkList } from "./stages/work-list";

export default function AdvisorCasePage() {
  const { money } = useCountry();
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<CaseFile | null>(null);
  const [status, setStatus] = useState("");
  const [nextAction, setNextAction] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState("");
  const [sendBackId, setSendBackId] = useState<string | null>(null);
  const [sendBackNote, setSendBackNote] = useState("");
  const [noteVis, setNoteVis] = useState<"internal" | "customer">("internal");
  const [extraAsk, setExtraAsk] = useState("");
  const [stage, setStage] = useState<(typeof STAGES)[number]["id"]>("situation");
  const [productFees, setProductFees] = useState<ProductFees | null>(null);
  const [funding, setFunding] = useState<FundingSnapshot | null>(null);

  async function load() {
    const d = await api<CaseFile>(`/api/v1/advisor/cases/${id}`);
    const suggestions = (d.suggestions || []).map((s) => ({
      ...s,
      payload: (typeof s.payload === "string" ? JSON.parse(s.payload) : s.payload) || {},
    }));
    setData({ ...d, documents: d.documents || [], notes: d.notes || [], suggestions });
    setStatus(d.case.status);
    setNextAction(d.case.next_action_text || "");
  }

  useEffect(() => {
    load().catch((e) => setError(e.message));
  }, [id]);

  const file = useMemo(() => (data ? deriveFile(data) : null), [data]);
  const working = data ? isWorkingStatus(data.case.status) : false;
  const buyer = data?.case.customer_name || data?.case.customer_email || "Buyer";

  const journey = useMemo(() => {
    if (!file || !data) return null;
    return deriveJourney({
      assessmentCompleted: Boolean(file.assessment && file.assessment.status === "completed"),
      hasLikelyProduct: file.likely.length > 0,
      preferredProductId: data.case.preferred_product_id,
      requiredDocs: file.required.length,
      acceptedRequiredDocs: file.acceptedRequired.length,
      sentBackDocs: file.sentBack.length,
      caseStatus: data.case.status,
      fundingSettled: Boolean(funding?.all_settled),
      fundingEnabled: Boolean(funding?.enabled),
    });
  }, [data, file, funding?.all_settled, funding?.enabled]);

  useEffect(() => {
    const pid = data?.case.preferred_product_id;
    const caseId = data?.case.id;
    if (!pid || !caseId) {
      setProductFees(null);
      setFunding(null);
      return;
    }
    api<{ product: ProductFees }>(`/api/v1/mortgage-products/${pid}`)
      .then((d) => setProductFees(d.product))
      .catch(() => setProductFees(null));
    api<FundingSnapshot>(`/api/v1/advisor/cases/${caseId}/funding`)
      .then((d) => setFunding(d))
      .catch(() => setFunding(null));
  }, [data?.case.preferred_product_id, data?.case.id]);

  function flash(ok: string) {
    setMessage(ok);
    setError("");
  }

  /** Runs an action while busy is set to busyKey, showing the server's message (or fallback) if it fails. */
  async function run(busyKey: string, fallback: string, action: () => Promise<void>) {
    setBusy(busyKey);
    try {
      await action();
    } catch (err) {
      setError(err instanceof Error ? err.message : fallback);
    } finally {
      setBusy("");
    }
  }

  async function patchStatus(nextStatus: string, nextText: string) {
    await api(`/api/v1/advisor/cases/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status: nextStatus, next_action_text: nextText }),
    });
  }

  async function saveAdvance(e: FormEvent) {
    e.preventDefault();
    await run("advance", "Could not update status.", async () => {
      await patchStatus(status, nextAction);
      flash("File status saved.");
      await load();
    });
  }

  async function markReady() {
    if (!file?.canMarkReady) return;
    await run("ready", "Could not mark ready.", async () => {
      await patchStatus("READY_FOR_SUBMISSION", file.readyCopy);
      flash("Handed to admin. They will record the top-level outcome.");
      await load();
      setStage("advance");
    });
  }

  async function addNote(e: FormEvent) {
    e.preventDefault();
    await run("note", "Could not add note.", async () => {
      await api(`/api/v1/advisor/cases/${id}/notes`, {
        method: "POST",
        body: JSON.stringify({ body: note, visibility: noteVis }),
      });
      setNote("");
      flash("Note added.");
      await load();
    });
  }

  async function resolveSuggestion(sid: string, decision: "approved" | "rejected") {
    await run(sid, "Could not update work item.", async () => {
      await api(`/api/v1/advisor/suggestions/${sid}/resolve`, {
        method: "POST",
        body: JSON.stringify({ status: decision }),
      });
      await load();
    });
  }

  async function setProduct(productId: string) {
    await run("product", "Could not save product.", async () => {
      await api(`/api/v1/advisor/cases/${id}/product`, {
        method: "PATCH",
        body: JSON.stringify({ product_id: productId }),
      });
      flash("Product set on this file.");
      await load();
    });
  }

  async function recordLender(nextStatus: string, nextText: string, customerNote?: string) {
    await run("lender", "Could not record lender update.", async () => {
      await patchStatus(nextStatus, nextText);
      if (customerNote) {
        await api(`/api/v1/advisor/cases/${id}/notes`, {
          method: "POST",
          body: JSON.stringify({ body: customerNote, visibility: "customer" }),
        });
      }
      flash("Lender update recorded.");
      await load();
    });
  }

  async function openDoc(doc: DocItem) {
    if (!doc.document_id) return;
    await run(doc.document_id, "Could not open document.", async () => {
      const d = await api<{ url: string }>(`/api/v1/advisor/documents/${doc.document_id}/download-url`);
      window.open(d.url, "_blank", "noopener,noreferrer");
      if (doc.status === "uploaded") {
        await api(`/api/v1/advisor/documents/${doc.document_id}/review`, {
          method: "POST",
          body: JSON.stringify({ decision: "under_review" }),
        });
        if (working && data?.case.status === "DOCUMENTS_PENDING") {
          await patchStatus("DOCUMENTS_UNDER_REVIEW", data.case.next_action_text || "Review uploaded documents.");
        }
        await load();
      }
    });
  }

  async function reviewDoc(doc: DocItem, decision: "accepted" | "requires_replacement", notes?: string) {
    if (!doc.document_id) return;
    await run(doc.document_id + decision, "Could not review document.", async () => {
      await api(`/api/v1/advisor/documents/${doc.document_id}/review`, {
        method: "POST",
        body: JSON.stringify({ decision, notes: notes || "" }),
      });
      if (decision === "requires_replacement" && working) {
        await patchStatus(
          "ADDITIONAL_INFORMATION_REQUIRED",
          `Buyer to replace: ${doc.label}.`,
        );
      }
      setSendBackId(null);
      setSendBackNote("");
      flash(decision === "accepted" ? `${doc.label} accepted.` : `${doc.label} sent back.`);
      await load();
    });
  }

  if (!data || !file) {
    return (
      <div className="advisor-desk min-h-screen px-5 py-10">
        <div className="mx-auto max-w-5xl">
          <Link href="/advisor" className="text-sm font-semibold text-[#8a6d28]">
            ← Working files
          </Link>
          {error ? <p className="mt-6 text-sm text-[color:var(--danger)]">{error}</p> : <p className="mt-8 text-sm text-muted">Opening file…</p>}
        </div>
      </div>
    );
  }

  const currentStage = STAGES.find((s) => s.id === stage) || STAGES[0];

  return (
    <div className="advisor-desk min-h-[calc(100vh-3.5rem)] pb-28">
      <div className="mx-auto max-w-6xl px-5 py-8 md:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link href="/advisor" className="text-sm font-semibold text-[#8a6d28]">
            ← Working files
          </Link>
          <p className="font-[family-name:var(--font-display)] text-sm tracking-wide text-[#8a6d28]">
            {fileRef(data.case.id)}
          </p>
        </div>

        <header className="file-jacket mt-5 overflow-hidden rounded-sm border border-[#c4a35a]/40">
          <div className="h-1.5 bg-gradient-to-r from-[#c4a35a] via-[#8a6d28] to-[#1f6b45]" />
          <div className="grid gap-6 px-6 py-6 md:grid-cols-[1fr_auto] md:px-8">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8a6d28]">Buyer file</p>
              <h1 className="mt-1 font-[family-name:var(--font-display)] text-3xl font-semibold tracking-tight md:text-4xl">
                {buyer}
              </h1>
              <p className="mt-1 text-sm text-muted">{data.case.customer_email}</p>
              <p className="mt-4 max-w-2xl text-sm leading-relaxed">
                <span className="font-semibold">Next: </span>
                {data.case.next_action_text || "Set the next action at the end of this file."}
              </p>
              {!working && (
                <p className="mt-3 text-sm text-muted">
                  Current status is <strong>{statusLabel(data.case.status)}</strong>. Admin records approved, rejected, completed, or cancelled — this is not a bank decision.
                </p>
              )}
            </div>
            <div className="flex flex-col items-start gap-3 md:items-end">
              <span className="rounded-sm bg-[#8a6d28] px-3 py-1 text-xs font-semibold uppercase tracking-wide text-white">
                {statusLabel(data.case.status)}
              </span>
              {file.assessment?.readiness && (
                <p className="font-[family-name:var(--font-display)] text-4xl font-semibold leading-none">
                  {file.assessment.readiness.total}
                  <span className="text-lg text-muted">/100</span>
                </p>
              )}
              {working && (
                <button
                  type="button"
                  disabled={!file.canMarkReady || busy === "ready"}
                  onClick={markReady}
                  className="rounded-sm bg-ink px-4 py-2.5 text-sm font-semibold text-paper disabled:opacity-40"
                >
                  {busy === "ready" ? "Handing up…" : "Ready for admin"}
                </button>
              )}
            </div>
          </div>
        </header>

        {journey && (
          <div className="mt-5 rounded-sm border border-[#c4a35a]/25 bg-white/50 px-4 py-4">
            <p className="mb-3 text-xs font-semibold uppercase tracking-[0.16em] text-[#8a6d28]">Buyer journey</p>
            <JourneyStrip phases={journey.phases} nextHint={journey.nextHint} />
          </div>
        )}

        {(error || message) && (
          <p className={`mt-4 text-sm ${error ? "text-[color:var(--danger)]" : "text-leaf"}`}>{error || message}</p>
        )}

        <div className="mt-8 grid gap-8 lg:grid-cols-[13.5rem_1fr]">
          <nav className="lg:sticky lg:top-20 lg:self-start" aria-label="File stages">
            <ol className="flex gap-2 overflow-x-auto pb-2 lg:flex-col lg:gap-0 lg:overflow-visible lg:border-l lg:border-[#c4a35a]/40 lg:pb-0">
              {STAGES.map((s) => {
                const done = file.stageDone[s.id as keyof typeof file.stageDone];
                const active = stage === s.id;
                return (
                  <li key={s.id}>
                    <button
                      type="button"
                      onClick={() => setStage(s.id)}
                      className={`flex min-w-[9.5rem] items-baseline gap-3 px-3 py-2.5 text-left lg:min-w-0 lg:-ml-px lg:border-l-2 ${
                        active ? "border-[#8a6d28] bg-white/60 text-ink" : "border-transparent text-muted hover:text-ink"
                      }`}
                    >
                      <span className="font-[family-name:var(--font-display)] text-xs text-[#8a6d28]">{s.n}</span>
                      <span className="text-sm font-semibold">{s.title}</span>
                      {done && <span className="ml-auto text-[10px] font-semibold uppercase tracking-wide text-leaf">Done</span>}
                    </button>
                  </li>
                );
              })}
            </ol>
          </nav>

          <div className="file-jacket rounded-sm border border-[#c4a35a]/30 px-5 py-6 md:px-8 md:py-8">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#8a6d28]">
              Stage {currentStage.n}
            </p>
            <h2 className="mt-1 font-[family-name:var(--font-display)] text-2xl font-semibold">{currentStage.title}</h2>

            {stage === "situation" && (
              <Situation money={money} file={file} buyer={buyer} />
            )}

            {stage === "documents" && (
              <Documents
                docs={data.documents || []}
                file={file}
                busy={busy}
                sendBackId={sendBackId}
                sendBackNote={sendBackNote}
                onOpen={openDoc}
                onAccept={(d) => reviewDoc(d, "accepted")}
                onSendBackStart={(d) => {
                  setSendBackId(d.document_id || null);
                  setSendBackNote("");
                }}
                onSendBackNote={setSendBackNote}
                onSendBackConfirm={(d) => reviewDoc(d, "requires_replacement", sendBackNote)}
                onSendBackCancel={() => setSendBackId(null)}
              />
            )}

            {stage === "products" && <Products money={money} file={file} />}

            {stage === "readiness" && (
              <ReadinessCosts
                money={money}
                hasProduct={Boolean(data.case.preferred_product_id)}
                productName={data.case.preferred_product_name}
                fees={productFees}
                funding={funding}
                caseId={data.case.id}
                onRefreshFunding={() =>
                  api<FundingSnapshot>(`/api/v1/advisor/cases/${data.case.id}/funding`)
                    .then(setFunding)
                    .catch(() => undefined)
                }
              />
            )}

            {stage === "lender" && (
              <LenderDesk
                data={data}
                file={file}
                working={working}
                busy={busy}
                extraAsk={extraAsk}
                onExtraAsk={setExtraAsk}
                onChoose={setProduct}
                onRecord={recordLender}
              />
            )}

            {stage === "work" && (
              <WorkList
                suggestions={data.suggestions || []}
                busy={busy}
                onResolve={resolveSuggestion}
              />
            )}

            {stage === "notes" && (
              <Notes
                notes={data.notes || []}
                note={note}
                visibility={noteVis}
                busy={busy === "note"}
                onChange={setNote}
                onVisibility={setNoteVis}
                onSubmit={addNote}
              />
            )}

            {stage === "advance" && (
              <Advance
                working={working}
                status={status}
                nextAction={nextAction}
                suggested={file.suggestedStatus}
                blockers={file.blockers}
                canMarkReady={file.canMarkReady}
                busy={busy}
                current={data.case.status}
                onStatus={setStatus}
                onNextAction={setNextAction}
                onSubmit={saveAdvance}
                onMarkReady={markReady}
              />
            )}
          </div>
        </div>
      </div>

      {working && stage !== "advance" && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#c4a35a]/30 bg-[#f7f4ea]/95 px-5 py-3 backdrop-blur md:hidden">
          <button
            type="button"
            disabled={!file.canMarkReady || busy === "ready"}
            onClick={markReady}
            className="w-full rounded-sm bg-ink px-4 py-2.5 text-sm font-semibold text-paper disabled:opacity-40"
          >
            Ready for admin
          </button>
        </div>
      )}
    </div>
  );
}
