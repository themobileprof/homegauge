"use client";

import Link from "next/link";
import { FormEvent, Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AuthInput, AuthShell, safeNext } from "@/components/auth-shell";
import { Button } from "@/components/ui/kit";
import { apiBase } from "@/lib/api";
import { homeForRole, useAuth, type Role } from "@/lib/auth";

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const { user, loading, refresh } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // Buyers go back to where they were heading; staff always land in their own workspace.
  const destination = (role: Role) => (role === "CUSTOMER" ? safeNext(params.get("next"), "/app") : homeForRole(role));

  useEffect(() => {
    if (!loading && user) router.replace(destination(user.role));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once the session is known
  }, [loading, user]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const res = await fetch(`${apiBase}/api/v1/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Could not sign in");
        return;
      }
      const role = (data.user?.role || "CUSTOMER") as Role;
      await refresh();
      router.push(destination(role));
    } catch {
      setError("Could not reach HomeOwners. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell title="Welcome back" subtitle="Pick up your home plan where you left it.">
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <AuthInput label="Email" icon="mail" inputMode="email" value={email} onChange={setEmail} autoComplete="username" />
        <AuthInput label="Password" icon="lock" type="password" value={password} onChange={setPassword} autoComplete="current-password" />
        {error && (
          <p role="alert" className="rounded-2xl bg-[color:var(--danger)]/10 px-4 py-3 text-sm font-medium text-[color:var(--danger)]">
            {error}
          </p>
        )}
        <Button type="submit" size="lg" block disabled={busy} iconRight="arrowRight">
          {busy ? "Signing in…" : "Sign in"}
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-muted">
        New here?{" "}
        <Link href="/register" className="font-semibold text-leaf">
          Start your home plan
        </Link>
      </p>
    </AuthShell>
  );
}
