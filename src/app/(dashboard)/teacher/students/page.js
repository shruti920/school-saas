"use client";

import { useState } from "react";
import { DataTable, PageHeader, Select } from "@/components/erp/ui";
import { classOptions, sectionOptions, useStudents } from "@/features/erp/hooks";
import useTeacherScope from "@/features/teacher/useTeacherScope";
import { classLabel } from "@/lib/erp";

export default function TeacherStudents() {
  const scope = useTeacherScope();
  const students = useStudents();
  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const rows = (students.data || []).filter((s) => scope.sectionIds.has(s.section_id) && (!classId || s.class_id === classId) && (!sectionId || s.section_id === sectionId));
  return (
    <div className="space-y-6">
      <PageHeader title="My students" description="Students in the classes you teach, with parent contact details." />
      <DataTable
        rows={rows}
        loading={students.isLoading || scope.loading}
        error={students.error}
        searchKeys={["full_name", "admission_no", "roll_no", "guardian_name"]}
        toolbar={
          <>
            <Select className="w-40" value={classId} onChange={(e) => { setClassId(e.target.value); setSectionId(""); }} options={classOptions(scope.classes)} placeholder="All classes" />
            <Select className="w-36" value={sectionId} onChange={(e) => setSectionId(e.target.value)} options={sectionOptions(scope.classes, classId)} placeholder="All sections" disabled={!classId} />
          </>
        }
        columns={[
          { key: "roll_no", label: "Roll" },
          { key: "full_name", label: "Name", render: (s) => <span className="font-medium">{s.full_name}</span> },
          { key: "class", label: "Class", render: (s) => classLabel(s.class, s.section) },
          { key: "admission_no", label: "Adm. no." },
          { key: "guardian_name", label: "Parent" },
          { key: "guardian_phone", label: "Phone", render: (s) => (s.guardian_phone ? <a className="hover:text-primary" href={`tel:${s.guardian_phone}`}>{s.guardian_phone}</a> : "—") },
        ]}
      />
    </div>
  );
}
