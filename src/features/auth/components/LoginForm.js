"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Field, Spinner, TextInput } from "@/components/erp/ui";
import { supabase } from "@/lib/supabase/client";
import { homeForRole } from "@/lib/erp";

function safeNext(next) {
  // Only allow same-site relative paths.
  return next && next.startsWith("/") && !next.startsWith("//") ? next : null;
}

export default function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const { data, error: signInError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (signInError) throw signInError;

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("role, is_active")
        .eq("id", data.user.id)
        .maybeSingle();
      if (profileError) throw profileError;
      if (!profile) throw new Error("Your account is not linked to a school profile yet. Contact your school admin.");
      if (!profile.is_active) {
        await supabase.auth.signOut();
        throw new Error("Your account has been deactivated. Contact the school office.");
      }

      const home = homeForRole(profile.role);
      const next = safeNext(params.get("next"));
      router.replace(next && next.startsWith(home) ? next : home);
      router.refresh();
    } catch (err) {
      setError(err.message === "Invalid login credentials" ? "Incorrect email or password." : err.message);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <div>
        <h1 className="text-2xl">Sign in</h1>
        <p className="mt-1 text-sm text-muted-foreground">Admins, staff, teachers, students and parents all sign in here.</p>
      </div>

      <Field label="Email" required>
        <TextInput type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@school.edu" />
      </Field>

      <Field label="Password" required>
        <TextInput type="password" autoComplete="current-password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} />
      </Field>

      {error ? <p className="border border-destructive/40 bg-destructive/10 p-2 text-sm text-destructive">{error}</p> : null}

      <Button className="w-full" size="lg" type="submit" disabled={busy}>
        {busy ? <Spinner className="text-primary-foreground" /> : null}
        {busy ? "Signing in…" : "Sign in"}
      </Button>

      <div className="flex justify-between text-sm">
        <Link href="/forgot-password" className="text-primary hover:underline">
          Forgot password?
        </Link>
        <Link href="/" className="text-muted-foreground hover:text-foreground">
          Back to website
        </Link>
      </div>
    </form>
  );
}
