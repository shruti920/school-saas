"use client";

import Link from "next/link";
import { Building2, Users, UserCog, Wallet, AlertTriangle, Inbox } from "lucide-react";
import { DataTable, LinkButton, PageHeader, StatCard, StatGrid, StatusBadge } from "@/components/erp/ui";
import { useFranchiseOverview } from "@/features/erp/franchise";
import { formatCurrency } from "@/lib/erp";

export default function SuperAdminDashboard() {
  const q = useFranchiseOverview();
  const rows = q.data || [];
  const sum = (k) => rows.reduce((s, r) => s + Number(r[k] || 0), 0);

  return (
    <div className="space-y-6">
      <PageHeader title="Franchise overview" description="All schools at a glance." actions={<LinkButton href="/super-admin/schools">Manage schools</LinkButton>} />
      <StatGrid>
        <StatCard label="Schools" value={q.isLoading ? "—" : rows.filter((r) => r.is_active).length} hint={`${rows.length} total`} icon={Building2} />
        <StatCard label="Students" value={q.isLoading ? "—" : sum("students")} icon={Users} tone="info" />
        <StatCard label="Staff" value={q.isLoading ? "—" : sum("staff")} hint={`${sum("teachers")} teachers`} icon={UserCog} tone="info" />
        <StatCard label="New enquiries" value={q.isLoading ? "—" : sum("new_enquiries")} icon={Inbox} tone="warn" />
        <StatCard label="Collected this month" value={formatCurrency(sum("collected_this_month"))} icon={Wallet} tone="good" />
        <StatCard label="Collected (all time)" value={formatCurrency(sum("collected_total"))} icon={Wallet} tone="good" />
        <StatCard label="Outstanding dues" value={formatCurrency(sum("outstanding"))} icon={AlertTriangle} tone="bad" />
      </StatGrid>
      <DataTable
        rows={rows}
        rowKey="school_id"
        loading={q.isLoading}
        error={q.error}
        onRetry={q.refetch}
        searchKeys={["school_name", "state"]}
        columns={[
          { key: "school_name", label: "School", render: (r) => <Link className="font-medium hover:text-primary" href={`/super-admin/schools/${r.school_id}`}>{r.school_name}</Link> },
          { key: "state", label: "State" },
          { key: "board_type", label: "Board" },
          { key: "students", label: "Students" },
          { key: "teachers", label: "Teachers" },
          { key: "attendance_rate_30d", label: "Attendance (30d)", render: (r) => (r.attendance_rate_30d != null ? `${r.attendance_rate_30d}%` : "—") },
          { key: "collected_this_month", label: "Collected (month)", render: (r) => formatCurrency(r.collected_this_month) },
          { key: "outstanding", label: "Outstanding", render: (r) => <span className={Number(r.outstanding) ? "text-red-500" : ""}>{formatCurrency(r.outstanding)}</span> },
          { key: "is_active", label: "Status", render: (r) => <StatusBadge status={r.is_active ? "active" : "inactive"} /> },
        ]}
      />
    </div>
  );
}
