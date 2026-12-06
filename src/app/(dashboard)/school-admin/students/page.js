"use client";

import { useState } from "react";
import Link from "next/link";
import { Plus, Pencil, Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FormModal } from "@/components/erp/CrudManager";
import { DataTable, EmptyState, PageHeader, Select, StatusBadge } from "@/components/erp/ui";
import useAuth from "@/features/auth/hooks/useAuth";
import { classOptions, run, sectionOptions, useAction, useClasses, useStudents } from "@/features/erp/hooks";
import { studentDefaults, studentFields, studentToRow } from "@/features/erp/studentForm";
import { supabase } from "@/lib/supabase/client";
import { classLabel, formatDate } from "@/lib/erp";

export default function StudentsPage() {
  const { schoolId, profile } = useAuth();
  const canWrite = ["admin", "front_office", "accountant"].includes(profile.role);
  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [status, setStatus] = useState("active");
  const [editing, setEditing] = useState(null);

  const { data: classes } = useClasses();
  const students = useStudents({ classId, sectionId, activeOnly: status === "active" });
  const rows = status === "inactive" ? (students.data || []).filter((s) => !s.is_active) : students.data;

  const save = useAction(
    (values) => {
      const row = studentToRow(values);
      return editing?.id
        ? run(supabase.from("students").update(row).eq("id", editing?.id))
        : run(supabase.from("students").insert({ ...row, school_id: schoolId }));
    },
    { success: editing?.id ? "Student updated" : "Student admitted", invalidate: ["students", "dashboard"], onSuccess: () => setEditing(null) }
  );

  const columns = [
    { key: "admission_no", label: "Adm. no." },
    {
      key: "full_name",
      label: "Name",
      render: (s) => (
        <Link href={`/school-admin/students/${s.id}`} className="font-medium hover:text-primary">
          {s.full_name}
        </Link>
      ),
    },
    { key: "class", label: "Class", render: (s) => classLabel(s.class, s.section) },
    { key: "roll_no", label: "Roll" },
    { key: "guardian", label: "Guardian", render: (s) => (s.guardian_name ? `${s.guardian_name}${s.guardian_phone ? ` · ${s.guardian_phone}` : ""}` : "—") },
    { key: "admission_date", label: "Admitted", render: (s) => formatDate(s.admission_date) },
    { key: "login", label: "Login", render: (s) => (s.profile_id ? <StatusBadge status="active" /> : <span className="text-xs text-muted-foreground">None</span>) },
    {
      key: "_a",
      label: "",
      className: "w-px",
      render: (s) => (
        <div className="flex gap-1">
          <Link href={`/school-admin/students/${s.id}`} aria-label="View" className="p-1.5 text-muted-foreground hover:text-foreground">
            <Eye className="size-4" />
          </Link>
          {canWrite ? (
            <Button size="icon-sm" variant="ghost" aria-label="Edit" onClick={() => setEditing(s)}>
              <Pencil />
            </Button>
          ) : null}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Students"
        description="Admissions, class allocation and student records."
        actions={
          canWrite ? (
            <Button onClick={() => setEditing({})}>
              <Plus /> Admit student
            </Button>
          ) : null
        }
      />

      <DataTable
        columns={columns}
        rows={rows}
        loading={students.isLoading}
        error={students.error}
        onRetry={students.refetch}
        searchKeys={["full_name", "admission_no", "guardian_name", "guardian_phone", "roll_no"]}
        searchPlaceholder="Search name, admission no, guardian…"
        toolbar={
          <>
            <Select
              className="w-40"
              value={classId}
              onChange={(e) => {
                setClassId(e.target.value);
                setSectionId("");
              }}
              options={classOptions(classes)}
              placeholder="All classes"
            />
            <Select className="w-36" value={sectionId} onChange={(e) => setSectionId(e.target.value)} options={sectionOptions(classes, classId)} placeholder="All sections" disabled={!classId} />
            <Select
              className="w-32"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              options={[
                { value: "active", label: "Active" },
                { value: "inactive", label: "Left / inactive" },
                { value: "all", label: "All" },
              ]}
            />
          </>
        }
        empty={<EmptyState title="No students found" message={classes?.length ? "Admit a student to get started." : "First create classes and sections under Classes & subjects."} />}
      />

      <FormModal
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing?.id ? "Edit student" : "Admit student"}
        fields={studentFields(classes)}
        initial={editing ? (editing?.id ? editing : studentDefaults()) : null}
        onSubmit={(v) => save.mutate(v)}
        busy={save.isPending}
        size="lg"
      />
    </div>
  );
}
