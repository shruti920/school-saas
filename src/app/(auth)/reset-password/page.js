"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Field, Spinner, TextInput } from "@/components/erp/ui";
import { supabase } from "@/lib/supabase/client";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    // The email link signs the user in with a recovery session.
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" || session) setReady(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  async function onSubmit(e) {
    e.preventDefault();
    if (password !== confirm) return setError("Passwords do not match.");
    setBusy(true);
    setError("");
    const { error: err } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (err) return setError(err.message);
    router.replace("/login");
  }

  if (!ready) {
    return <p className="text-sm text-muted-foreground">Open this page from the link in your password reset email.</p>;
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <h1 className="text-2xl">Set a new password</h1>
      <Field label="New password" required hint="At least 8 characters">
        <TextInput type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} />
      </Field>
      <Field label="Confirm password" required>
        <TextInput type="password" required minLength={8} value={confirm} onChange={(e) => setConfirm(e.target.value)} />
      </Field>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      <Button className="w-full" size="lg" type="submit" disabled={busy}>
        {busy ? <Spinner className="text-primary-foreground" /> : null} Update password
      </Button>
    </form>
  );
}
