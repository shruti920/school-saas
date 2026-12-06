"use client";

import { Button } from "@/components/ui/button";
import { DataTable, PageHeader, Panel } from "@/components/erp/ui";
import { useFranchiseOverview } from "@/features/erp/franchise";
import { formatCurrency, todayISO } from "@/lib/erp";

function Bars({ rows, valueKey, format = (v) => v }) {
  const max = Math.max(1, ...rows.map((r) => Number(r[valueKey] || 0)));
  return (
    <div className="space-y-2">
      {rows.map((r) => (
        <div key={r.school_id} className="grid grid-cols-[minmax(0,10rem)_1fr_auto] items-center gap-3 text-xs">
          <span className="truncate">{r.school_name}</span>
          <div className="h-3 bg-muted">
            <div className="h-3 bg-primary" style={{ width: `${(Number(r[valueKey] || 0) / max) * 100}%` }} />
          </div>
          <span className="tabular-nums">{format(r[valueKey] ?? 0)}</span>
        </div>
      ))}
    </div>
  );
}

export default function ReportsPage() {
  const q = useFranchiseOverview();
  const rows = q.data || [];
  const exportCsv = () => {
    const head = ["School", "State", "Board", "Students", "Staff", "Teachers", "New enquiries", "Collected this month", "Collected total", "Outstanding", "Attendance 30d %"];
    const lines = [head, ...rows.map((r) => [r.school_name, r.state, r.board_type, r.students, r.staff, r.teachers, r.new_enquiries, r.collected_this_month, r.collected_total, r.outstanding, r.attendance_rate_30d ?? ""])];
    const blob = new Blob([lines.map((l) => l.map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(",")).join("\n")], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `franchise-report-${todayISO()}.csv`;
    a.click();
  };
  return (
    <div className="space-y-6">
      <PageHeader title="Reports" description="Compare schools across the franchise." actions={<Button variant="outline" onClick={exportCsv} disabled={!rows.length}>Export CSV</Button>} />
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Students per school"><Bars rows={rows} valueKey="students" /></Panel>
        <Panel title="Fees collected this month"><Bars rows={rows} valueKey="collected_this_month" format={formatCurrency} /></Panel>
        <Panel title="Outstanding dues"><Bars rows={rows} valueKey="outstanding" format={formatCurrency} /></Panel>
        <Panel title="Attendance, last 30 days"><Bars rows={rows} valueKey="attendance_rate_30d" format={(v) => `${v}%`} /></Panel>
      </div>
      <DataTable
        rows={rows}
        rowKey="school_id"
        loading={q.isLoading}
        error={q.error}
        columns={[
          { key: "school_name", label: "School" },
          { key: "students", label: "Students" },
          { key: "staff", label: "Staff" },
          { key: "new_enquiries", label: "Enquiries" },
          { key: "collected_total", label: "Collected (total)", render: (r) => formatCurrency(r.collected_total) },
          { key: "outstanding", label: "Outstanding", render: (r) => formatCurrency(r.outstanding) },
          { key: "attendance_rate_30d", label: "Attendance", render: (r) => (r.attendance_rate_30d != null ? `${r.attendance_rate_30d}%` : "—") },
        ]}
      />
    </div>
  );
}
