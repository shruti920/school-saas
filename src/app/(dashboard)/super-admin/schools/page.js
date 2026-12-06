"use client";

import Link from "next/link";
import CrudManager from "@/components/erp/CrudManager";
import { LinkButton, PageHeader, StatusBadge } from "@/components/erp/ui";
import { formatDate } from "@/lib/erp";

const BOARDS = [
  { value: "CBSE", label: "CBSE" },
  { value: "ICSE", label: "ICSE" },
  { value: "STATE", label: "State board" },
];

export default function SchoolsPage() {
  const y = new Date().getMonth() >= 3 ? new Date().getFullYear() : new Date().getFullYear() - 1;
  return (
    <div className="space-y-6">
      <PageHeader title="Schools" description="One branch per state. A new school automatically gets classes Nursery–12 and its current academic year." />
      <CrudManager
        table="schools"
        scoped={false}
        queryKey={["schools"]}
        order={{ column: "name", ascending: true }}
        entityName="school"
        addLabel="Add school"
        canDelete={false}
        invalidate={["franchise-overview"]}
        searchKeys={["name", "state", "address"]}
        columns={[
          { key: "name", label: "School", render: (r) => <Link href={`/super-admin/schools/${r.id}`} className="font-medium hover:text-primary">{r.name}</Link> },
          { key: "state", label: "State" },
          { key: "board_type", label: "Board" },
          { key: "year", label: "Academic year", render: (r) => `${formatDate(r.academic_year_start)} – ${formatDate(r.academic_year_end)}` },
          { key: "is_active", label: "Status", render: (r) => <StatusBadge status={r.is_active ? "active" : "inactive"} /> },
        ]}
        rowActions={(r) => <LinkButton size="sm" href={`/super-admin/schools/${r.id}`}>Open</LinkButton>}
        fields={[
          { name: "name", label: "School name", required: true, full: true },
          { name: "state", label: "State", required: true, hint: "Only one school per state" },
          { name: "board_type", label: "Board", type: "select", required: true, options: BOARDS },
          { name: "address", label: "Address", type: "textarea" },
          { name: "academic_year_start", label: "Academic year start", type: "date", required: true },
          { name: "academic_year_end", label: "Academic year end", type: "date", required: true },
          { name: "is_active", label: "Status", type: "checkbox", checkboxLabel: "Active" },
        ]}
        defaults={{ board_type: "CBSE", academic_year_start: `${y}-04-01`, academic_year_end: `${y + 1}-03-31`, is_active: true }}
        toRow={(v) => ({
          name: v.name.trim(),
          state: v.state.trim(),
          board_type: v.board_type,
          address: v.address || null,
          academic_year_start: v.academic_year_start,
          academic_year_end: v.academic_year_end,
          is_active: !!v.is_active,
        })}
      />
    </div>
  );
}
