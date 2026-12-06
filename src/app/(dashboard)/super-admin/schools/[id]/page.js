"use client";

import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { DataTable, ErrorBlock, KeyValue, LinkButton, LoadingBlock, PageHeader, Panel, StatCard, StatGrid, StatusBadge } from "@/components/erp/ui";
import { run } from "@/features/erp/hooks";
import { useFranchiseOverview } from "@/features/erp/franchise";
import { supabase } from "@/lib/supabase/client";
import { ROLE_LABELS, formatCurrency, formatDate } from "@/lib/erp";

export default function SchoolDetail() {
  const { id } = useParams();
  const school = useQuery({ queryKey: ["schools", id], queryFn: () => run(supabase.from("schools").select("*").eq("id", id).single()) });
  const staff = useQuery({
    queryKey: ["schools", id, "staff"],
    queryFn: () => run(supabase.from("profiles").select("id, full_name, role, email, phone, is_active").eq("school_id", id).not("role", "in", "(student,parent)").order("role")),
  });
  const overview = useFranchiseOverview();
  const stats = (overview.data || []).find((r) => r.school_id === id);

  if (school.error) return <ErrorBlock error={school.error} />;
  if (school.isLoading) return <LoadingBlock />;
  const s = school.data;

  return (
    <div className="space-y-6">
      <PageHeader title={s.name} description={`${s.state} · ${s.board_type}`} actions={<><StatusBadge status={s.is_active ? "active" : "inactive"} /><LinkButton href="/super-admin/admins">Manage admins</LinkButton></>} />
      {stats ? (
        <StatGrid>
          <StatCard label="Students" value={stats.students} />
          <StatCard label="Staff" value={stats.staff} hint={`${stats.teachers} teachers`} tone="info" />
          <StatCard label="Collected this month" value={formatCurrency(stats.collected_this_month)} tone="good" />
          <StatCard label="Outstanding" value={formatCurrency(stats.outstanding)} tone={Number(stats.outstanding) ? "bad" : "good"} />
        </StatGrid>
      ) : null}
      <Panel title="Details">
        <KeyValue
          items={[
            ["Address", s.address],
            ["Academic year", `${formatDate(s.academic_year_start)} – ${formatDate(s.academic_year_end)}`],
            ["Attendance (30 days)", stats?.attendance_rate_30d != null ? `${stats.attendance_rate_30d}%` : "—"],
            ["New enquiries", stats?.new_enquiries ?? "—"],
          ]}
        />
      </Panel>
      <Panel title="Staff" bodyClassName="p-0 sm:p-4">
        <DataTable
          rows={staff.data}
          loading={staff.isLoading}
          error={staff.error}
          searchKeys={["full_name", "email"]}
          columns={[
            { key: "full_name", label: "Name" },
            { key: "role", label: "Role", render: (r) => ROLE_LABELS[r.role] },
            { key: "email", label: "Email" },
            { key: "phone", label: "Phone" },
            { key: "is_active", label: "Status", render: (r) => <StatusBadge status={r.is_active ? "active" : "inactive"} /> },
          ]}
        />
      </Panel>
    </div>
  );
}
