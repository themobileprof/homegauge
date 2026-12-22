"use client";

import Link from "next/link";
import { FormEvent, Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AuthInput, AuthShell, safeNext } from "@/components/auth-shell";
import { Button } from "@/components/ui/kit";
import { apiBase } from "@/lib/api";
import { useAuth } from "@/lib/auth";

export default function RegisterPage() {
  return (
    <Suspense>
      <RegisterForm />
    </Suspense>
  );
}

function RegisterForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"), "/app/assessment");
  const { refresh } = useAuth();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function post(path: string, body: unknown) {
    const res = await fetch(`${apiBase}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "Something went wrong");
    return data;
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (password.length < 8) {
      setError("Use at least 8 characters for your password.");
      return;
    }
    setBusy(true);
    try {
      await post("/api/v1/auth/register", { full_name: fullName.trim(), email: email.trim(), password });
      // Sign straight in, so the next screen is the plan, not another form.
      await post("/api/v1/auth/login", { email: email.trim(), password });
      await refresh();
      router.push(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create your account.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell
      title="Start your home plan"
      subtitle="Free account. Then a few taps to see your fit."
      perks={[
        { icon: "clock", text: "2 minutes" },
        { icon: "shield", text: "Free" },
        { icon: "lock", text: "Private" },
      ]}
    >
      <form onSubmit={onSubmit} className="space-y-4">
        <AuthInput label="Your name" icon="user" value={fullName} onChange={setFullName} autoComplete="name" />
        <AuthInput label="Email" icon="mail" type="email" inputMode="email" value={email} onChange={setEmail} autoComplete="email" />
        <AuthInput label="Password" icon="lock" type="password" value={password} onChange={setPassword} autoComplete="new-password" hint="At least 8 characters" />
        {error && (
          <p role="alert" className="rounded-2xl bg-[color:var(--danger)]/10 px-4 py-3 text-sm font-medium text-[color:var(--danger)]">
            {error}
          </p>
        )}
        <Button type="submit" size="lg" block disabled={busy} iconRight="arrowRight">
          {busy ? "Creating…" : "Create account"}
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-muted">
        Have an account?{" "}
        <Link href={`/login?next=${encodeURIComponent(next)}`} className="font-semibold text-leaf">
          Sign in
        </Link>
      </p>
    </AuthShell>
  );
}
