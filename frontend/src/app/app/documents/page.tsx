"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon, type IconName } from "@/components/ui/icons";
import { Card, LinkButton, Pill, Ring, type PillTone } from "@/components/ui/kit";
import { api, apiBase } from "@/lib/api";

type Item = {
  document_type_code: string;
  label: string;
  category: string;
  required: boolean;
  instructions: string;
  status: string;
  document_id?: string;
  review_notes?: string;
};

const categoryIcon: Record<string, IconName> = {
  identity: "user",
  income: "wallet",
  property: "home",
  banking: "bank",
};

function statusBadge(status: string): { label: string; tone: PillTone; icon: IconName } {
  switch (status) {
    case "accepted":
      return { label: "Approved", tone: "good", icon: "checkCircle" };
    case "uploaded":
    case "under_review":
      return { label: "Being checked", tone: "info", icon: "clock" };
    case "requires_replacement":
    case "rejected":
      return { label: "New copy needed", tone: "bad", icon: "alert" };
    case "expired":
      return { label: "Expired", tone: "bad", icon: "alert" };
    default:
      return { label: "To upload", tone: "muted", icon: "upload" };
  }
}

export default function DocumentsPage() {
  const [items, setItems] = useState<Item[]>([]);
  const [appID, setAppID] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [justUploaded, setJustUploaded] = useState("");

  async function load() {
    const data = await api<{ application_id: string; items: Item[] }>("/api/v1/documents/checklist");
    setAppID(data.application_id);
    setItems(data.items || []);
  }

  useEffect(() => {
    // No checklist yet (no check or loan chosen) shows the friendly empty state below.
    load()
      .catch(() => setAppID(""))
      .finally(() => setLoaded(true));
  }, []);

  async function onUpload(code: string, fileObj: File | null) {
    if (!fileObj || !appID) return;
    if (fileObj.size > 10 * 1024 * 1024) {
      setError("That file is over 10MB. Try a smaller photo or PDF.");
      return;
    }
    setBusy(code);
    setError("");
    try {
      const fd = new FormData();
      fd.append("application_id", appID);
      fd.append("document_type_code", code);
      fd.append("file", fileObj);
      const res = await fetch(`${apiBase}/api/v1/documents/upload`, { method: "POST", credentials: "include", body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Upload failed");
      setJustUploaded(code);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setBusy(null);
    }
  }

  const required = items.filter((i) => i.required);
  const done = required.filter((i) => i.status !== "not_started").length;
  const approved = required.filter((i) => i.status === "accepted").length;
  const pct = required.length ? (done / required.length) * 100 : 0;

  // Papers about you can go in today; papers about the home come once you've found one.
  const now = items.filter((i) => i.category !== "property");
  const later = items.filter((i) => i.category === "property");
  const fixFirst = (list: Item[]) =>
    [...list].sort((a, b) => rank(a) - rank(b) || Number(b.required) - Number(a.required));

  if (loaded && !appID && !error) {
    return (
      <div className="mx-auto max-w-lg px-5 py-16 text-center">
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-leaf/10 text-leaf">
          <Icon name="doc" size={32} />
        </span>
        <h1 className="mt-5 font-[family-name:var(--font-display)] text-2xl font-semibold">Your checklist comes after your check</h1>
        <p className="mt-2 text-muted">Pick a loan and we&apos;ll show exactly which papers it needs.</p>
        <LinkButton href="/app/assessment" size="lg" className="mt-6" iconRight="arrowRight">
          Start my check
        </LinkButton>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-5 pb-28 pt-5">
      <Link href="/app" className="inline-flex items-center gap-1 text-sm font-semibold text-leaf">
        <Icon name="arrowLeft" size={16} /> My plan
      </Link>

      <Card className="mt-4 flex items-center gap-5">
        <Ring value={pct} size={96} stroke={10}>
          <span className="font-[family-name:var(--font-display)] text-2xl font-semibold">
            {done}/{required.length || items.length}
          </span>
        </Ring>
        <div>
          <h1 className="font-[family-name:var(--font-display)] text-2xl font-semibold leading-tight">My papers</h1>
          <p className="mt-1 text-sm text-muted">
            {approved} approved · photo or PDF, up to 10MB
          </p>
        </div>
      </Card>

      {error && (
        <p role="alert" className="mt-4 rounded-2xl bg-[color:var(--danger)]/10 px-4 py-3 text-sm font-medium text-[color:var(--danger)]">
          {error}
        </p>
      )}

      {!loaded && <div className="mt-6 h-40 animate-pulse rounded-3xl bg-white/70" />}

      {now.length > 0 && (
        <Group title="About you" sub="Upload these now" icon="user">
          {fixFirst(now).map((i) => (
            <DocRow key={i.document_type_code} item={i} busy={busy === i.document_type_code} fresh={justUploaded === i.document_type_code} onUpload={onUpload} />
          ))}
        </Group>
      )}

      {later.length > 0 && (
        <Group title="About the home" sub="Once you've found a place — the seller gives you these" icon="home">
          {fixFirst(later).map((i) => (
            <DocRow key={i.document_type_code} item={i} busy={busy === i.document_type_code} fresh={justUploaded === i.document_type_code} onUpload={onUpload} />
          ))}
        </Group>
      )}
    </div>
  );
}

function rank(i: Item) {
  if (i.status === "requires_replacement" || i.status === "rejected" || i.status === "expired") return 0;
  if (i.status === "not_started") return 1;
  if (i.status === "accepted") return 3;
  return 2;
}

function Group({ title, sub, icon, children }: { title: string; sub: string; icon: IconName; children: React.ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="flex items-center gap-2 text-lg font-semibold">
        <Icon name={icon} className="text-leaf" /> {title}
      </h2>
      <p className="text-sm text-muted">{sub}</p>
      <div className="mt-3 space-y-3">{children}</div>
    </section>
  );
}

function DocRow({ item, busy, fresh, onUpload }: { item: Item; busy: boolean; fresh: boolean; onUpload: (code: string, f: File | null) => void }) {
  const badge = statusBadge(item.status);
  const needsFile = item.status === "not_started" || badge.tone === "bad";
  const icon = categoryIcon[item.category] || "doc";
  return (
    <Card className={`p-4 ${badge.tone === "bad" ? "border-[color:var(--danger)]/30" : ""} ${fresh ? "ring-2 ring-leaf/30" : ""}`}>
      <div className="flex items-start gap-3">
        <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${item.status === "accepted" ? "bg-leaf text-white" : "bg-paper-2 text-ink-soft"}`}>
          <Icon name={item.status === "accepted" ? "check" : icon} size={22} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold leading-tight">{item.label}</p>
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            <Pill tone={badge.tone} icon={badge.icon}>
              {badge.label}
            </Pill>
            {!item.required && <span className="text-xs font-semibold text-muted">Optional</span>}
          </div>
        </div>
      </div>
      {item.review_notes && badge.tone === "bad" && <p className="mt-3 rounded-2xl bg-[color:var(--danger)]/8 px-3 py-2 text-sm">{item.review_notes}</p>}
      {item.instructions && (
        <details className="mt-3 text-sm">
          <summary className="cursor-pointer list-none font-semibold text-leaf marker:content-none">What counts?</summary>
          <p className="mt-1 text-muted">{item.instructions}</p>
        </details>
      )}
      {item.status !== "accepted" && (
        <label
          className={`mt-3 flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-2xl text-sm font-semibold transition active:scale-[0.98] ${
            needsFile ? "bg-leaf text-white hover:bg-leaf-deep" : "border border-[color:var(--line)] bg-white text-ink"
          } ${busy ? "pointer-events-none opacity-60" : ""}`}
        >
          <Icon name={busy ? "clock" : "upload"} size={18} />
          {busy ? "Uploading…" : needsFile ? "Upload photo or PDF" : "Replace file"}
          <input
            type="file"
            accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
            className="hidden"
            disabled={busy}
            onChange={(e) => onUpload(item.document_type_code, e.target.files?.[0] || null)}
          />
        </label>
      )}
    </Card>
  );
}
