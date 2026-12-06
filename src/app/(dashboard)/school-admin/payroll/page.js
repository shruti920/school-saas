"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import CrudManager, { FormModal } from "@/components/erp/CrudManager";
import { DataTable, EmptyState, PageHeader, StatCard, StatGrid, StatusBadge, TabBar, TextInput } from "@/components/erp/ui";
import useAuth from "@/features/auth/hooks/useAuth";
import { run, useAction, useStaff } from "@/features/erp/hooks";
import Payslip from "@/features/erp/Payslip";
import { supabase } from "@/lib/supabase/client";
import { ROLE_LABELS, formatCurrency, formatDate, formatMonth, todayISO } from "@/lib/erp";

function RunsTab({ isAdmin }) {
  const { schoolId, profile, school } = useAuth();
  const [month, setMonth] = useState(todayISO().slice(0, 7));
  const [paying, setPaying] = useState(null);
  const [slip, setSlip] = useState(null);
  const runs = useQuery({
    queryKey: ["payroll", schoolId, month],
    enabled: !!schoolId,
    queryFn: () =>
      run(
        supabase
          .from("payroll_runs")
          .select("*, staff:profiles!payroll_runs_staff_profile_id_fkey(full_name, role, designation)")
          .eq("school_id", schoolId)
          .eq("month", `${month}-01`)
          .order("created_at")
      ),
  });
  const generate = useAction(() => run(supabase.rpc("generate_payroll", { p_school: schoolId, p_month: `${month}-01` })), {
    success: (n) => (n ? `Created ${n} draft payslip(s)` : "Payroll already generated for everyone with a salary structure"),
    invalidate: ["payroll"],
  });
  const approve = useAction((ids) => run(supabase.from("payroll_runs").update({ status: "approved", approved_by: profile.id }).in("id", ids)), { success: "Approved", invalidate: ["payroll"] });
  const markPaid = useAction((v) => run(supabase.from("payroll_runs").update({ status: "paid", paid_at: new Date().toISOString(), payout_ref: v.payout_ref || null }).eq("id", paying?.id)), {
    success: "Marked as paid",
    invalidate: ["payroll"],
    onSuccess: () => setPaying(null),
  });
  const remove = useAction((id) => run(supabase.from("payroll_runs").delete().eq("id", id)), { success: "Draft removed", invalidate: ["payroll"] });

  const rows = runs.data || [];
  const drafts = rows.filter((r) => r.status === "draft");
  const total = rows.reduce((s, r) => s + Number(r.net_pay), 0);
  const paid = rows.filter((r) => r.status === "paid").reduce((s, r) => s + Number(r.net_pay), 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <TextInput type="month" className="w-44" value={month} onChange={(e) => setMonth(e.target.value)} />
        {isAdmin ? (
          <>
            <Button onClick={() => generate.mutate()} disabled={generate.isPending}>
              <Wand2 /> Generate payroll
            </Button>
            {drafts.length ? (
              <Button variant="outline" onClick={() => approve.mutate(drafts.map((d) => d.id))}>
                Approve all drafts ({drafts.length})
              </Button>
            ) : null}
          </>
        ) : null}
      </div>
      <StatGrid>
        <StatCard label="Net payroll" value={formatCurrency(total)} hint={`${rows.length} staff`} />
        <StatCard label="Paid" value={formatCurrency(paid)} tone="good" />
        <StatCard label="To pay" value={formatCurrency(total - paid)} tone={total - paid ? "warn" : "good"} />
      </StatGrid>
      <DataTable
        rows={rows}
        loading={runs.isLoading}
        error={runs.error}
        columns={[
          { key: "staff", label: "Staff", render: (r) => <span className="font-medium">{r.staff?.full_name}</span> },
          { key: "role", label: "Role", render: (r) => r.staff?.designation || ROLE_LABELS[r.staff?.role] },
          { key: "base_pay", label: "Gross", render: (r) => formatCurrency(r.base_pay) },
          { key: "extra_pay", label: "Extra", render: (r) => formatCurrency(r.extra_pay) },
          { key: "deductions", label: "Deductions", render: (r) => formatCurrency(r.deductions) },
          { key: "net_pay", label: "Net", render: (r) => <strong>{formatCurrency(r.net_pay)}</strong> },
          { key: "status", label: "Status", render: (r) => <StatusBadge status={r.status} /> },
          {
            key: "_a",
            label: "",
            className: "w-px",
            render: (r) => (
              <div className="flex gap-1">
                <Button size="sm" variant="ghost" onClick={() => setSlip(r)}>
                  Payslip
                </Button>
                {isAdmin && r.status === "draft" ? (
                  <>
                    <Button size="sm" variant="outline" onClick={() => approve.mutate([r.id])}>
                      Approve
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => remove.mutate(r.id)}>
                      Remove
                    </Button>
                  </>
                ) : null}
                {isAdmin && r.status === "approved" ? (
                  <Button size="sm" onClick={() => setPaying(r)}>
                    Mark paid
                  </Button>
                ) : null}
              </div>
            ),
          },
        ]}
        empty={<EmptyState title={`No payroll for ${formatMonth(`${month}-01`)}`} message={isAdmin ? "Add salary structures, then click “Generate payroll”." : "The admin has not generated payroll for this month."} />}
      />
      <FormModal
        open={!!paying}
        onClose={() => setPaying(null)}
        title={`Pay ${paying?.staff?.full_name || ""}`}
        description={paying ? `Net pay ${formatCurrency(paying?.net_pay)}` : ""}
        fields={[{ name: "payout_ref", label: "Payment reference (UTR / cheque no.)", full: true }]}
        initial={paying ? {} : null}
        onSubmit={(v) => markPaid.mutate(v)}
        busy={markPaid.isPending}
        submitLabel="Mark as paid"
      />
      <Payslip run={slip} onClose={() => setSlip(null)} schoolName={school?.name} />
    </div>
  );
}

export default function PayrollPage() {
  const { profile } = useAuth();
  const isAdmin = profile.role === "admin";
  const [tab, setTab] = useState("runs");
  const { data: staff } = useStaff();
  return (
    <div className="space-y-6">
      <PageHeader title="Payroll" description="Monthly salaries. Substitution extra pay is added automatically." />
      <TabBar
        tabs={[
          { value: "runs", label: "Monthly payroll" },
          { value: "salaries", label: "Salary structures" },
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === "runs" ? <RunsTab isAdmin={isAdmin} /> : null}
      {tab === "salaries" ? (
        <CrudManager
          table="staff_salary_structures"
          select="*, staff:profiles!staff_salary_structures_staff_profile_id_fkey(full_name, role)"
          order={{ column: "effective_from", ascending: false }}
          entityName="salary structure"
          addLabel="Add salary"
          canCreate={isAdmin}
          canEdit={isAdmin}
          canDelete={isAdmin}
          searchKeys={[(r) => r.staff?.full_name]}
          columns={[
            { key: "staff", label: "Staff", render: (r) => <span className="font-medium">{r.staff?.full_name}</span> },
            { key: "role", label: "Role", render: (r) => ROLE_LABELS[r.staff?.role] },
            { key: "base_pay", label: "Basic", render: (r) => formatCurrency(r.base_pay) },
            { key: "allowances", label: "Allowances", render: (r) => formatCurrency(r.allowances) },
            { key: "deductions", label: "Deductions", render: (r) => formatCurrency(r.deductions) },
            { key: "net", label: "Net / month", render: (r) => <strong>{formatCurrency(Number(r.base_pay) + Number(r.allowances) - Number(r.deductions))}</strong> },
            { key: "effective_from", label: "From", render: (r) => formatDate(r.effective_from) },
          ]}
          fields={[
            { name: "staff_profile_id", label: "Staff member", type: "select", required: true, full: true, options: (staff || []).map((s) => ({ value: s.id, label: `${s.full_name} (${ROLE_LABELS[s.role]})` })) },
            { name: "base_pay", label: "Basic pay (₹)", type: "number", required: true, min: 0 },
            { name: "allowances", label: "Allowances (₹)", type: "number", min: 0 },
            { name: "deductions", label: "Deductions — PF, TDS etc. (₹)", type: "number", min: 0 },
            { name: "effective_from", label: "Effective from", type: "date", required: true },
          ]}
          defaults={{ allowances: 0, deductions: 0, effective_from: `${todayISO().slice(0, 7)}-01` }}
          toRow={(v) => ({
            staff_profile_id: v.staff_profile_id,
            base_pay: Number(v.base_pay),
            allowances: Number(v.allowances) || 0,
            deductions: Number(v.deductions) || 0,
            effective_from: v.effective_from,
          })}
        />
      ) : null}
    </div>
  );
}
