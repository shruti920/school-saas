"use client";

import CrudManager from "@/components/erp/CrudManager";
import { Badge, LoadingBlock, PageHeader } from "@/components/erp/ui";
import useAuth from "@/features/auth/hooks/useAuth";
import { classOptions, sectionOptions, useStudents } from "@/features/erp/hooks";
import useTeacherScope from "@/features/teacher/useTeacherScope";
import { classLabel, formatDateTime } from "@/lib/erp";

export default function TeacherNotes() {
  const { profile } = useAuth();
  const scope = useTeacherScope();
  const students = useStudents();
  const myStudents = (students.data || []).filter((s) => scope.sectionIds.has(s.section_id));

  if (scope.loading) return <LoadingBlock />;

  return (
    <div className="space-y-6">
      <PageHeader title="Notes to parents" description="Private notes to one student's parents, or a note to every parent in a class. Only those parents can see them." />
      <CrudManager
        table="teacher_notes"
        select="*, student:students(full_name, class:classes(name), section:sections(name)), section:sections(name, class:classes(name))"
        filters={{ teacher_profile_id: profile.id }}
        entityName="note"
        addLabel="Write note"
        searchKeys={["content", (r) => r.student?.full_name]}
        columns={[
          { key: "created_at", label: "Sent", render: (r) => formatDateTime(r.created_at) },
          {
            key: "to",
            label: "To",
            render: (r) =>
              r.visibility === "individual" ? (
                <span>
                  Parents of <strong>{r.student?.full_name}</strong> ({classLabel(r.student?.class, r.student?.section)})
                </span>
              ) : (
                <Badge tone="blue">All parents · {classLabel(r.section?.class, r.section)}</Badge>
              ),
          },
          { key: "content", label: "Note", className: "max-w-md whitespace-normal" },
        ]}
        fields={[
          {
            name: "visibility",
            label: "Send to",
            type: "select",
            required: true,
            placeholder: undefined,
            options: [
              { value: "individual", label: "One student's parents" },
              { value: "class", label: "All parents in a class" },
            ],
          },
          { name: "student_id", label: "Student", type: "select", required: true, showWhen: (v) => v.visibility !== "class", options: myStudents.map((s) => ({ value: s.id, label: `${s.full_name} · ${classLabel(s.class, s.section)}` })) },
          { name: "class_id", label: "Class", type: "select", required: true, showWhen: (v) => v.visibility === "class", options: classOptions(scope.classes), onChangeReset: ["section_id"] },
          { name: "section_id", label: "Section", type: "select", required: true, showWhen: (v) => v.visibility === "class", options: (v) => sectionOptions(scope.classes, v.class_id) },
          { name: "content", label: "Note", type: "textarea", required: true, rows: 5 },
        ]}
        defaults={{ visibility: "individual" }}
        fromRow={(r) => ({ ...r, class_id: scope.classes.find((c) => c.sections.some((s) => s.id === r.section_id))?.id })}
        toRow={(v) => ({
          teacher_profile_id: profile.id,
          visibility: v.visibility,
          student_id: v.visibility === "individual" ? v.student_id : null,
          section_id: v.visibility === "class" ? v.section_id : null,
          content: v.content.trim(),
        })}
      />
    </div>
  );
}
