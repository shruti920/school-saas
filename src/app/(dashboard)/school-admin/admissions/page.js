"use client";

import { useState } from "react";
import { UserCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import CrudManager, { FormModal } from "@/components/erp/CrudManager";
import { PageHeader, Select, StatusBadge } from "@/components/erp/ui";
import useAuth from "@/features/auth/hooks/useAuth";
import { run, useAction, useClasses } from "@/features/erp/hooks";
import { studentDefaults, studentFields, studentToRow } from "@/features/erp/studentForm";
import { supabase } from "@/lib/supabase/client";
import { formatDate } from "@/lib/erp";

const STATUSES = [
  { value: "new", label: "New" },
  { value: "contacted", label: "Contacted" },
  { value: "converted", label: "Admitted" },
  { value: "rejected", label: "Closed / rejected" },
];

export default function AdmissionsPage() {
  const { schoolId } = useAuth();
  const [status, setStatus] = useState("");
  const [converting, setConverting] = useState(null);
  const { data: classes } = useClasses();

  const convert = useAction(
    async (v) => {
      await run(supabase.from("students").insert({ ...studentToRow(v), school_id: schoolId }));
      await run(supabase.from("admission_enquiries").update({ status: "converted" }).eq("id", converting?.id));
    },
    { success: "Student admitted from enquiry", invalidate: ["admission_enquiries", "students", "dashboard"], onSuccess: () => setConverting(null) }
  );

  return (
    <div className="space-y-6">
      <PageHeader title="Admission enquiries" description="Leads from the website enquiry form and walk-ins. Follow up, then admit them as students." />

      <CrudManager
        table="admission_enquiries"
        queryKey={["admission_enquiries", status]}
        filters={{ status: status || undefined }}
        entityName="enquiry"
        addLabel="Add walk-in enquiry"
        searchKeys={["student_name", "parent_name", "phone", "email", "class_applying_for"]}
        toolbar={<Select className="w-40" value={status} onChange={(e) => setStatus(e.target.value)} options={STATUSES} placeholder="All statuses" />}
        columns={[
          { key: "created_at", label: "Received", render: (r) => formatDate(r.created_at) },
          { key: "student_name", label: "Student", render: (r) => <span className="font-medium">{r.student_name}</span> },
          { key: "class_applying_for", label: "Class" },
          { key: "parent_name", label: "Parent" },
          { key: "phone", label: "Contact", render: (r) => [r.phone, r.email].filter(Boolean).join(" · ") },
          { key: "message", label: "Message", className: "max-w-xs truncate", render: (r) => <span title={r.message}>{r.message || "—"}</span> },
          { key: "status", label: "Status", render: (r) => <StatusBadge status={r.status} /> },
        ]}
        rowActions={(r) =>
          r.status !== "converted" ? (
            <Button size="sm" variant="outline" onClick={() => setConverting(r)}>
              <UserCheck /> Admit
            </Button>
          ) : null
        }
        fields={[
          { name: "student_name", label: "Student name", required: true },
          { name: "class_applying_for", label: "Class applying for" },
          { name: "parent_name", label: "Parent name", required: true },
          { name: "phone", label: "Phone", type: "tel", required: true },
          { name: "email", label: "Email", type: "email" },
          { name: "status", label: "Status", type: "select", options: STATUSES, placeholder: undefined },
          { name: "message", label: "Notes", type: "textarea" },
        ]}
        defaults={{ status: "new" }}
        toRow={(v) => ({
          student_name: v.student_name,
          class_applying_for: v.class_applying_for || null,
          parent_name: v.parent_name,
          phone: v.phone,
          email: v.email || null,
          status: v.status || "new",
          message: v.message || null,
        })}
      />

      <FormModal
        open={!!converting}
        onClose={() => setConverting(null)}
        title={`Admit ${converting?.student_name || ""}`}
        description="Creates the student record and marks the enquiry as admitted."
        fields={studentFields(classes)}
        initial={converting ? { ...studentDefaults(), full_name: converting?.student_name, guardian_name: converting?.parent_name, guardian_phone: converting?.phone } : null}
        onSubmit={(v) => convert.mutate(v)}
        busy={convert.isPending}
        submitLabel="Admit student"
        size="lg"
      />
    </div>
  );
}
