"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { FormFields } from "@/components/erp/CrudManager";
import { DataTable, ErrorBlock, LoadingBlock, PageHeader, Panel, Spinner, TabBar } from "@/components/erp/ui";
import useAuth from "@/features/auth/hooks/useAuth";
import { run, useAction } from "@/features/erp/hooks";
import { supabase } from "@/lib/supabase/client";
import { formatDateTime } from "@/lib/erp";

const FIELDS = [
  { name: "name", label: "School name", required: true, full: true },
  { name: "state", label: "State", required: true, disabled: true, hint: "Set by head office" },
  {
    name: "board_type",
    label: "Board",
    type: "select",
    required: true,
    options: [
      { value: "CBSE", label: "CBSE" },
      { value: "ICSE", label: "ICSE" },
      { value: "STATE", label: "State board" },
    ],
  },
  { name: "address", label: "Address", type: "textarea" },
  { name: "academic_year_start", label: "Academic year starts", type: "date", required: true },
  { name: "academic_year_end", label: "Academic year ends", type: "date", required: true },
];

function ProfileForm({ school }) {
  const { refreshProfile } = useAuth();
  const [values, setValues] = useState(school);
  const save = useAction(
    () =>
      run(
        supabase
          .from("schools")
          .update({ name: values.name.trim(), board_type: values.board_type, address: values.address || null, academic_year_start: values.academic_year_start, academic_year_end: values.academic_year_end })
          .eq("id", school.id)
      ),
    { success: "School profile saved", invalidate: ["school"], onSuccess: () => refreshProfile() }
  );
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
    >
      <FormFields fields={FIELDS} values={values} onChange={setValues} />
      <Button type="submit" disabled={save.isPending}>
        {save.isPending ? <Spinner className="text-primary-foreground" /> : null} Save
      </Button>
    </form>
  );
}

function AuditLog() {
  const { schoolId } = useAuth();
  const q = useQuery({
    queryKey: ["audit_log", schoolId],
    queryFn: () => run(supabase.from("audit_log").select("*, actor:profiles(full_name)").eq("school_id", schoolId).order("created_at", { ascending: false }).limit(200)),
  });
  return (
    <DataTable
      rows={q.data}
      loading={q.isLoading}
      error={q.error}
      columns={[
        { key: "created_at", label: "When", render: (r) => formatDateTime(r.created_at) },
        { key: "actor", label: "Who", render: (r) => r.actor?.full_name || "System" },
        { key: "action", label: "Action", render: (r) => r.action.replace(/_/g, " ") },
        { key: "details", label: "Details", render: (r) => (r.new_data ? Object.values(r.new_data).join(" · ") : "—") },
      ]}
    />
  );
}

export default function SettingsPage() {
  const { schoolId } = useAuth();
  const [tab, setTab] = useState("profile");
  const school = useQuery({ queryKey: ["school", schoolId], queryFn: () => run(supabase.from("schools").select("*").eq("id", schoolId).single()), enabled: !!schoolId });
  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader title="School settings" />
      <TabBar
        tabs={[
          { value: "profile", label: "School profile" },
          { value: "audit", label: "Activity log" },
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === "profile" ? (
        <Panel>{school.error ? <ErrorBlock error={school.error} /> : school.isLoading ? <LoadingBlock /> : <ProfileForm key={school.data.updated_at} school={school.data} />}</Panel>
      ) : (
        <AuditLog />
      )}
    </div>
  );
}
