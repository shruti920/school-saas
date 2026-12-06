"use client";

import { useState } from "react";
import CrudManager from "@/components/erp/CrudManager";
import { PageHeader, Select, StatusBadge } from "@/components/erp/ui";
import { useSchools } from "@/features/erp/franchise";
import { formatDate } from "@/lib/erp";

const STATUSES = [
  { value: "new", label: "New" },
  { value: "contacted", label: "Contacted" },
  { value: "converted", label: "Admitted" },
  { value: "rejected", label: "Closed" },
];

export default function EnquiriesPage() {
  const schools = useSchools();
  const [schoolId, setSchoolId] = useState("");
  const [status, setStatus] = useState("");
  const schoolOptions = (schools.data || []).map((s) => ({ value: s.id, label: `${s.name} (${s.state})` }));
  return (
    <div className="space-y-6">
      <PageHeader title="Admission enquiries" description="Every lead from the public website, across all schools. Assign unrouted ones to a school." />
      <CrudManager
        table="admission_enquiries"
        scoped={false}
        queryKey={["admission_enquiries", "all", schoolId, status]}
        filters={{ status: status || undefined }}
        modifyQuery={(q) => (schoolId === "none" ? q.is("school_id", null) : schoolId ? q.eq("school_id", schoolId) : q)}
        select="*, school:schools(name)"
        entityName="enquiry"
        canCreate={false}
        searchKeys={["student_name", "parent_name", "phone", "email"]}
        toolbar={
          <>
            <Select className="w-48" value={schoolId} onChange={(e) => setSchoolId(e.target.value)} options={[{ value: "none", label: "Not assigned" }, ...schoolOptions]} placeholder="All schools" />
            <Select className="w-36" value={status} onChange={(e) => setStatus(e.target.value)} options={STATUSES} placeholder="All statuses" />
          </>
        }
        columns={[
          { key: "created_at", label: "Received", render: (r) => formatDate(r.created_at) },
          { key: "student_name", label: "Student", render: (r) => <span className="font-medium">{r.student_name}</span> },
          { key: "class_applying_for", label: "Class" },
          { key: "parent_name", label: "Parent" },
          { key: "phone", label: "Contact", render: (r) => [r.phone, r.email].filter(Boolean).join(" · ") },
          { key: "school", label: "School", render: (r) => r.school?.name || <span className="text-amber-500">Unassigned</span> },
          { key: "status", label: "Status", render: (r) => <StatusBadge status={r.status} /> },
        ]}
        fields={[
          { name: "school_id", label: "Route to school", type: "select", options: schoolOptions, placeholder: "Unassigned", full: true },
          { name: "status", label: "Status", type: "select", options: STATUSES, placeholder: undefined },
          { name: "message", label: "Notes", type: "textarea" },
        ]}
        toRow={(v) => ({ school_id: v.school_id || null, status: v.status, message: v.message || null })}
      />
    </div>
  );
}
