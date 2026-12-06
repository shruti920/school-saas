"use client";

import Link from "next/link";
import CrudManager from "@/components/erp/CrudManager";
import { Badge, LinkButton, PageHeader } from "@/components/erp/ui";
import { useCurrentYear } from "@/features/erp/hooks";
import { EXAM_CATEGORIES, formatDate } from "@/lib/erp";

export default function ExamsPage() {
  const year = useCurrentYear();
  return (
    <div className="space-y-6">
      <PageHeader title="Exams & results" description="Create exams, publish the date sheet, collect marks from teachers and publish results to students and parents." />
      <CrudManager
        table="exams"
        order={{ column: "start_date", ascending: false }}
        entityName="exam"
        addLabel="Create exam"
        searchKeys={["name", "academic_year"]}
        columns={[
          { key: "name", label: "Exam", render: (r) => <Link href={`/school-admin/exams/${r.id}`} className="font-medium hover:text-primary">{r.name}</Link> },
          { key: "exam_category", label: "Type", render: (r) => EXAM_CATEGORIES.find((c) => c.value === r.exam_category)?.label },
          { key: "academic_year", label: "Year" },
          { key: "dates", label: "Dates", render: (r) => (r.start_date ? `${formatDate(r.start_date)} – ${formatDate(r.end_date)}` : "—") },
          { key: "marks_entry_open", label: "Marks entry", render: (r) => <Badge tone={r.marks_entry_open ? "green" : "gray"}>{r.marks_entry_open ? "Open" : "Closed"}</Badge> },
          { key: "results_published", label: "Results", render: (r) => <Badge tone={r.results_published ? "green" : "amber"}>{r.results_published ? "Published" : "Not published"}</Badge> },
        ]}
        rowActions={(r) => <LinkButton size="sm" href={`/school-admin/exams/${r.id}`}>Manage</LinkButton>}
        fields={[
          { name: "name", label: "Exam name", required: true, full: true, placeholder: "e.g. Half Yearly 2026" },
          { name: "exam_category", label: "Type", type: "select", required: true, options: EXAM_CATEGORIES },
          { name: "academic_year", label: "Academic year", required: true },
          { name: "start_date", label: "Start date", type: "date" },
          { name: "end_date", label: "End date", type: "date" },
          { name: "marks_entry_open", label: "Marks entry", type: "checkbox", checkboxLabel: "Teachers can enter marks" },
          { name: "results_published", label: "Results", type: "checkbox", checkboxLabel: "Visible to students & parents" },
        ]}
        defaults={{ exam_category: "unit_test", academic_year: year }}
        toRow={(v) => ({
          name: v.name.trim(),
          exam_category: v.exam_category,
          academic_year: v.academic_year,
          start_date: v.start_date || null,
          end_date: v.end_date || null,
          marks_entry_open: !!v.marks_entry_open,
          results_published: !!v.results_published,
        })}
      />
    </div>
  );
}
