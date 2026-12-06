"use client";

import { useState } from "react";
import { Pencil, Plus, KeyRound, Power } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FormModal } from "@/components/erp/CrudManager";
import CredentialsDialog from "@/components/erp/CredentialsDialog";
import { Badge, ConfirmDialog, DataTable, PageHeader, Select, StatusBadge } from "@/components/erp/ui";
import useAuth from "@/features/auth/hooks/useAuth";
import { run, useAction, useStaff } from "@/features/erp/hooks";
import { createLogin, resetPassword, setActive } from "@/features/erp/userApi";
import { supabase } from "@/lib/supabase/client";
import { ROLE_LABELS, errorMessage } from "@/lib/erp";

const STAFF_ROLE_OPTIONS = ["teacher", "accountant", "front_office", "librarian", "transport_manager"].map((r) => ({ value: r, label: ROLE_LABELS[r] }));

export default function StaffPage() {
  const { profile } = useAuth();
  const [role, setRole] = useState("");
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState(null);
  const [toggling, setToggling] = useState(null);
  const [creds, setCreds] = useState(null);
  const staff = useStaff();

  const rows = (staff.data || []).filter((s) => !role || s.role === role);

  const create = useAction((v) => createLogin({ ...v, password: v.password || undefined }), {
    success: "Staff member added",
    invalidate: ["staff", "dashboard"],
    onSuccess: (res) => {
      setAdding(false);
      if (res.password) setCreds({ email: res.email, password: res.password });
    },
  });

  const update = useAction(
    (v) =>
      run(
        supabase
          .from("profiles")
          .update({ full_name: v.full_name, phone: v.phone || null, designation: v.designation || null, joining_date: v.joining_date || null })
          .eq("id", editing?.id)
      ),
    { success: "Staff details saved", invalidate: ["staff"], onSuccess: () => setEditing(null) }
  );

  const toggle = useAction((s) => setActive(s.id, !s.is_active), {
    success: (_, s) => (s.is_active ? "Account disabled" : "Account enabled"),
    invalidate: ["staff", "dashboard"],
    onSuccess: () => setToggling(null),
  });

  const reset = async (s) => {
    try {
      const res = await resetPassword(s.id);
      setCreds({ email: s.email, password: res.password });
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Staff & logins"
        description="Teachers and office staff. Each person gets their own login with access limited to their role."
        actions={
          <Button onClick={() => setAdding(true)}>
            <Plus /> Add staff member
          </Button>
        }
      />

      <DataTable
        rows={rows}
        loading={staff.isLoading}
        error={staff.error}
        onRetry={staff.refetch}
        searchKeys={["full_name", "email", "phone", "designation"]}
        toolbar={<Select className="w-44" value={role} onChange={(e) => setRole(e.target.value)} options={[{ value: "admin", label: ROLE_LABELS.admin }, ...STAFF_ROLE_OPTIONS]} placeholder="All roles" />}
        columns={[
          { key: "full_name", label: "Name", render: (s) => <span className="font-medium">{s.full_name}</span> },
          { key: "role", label: "Role", render: (s) => <Badge tone={s.role === "admin" ? "primary" : s.role === "teacher" ? "blue" : "gray"}>{ROLE_LABELS[s.role]}</Badge> },
          { key: "designation", label: "Designation" },
          { key: "email", label: "Email" },
          { key: "phone", label: "Phone" },
          { key: "status", label: "Status", render: (s) => <StatusBadge status={s.is_active ? "active" : "inactive"} /> },
          {
            key: "_a",
            label: "",
            className: "w-px",
            render: (s) =>
              s.id === profile.id || s.role === "admin" ? null : (
                <div className="flex gap-1">
                  <Button size="icon-sm" variant="ghost" aria-label="Edit" onClick={() => setEditing(s)}>
                    <Pencil />
                  </Button>
                  <Button size="icon-sm" variant="ghost" aria-label="Reset password" title="Reset password" onClick={() => reset(s)}>
                    <KeyRound />
                  </Button>
                  <Button size="icon-sm" variant="ghost" aria-label={s.is_active ? "Disable" : "Enable"} title={s.is_active ? "Disable login" : "Enable login"} onClick={() => setToggling(s)}>
                    <Power className={s.is_active ? "text-destructive" : "text-emerald-500"} />
                  </Button>
                </div>
              ),
          },
        ]}
      />

      <FormModal
        open={adding}
        onClose={() => setAdding(false)}
        title="Add staff member"
        description="This creates their login. Leave the password empty to generate one."
        fields={[
          { name: "full_name", label: "Full name", required: true },
          { name: "role", label: "Role", type: "select", required: true, options: STAFF_ROLE_OPTIONS },
          { name: "email", label: "Email (login)", type: "email", required: true },
          { name: "phone", label: "Phone", type: "tel" },
          { name: "designation", label: "Designation", placeholder: "e.g. PGT Mathematics" },
          { name: "password", label: "Password (optional)" },
        ]}
        initial={adding ? { role: "teacher" } : null}
        onSubmit={(v) => create.mutate(v)}
        busy={create.isPending}
        submitLabel="Create login"
      />

      <FormModal
        open={!!editing}
        onClose={() => setEditing(null)}
        title="Edit staff member"
        fields={[
          { name: "full_name", label: "Full name", required: true },
          { name: "phone", label: "Phone", type: "tel" },
          { name: "designation", label: "Designation" },
          { name: "joining_date", label: "Joining date", type: "date" },
        ]}
        initial={editing}
        onSubmit={(v) => update.mutate(v)}
        busy={update.isPending}
      />

      <ConfirmDialog
        open={!!toggling}
        onClose={() => setToggling(null)}
        onConfirm={() => toggle.mutate(toggling)}
        busy={toggle.isPending}
        title={toggling?.is_active ? `Disable ${toggling?.full_name}?` : `Enable ${toggling?.full_name}?`}
        message={toggling?.is_active ? "They will no longer be able to sign in. Their records are kept." : "They will be able to sign in again."}
        confirmLabel={toggling?.is_active ? "Disable" : "Enable"}
      />

      <CredentialsDialog creds={creds} onClose={() => setCreds(null)} />
    </div>
  );
}
