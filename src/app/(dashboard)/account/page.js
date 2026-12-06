"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useQuery } from "@tanstack/react-query";
import { DataTable, EmptyState, Field, KeyValue, PageHeader, Panel, Spinner, StatusBadge, TextInput } from "@/components/erp/ui";
import Payslip from "@/features/erp/Payslip";
import { run } from "@/features/erp/hooks";
import useAuth from "@/features/auth/hooks/useAuth";
import { supabase } from "@/lib/supabase/client";
import { ROLE_LABELS, errorMessage, formatCurrency, formatDate, formatMonth } from "@/lib/erp";

function MyPayslips({ profile, schoolName }) {
  const [slip, setSlip] = useState(null);
  const q = useQuery({
    queryKey: ["my-payslips", profile.id],
    queryFn: () => run(supabase.from("payroll_runs").select("*").eq("staff_profile_id", profile.id).neq("status", "draft").order("month", { ascending: false })),
  });
  return (
    <Panel title="My payslips" bodyClassName="p-0 sm:p-4">
      <DataTable
        rows={q.data}
        loading={q.isLoading}
        error={q.error}
        columns={[
          { key: "month", label: "Month", render: (r) => formatMonth(r.month) },
          { key: "net_pay", label: "Net pay", render: (r) => formatCurrency(r.net_pay) },
          { key: "status", label: "Status", render: (r) => <StatusBadge status={r.status} /> },
          { key: "_a", label: "", className: "w-px", render: (r) => <Button size="sm" variant="ghost" onClick={() => setSlip(r)}>View</Button> },
        ]}
        empty={<EmptyState title="No payslips yet" />}
      />
      <Payslip run={slip ? { ...slip, staff: profile } : null} onClose={() => setSlip(null)} schoolName={schoolName} />
    </Panel>
  );
}

export default function AccountPage() {
  const { user, profile, school, refreshProfile } = useAuth();
  const [name, setName] = useState(profile.full_name || "");
  const [phone, setPhone] = useState(profile.phone || "");
  const [savingProfile, setSavingProfile] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [savingPw, setSavingPw] = useState(false);

  async function saveProfile(e) {
    e.preventDefault();
    setSavingProfile(true);
    const { error } = await supabase.from("profiles").update({ full_name: name.trim(), phone: phone.trim() || null }).eq("id", profile.id);
    setSavingProfile(false);
    if (error) return toast.error(errorMessage(error));
    toast.success("Profile updated");
    refreshProfile();
  }

  async function savePassword(e) {
    e.preventDefault();
    if (password !== confirm) return toast.error("Passwords do not match");
    setSavingPw(true);
    const { error } = await supabase.auth.updateUser({ password });
    setSavingPw(false);
    if (error) return toast.error(errorMessage(error));
    setPassword("");
    setConfirm("");
    toast.success("Password changed");
  }

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader title="My account" description="Your profile and sign-in details." />

      <Panel title="Account">
        <KeyValue
          items={[
            ["Email", user.email],
            ["Role", ROLE_LABELS[profile.role]],
            ["School", school?.name || (profile.role === "super_admin" ? "All schools" : "—")],
            ["Member since", formatDate(profile.created_at)],
          ]}
        />
      </Panel>

      <Panel title="Profile">
        <form onSubmit={saveProfile} className="grid gap-3 sm:grid-cols-2">
          <Field label="Full name" required>
            <TextInput required value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Phone">
            <TextInput type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </Field>
          <div className="sm:col-span-2">
            <Button type="submit" disabled={savingProfile}>
              {savingProfile ? <Spinner className="text-primary-foreground" /> : null} Save profile
            </Button>
          </div>
        </form>
      </Panel>

      {!["student", "parent", "super_admin"].includes(profile.role) ? <MyPayslips profile={profile} schoolName={school?.name} /> : null}

      <Panel title="Change password">
        <form onSubmit={savePassword} className="grid gap-3 sm:grid-cols-2">
          <Field label="New password" required hint="At least 8 characters">
            <TextInput type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
          </Field>
          <Field label="Confirm new password" required>
            <TextInput type="password" required minLength={8} value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" />
          </Field>
          <div className="sm:col-span-2">
            <Button type="submit" disabled={savingPw}>
              {savingPw ? <Spinner className="text-primary-foreground" /> : null} Change password
            </Button>
          </div>
        </form>
      </Panel>
    </div>
  );
}
