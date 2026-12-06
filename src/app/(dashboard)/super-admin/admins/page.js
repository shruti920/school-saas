"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { KeyRound, Plus, Power } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FormModal } from "@/components/erp/CrudManager";
import CredentialsDialog from "@/components/erp/CredentialsDialog";
import { ConfirmDialog, DataTable, PageHeader, StatusBadge } from "@/components/erp/ui";
import { run, useAction } from "@/features/erp/hooks";
import { useSchools } from "@/features/erp/franchise";
import { createLogin, resetPassword, setActive } from "@/features/erp/userApi";
import { supabase } from "@/lib/supabase/client";
import { errorMessage } from "@/lib/erp";

export default function AdminsPage() {
  const [adding, setAdding] = useState(false);
  const [toggling, setToggling] = useState(null);
  const [creds, setCreds] = useState(null);
  const schools = useSchools();
  const admins = useQuery({
    queryKey: ["admins"],
    queryFn: () => run(supabase.from("profiles").select("id, full_name, email, phone, is_active, school:schools(name, state)").eq("role", "admin").order("full_name")),
  });

  const create = useAction((v) => createLogin({ ...v, role: "admin", password: v.password || undefined }), {
    success: "School admin created",
    invalidate: ["admins", "franchise-overview"],
    onSuccess: (res) => {
      setAdding(false);
      if (res.password) setCreds({ email: res.email, password: res.password });
    },
  });
  const toggle = useAction((a) => setActive(a.id, !a.is_active), { success: "Updated", invalidate: ["admins"], onSuccess: () => setToggling(null) });

  return (
    <div className="space-y-6">
      <PageHeader
        title="School admins"
        description="Principals / admins who run each school. They then create their own teachers, staff, students and parents."
        actions={
          <Button onClick={() => setAdding(true)}>
            <Plus /> Add school admin
          </Button>
        }
      />
      <DataTable
        rows={admins.data}
        loading={admins.isLoading}
        error={admins.error}
        searchKeys={["full_name", "email", (r) => r.school?.name]}
        columns={[
          { key: "full_name", label: "Name", render: (r) => <span className="font-medium">{r.full_name}</span> },
          { key: "school", label: "School", render: (r) => (r.school ? `${r.school.name} (${r.school.state})` : "—") },
          { key: "email", label: "Email" },
          { key: "phone", label: "Phone" },
          { key: "is_active", label: "Status", render: (r) => <StatusBadge status={r.is_active ? "active" : "inactive"} /> },
          {
            key: "_a",
            label: "",
            className: "w-px",
            render: (r) => (
              <div className="flex gap-1">
                <Button
                  size="icon-sm"
                  variant="ghost"
                  title="Reset password"
                  aria-label="Reset password"
                  onClick={async () => {
                    try {
                      const res = await resetPassword(r.id);
                      setCreds({ email: r.email, password: res.password });
                    } catch (e) {
                      toast.error(errorMessage(e));
                    }
                  }}
                >
                  <KeyRound />
                </Button>
                <Button size="icon-sm" variant="ghost" title={r.is_active ? "Disable" : "Enable"} aria-label="Toggle" onClick={() => setToggling(r)}>
                  <Power className={r.is_active ? "text-destructive" : "text-emerald-500"} />
                </Button>
              </div>
            ),
          },
        ]}
      />
      <FormModal
        open={adding}
        onClose={() => setAdding(false)}
        title="Add school admin"
        description="Leave the password empty to generate one."
        fields={[
          { name: "school_id", label: "School", type: "select", required: true, full: true, options: (schools.data || []).map((s) => ({ value: s.id, label: `${s.name} (${s.state})` })) },
          { name: "full_name", label: "Full name", required: true },
          { name: "designation", label: "Designation", placeholder: "Principal" },
          { name: "email", label: "Email", type: "email", required: true },
          { name: "phone", label: "Phone", type: "tel" },
          { name: "password", label: "Password (optional)", full: true },
        ]}
        initial={adding ? { designation: "Principal" } : null}
        onSubmit={(v) => create.mutate(v)}
        busy={create.isPending}
        submitLabel="Create admin"
      />
      <ConfirmDialog
        open={!!toggling}
        onClose={() => setToggling(null)}
        onConfirm={() => toggle.mutate(toggling)}
        busy={toggle.isPending}
        title={toggling?.is_active ? "Disable this admin?" : "Enable this admin?"}
        message={toggling?.is_active ? "They will not be able to sign in." : "They will be able to sign in again."}
        confirmLabel={toggling?.is_active ? "Disable" : "Enable"}
      />
      <CredentialsDialog creds={creds} onClose={() => setCreds(null)} />
    </div>
  );
}
