"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { HandCoins, Wand2, BadgePercent, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import CrudManager, { FormModal } from "@/components/erp/CrudManager";
import { DataTable, EmptyState, PageHeader, Panel, Select, StatCard, StatGrid, TabBar, TextInput } from "@/components/erp/ui";
import useAuth from "@/features/auth/hooks/useAuth";
import { classOptions, run, useAction, useClasses, useCurrentYear, useSchoolQuery, useStudents } from "@/features/erp/hooks";
import { FeeLedgerView } from "@/features/family/StudentViews";
import { supabase } from "@/lib/supabase/client";
import { FEE_FREQUENCIES, PAYMENT_MODES, classLabel, formatCurrency, formatDate, formatDateTime, todayISO } from "@/lib/erp";

function downloadCsv(name, rows) {
  const blob = new Blob([rows.map((l) => l.map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(",")).join("\n")], { type: "text/csv" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
}

/* ---------------- Collect ---------------- */

function CollectTab() {
  const { profile } = useAuth();
  const students = useStudents();
  const [query, setQuery] = useState("");
  const [studentId, setStudentId] = useState("");
  const [paying, setPaying] = useState(null);
  const [waiving, setWaiving] = useState(null);

  const matches = useMemo(() => {
    if (!query) return [];
    const q = query.toLowerCase();
    return (students.data || []).filter((s) => s.full_name.toLowerCase().includes(q) || s.admission_no.toLowerCase().includes(q) || (s.guardian_phone || "").includes(q)).slice(0, 8);
  }, [students.data, query]);
  const student = (students.data || []).find((s) => s.id === studentId);

  const pay = useAction(
    (v) =>
      run(
        supabase.from("fee_payments").insert({
          student_fee_assignment_id: paying?.id,
          amount_paid: Number(v.amount),
          payment_mode: v.payment_mode,
          gateway_ref: v.reference || null,
          paid_by: profile.id,
          paid_at: v.paid_on ? new Date(`${v.paid_on}T${new Date().toTimeString().slice(0, 8)}`).toISOString() : undefined,
        })
      ),
    { success: "Payment recorded — receipt available in payment history", invalidate: ["fee-ledger", "fee-dues", "fee-payments", "dashboard"], onSuccess: () => setPaying(null) }
  );

  const waive = useAction(
    (v) => run(supabase.from("fee_waivers").insert({ student_fee_assignment_id: waiving?.id, waived_amount: Number(v.amount), reason: v.reason, approved_by: profile.id })),
    { success: "Concession applied", invalidate: ["fee-ledger", "fee-dues", "dashboard"], onSuccess: () => setWaiving(null) }
  );

  return (
    <div className="space-y-4">
      <div className="relative max-w-md">
        <TextInput value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search student by name, admission no. or phone…" type="search" />
        {matches.length && query ? (
          <div className="absolute z-20 mt-1 w-full border border-border bg-background shadow-lg">
            {matches.map((s) => (
              <button
                key={s.id}
                type="button"
                className="flex w-full justify-between px-3 py-2 text-left text-sm hover:bg-muted/50"
                onClick={() => {
                  setStudentId(s.id);
                  setQuery("");
                }}
              >
                <span>{s.full_name}</span>
                <span className="text-xs text-muted-foreground">
                  {classLabel(s.class, s.section)} · {s.admission_no}
                </span>
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {!student ? (
        <EmptyState icon={HandCoins} title="Find a student to collect fees" message="Search above. You'll see every instalment, what is due, and the payment history with printable receipts." />
      ) : (
        <>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <p className="text-lg font-semibold">{student.full_name}</p>
              <p className="text-xs text-muted-foreground">
                {classLabel(student.class, student.section)} · Adm. no. {student.admission_no} {student.guardian_phone ? `· ${student.guardian_phone}` : ""}
              </p>
            </div>
          </div>
          <FeeLedgerView
            student={student}
            actions={(r) =>
              r.balance > 0 ? (
                <div className="flex gap-1">
                  <Button size="sm" onClick={() => setPaying(r)}>
                    Collect
                  </Button>
                  {profile.role === "admin" ? (
                    <Button size="icon-sm" variant="ghost" title="Concession / waiver" aria-label="Concession" onClick={() => setWaiving(r)}>
                      <BadgePercent />
                    </Button>
                  ) : null}
                </div>
              ) : null
            }
          />
        </>
      )}

      <FormModal
        open={!!paying}
        onClose={() => setPaying(null)}
        title={`Collect ${paying?.structure?.category?.name || "fee"}`}
        description={paying ? `Instalment due ${formatDate(paying?.due_date)} · balance ${formatCurrency(paying?.balance)}` : ""}
        fields={[
          { name: "amount", label: "Amount (₹)", type: "number", required: true, min: 1, max: paying?.balance, step: "1" },
          { name: "payment_mode", label: "Mode", type: "select", required: true, options: PAYMENT_MODES, placeholder: undefined },
          { name: "reference", label: "Reference / cheque / UTR no.", full: true },
          { name: "paid_on", label: "Date", type: "date", max: todayISO() },
        ]}
        initial={paying ? { amount: paying?.balance, payment_mode: "cash", paid_on: todayISO() } : null}
        onSubmit={(v) => pay.mutate(v)}
        busy={pay.isPending}
        submitLabel="Record payment"
      />

      <FormModal
        open={!!waiving}
        onClose={() => setWaiving(null)}
        title="Apply concession / waiver"
        description={waiving ? `Balance ${formatCurrency(waiving?.balance)}` : ""}
        fields={[
          { name: "amount", label: "Amount to waive (₹)", type: "number", required: true, min: 1, max: waiving?.balance },
          { name: "reason", label: "Reason", required: true, placeholder: "e.g. Sibling concession", full: true },
        ]}
        initial={waiving ? { amount: waiving?.balance } : null}
        onSubmit={(v) => waive.mutate(v)}
        busy={waive.isPending}
        submitLabel="Apply"
      />
    </div>
  );
}

/* ---------------- Dues ---------------- */

function DuesTab() {
  const { schoolId } = useAuth();
  const { data: classes } = useClasses();
  const [classId, setClassId] = useState("");
  const today = todayISO();
  const dues = useSchoolQuery(["fee-dues"], (sid) =>
    run(
      supabase
        .from("student_fee_assignments")
        .select("id, amount_due, due_date, status, student:students(id, full_name, admission_no, guardian_name, guardian_phone, class_id, class:classes(name), section:sections(name)), structure:fee_structures(category:fee_categories(name)), fee_payments(amount_paid, status), fee_waivers(waived_amount)")
        .eq("school_id", sid)
        .in("status", ["pending", "partial", "overdue"])
        .lte("due_date", today)
        .order("due_date")
    ).then((rows) =>
      rows.map((r) => {
        const paid = r.fee_payments.filter((p) => p.status === "success").reduce((s, p) => s + Number(p.amount_paid), 0);
        const waived = r.fee_waivers.reduce((s, w) => s + Number(w.waived_amount), 0);
        return { ...r, balance: Math.max(0, Number(r.amount_due) - paid - waived) };
      })
    )
  );
  const refresh = useAction(() => run(supabase.rpc("refresh_overdue_fees", { p_school: schoolId })), { success: (n) => `${n || 0} instalment(s) marked overdue`, invalidate: ["fee-dues"] });
  const rows = (dues.data || []).filter((r) => !classId || r.student?.class_id === classId);
  const total = rows.reduce((s, r) => s + r.balance, 0);

  return (
    <div className="space-y-4">
      <StatGrid>
        <StatCard label="Outstanding" value={formatCurrency(total)} tone={total ? "bad" : "good"} />
        <StatCard label="Instalments due" value={rows.length} tone="warn" />
        <StatCard label="Students with dues" value={new Set(rows.map((r) => r.student?.id)).size} tone="info" />
      </StatGrid>
      <DataTable
        rows={rows}
        loading={dues.isLoading}
        error={dues.error}
        onRetry={dues.refetch}
        searchKeys={[(r) => r.student?.full_name, (r) => r.student?.admission_no, (r) => r.student?.guardian_phone]}
        toolbar={
          <>
            <Select className="w-40" value={classId} onChange={(e) => setClassId(e.target.value)} options={classOptions(classes)} placeholder="All classes" />
            <Button variant="outline" onClick={() => refresh.mutate()} disabled={refresh.isPending}>
              <RefreshCw /> Mark overdue
            </Button>
            <Button
              variant="outline"
              onClick={() =>
                downloadCsv(`fee-dues-${today}.csv`, [
                  ["Student", "Adm no", "Class", "Guardian", "Phone", "Fee", "Due date", "Balance"],
                  ...rows.map((r) => [r.student?.full_name, r.student?.admission_no, classLabel(r.student?.class, r.student?.section), r.student?.guardian_name, r.student?.guardian_phone, r.structure?.category?.name, r.due_date, r.balance]),
                ])
              }
            >
              Export CSV
            </Button>
          </>
        }
        columns={[
          { key: "student", label: "Student", render: (r) => <span className="font-medium">{r.student?.full_name}</span> },
          { key: "class", label: "Class", render: (r) => classLabel(r.student?.class, r.student?.section) },
          { key: "guardian", label: "Contact", render: (r) => r.student?.guardian_phone || "—" },
          { key: "fee", label: "Fee", render: (r) => r.structure?.category?.name },
          { key: "due_date", label: "Due", render: (r) => formatDate(r.due_date) },
          { key: "balance", label: "Balance", render: (r) => <span className="text-red-500">{formatCurrency(r.balance)}</span> },
        ]}
        empty={<EmptyState title="No dues 🎉" message="Every instalment due till today is paid." />}
      />
    </div>
  );
}

/* ---------------- Setup ---------------- */

function SetupTab() {
  const { data: classes } = useClasses();
  const year = useCurrentYear();
  const categories = useSchoolQuery("fee_categories", (sid) => run(supabase.from("fee_categories").select("id, name").eq("school_id", sid).order("name")));
  const generate = useAction((id) => run(supabase.rpc("generate_fee_assignments", { p_structure: id })), {
    success: (n) => (n ? `Created ${n} instalment(s) for students` : "All students in this class already have these fees"),
    invalidate: ["fee-dues", "fee-ledger"],
  });

  return (
    <div className="grid gap-6 xl:grid-cols-3">
      <Panel title="Fee heads" description="e.g. Tuition, Transport, Exam, Lab" className="xl:col-span-1" bodyClassName="p-0 sm:p-4">
        <CrudManager
          table="fee_categories"
          order={{ column: "name", ascending: true }}
          entityName="fee head"
          addLabel="Add"
          canEdit
          columns={[{ key: "name", label: "Name" }]}
          fields={[{ name: "name", label: "Name", required: true, full: true }]}
          toRow={(v) => ({ name: v.name.trim() })}
        />
      </Panel>
      <Panel
        title="Fee structure"
        description="Amount per class. After adding, click “Generate” to create instalments for every student in that class (new admissions: click again)."
        className="xl:col-span-2"
        bodyClassName="p-0 sm:p-4"
      >
        <CrudManager
          table="fee_structures"
          select="*, class:classes(name, sort_order), category:fee_categories(name)"
          order={{ column: "created_at", ascending: true }}
          entityName="fee structure"
          addLabel="Add"
          searchKeys={[(r) => r.class?.name, (r) => r.category?.name]}
          columns={[
            { key: "class", label: "Class", render: (r) => classLabel(r.class) },
            { key: "category", label: "Fee", render: (r) => r.category?.name },
            { key: "amount", label: "Amount", render: (r) => formatCurrency(r.amount) },
            { key: "frequency", label: "Frequency", render: (r) => <span className="capitalize">{r.frequency.replace("_", " ")}</span> },
            { key: "academic_year", label: "Year" },
          ]}
          rowActions={(r) => (
            <Button size="sm" variant="outline" onClick={() => generate.mutate(r.id)} disabled={generate.isPending}>
              <Wand2 /> Generate
            </Button>
          )}
          fields={[
            { name: "class_id", label: "Class", type: "select", required: true, options: classOptions(classes) },
            { name: "fee_category_id", label: "Fee head", type: "select", required: true, options: (categories.data || []).map((c) => ({ value: c.id, label: c.name })), hint: categories.data?.length ? undefined : "Add a fee head first" },
            { name: "amount", label: "Amount per instalment (₹)", type: "number", required: true, min: 0 },
            { name: "frequency", label: "Frequency", type: "select", required: true, options: FEE_FREQUENCIES },
            { name: "academic_year", label: "Academic year", required: true },
            { name: "due_day", label: "Due day of month", type: "number", min: 1, max: 28 },
            { name: "late_fee_per_day", label: "Late fee per day (₹)", type: "number", min: 0 },
          ]}
          defaults={{ frequency: "monthly", academic_year: year, due_day: 10, late_fee_per_day: 0 }}
          toRow={(v) => ({
            class_id: v.class_id,
            fee_category_id: v.fee_category_id,
            amount: Number(v.amount),
            frequency: v.frequency,
            academic_year: v.academic_year,
            due_day: v.due_day ? Number(v.due_day) : null,
            late_fee_per_day: Number(v.late_fee_per_day) || 0,
          })}
        />
      </Panel>
    </div>
  );
}

/* ---------------- Collections report ---------------- */

function PaymentsTab() {
  const { schoolId } = useAuth();
  const [from, setFrom] = useState(`${todayISO().slice(0, 7)}-01`);
  const [to, setTo] = useState(todayISO());
  const q = useQuery({
    queryKey: ["fee-payments", schoolId, from, to],
    enabled: !!schoolId,
    queryFn: () =>
      run(
        supabase
          .from("fee_payments")
          .select("*, sfa:student_fee_assignments!inner(school_id, student:students(full_name, admission_no, class:classes(name), section:sections(name)), structure:fee_structures(category:fee_categories(name))), collector:profiles(full_name)")
          .eq("sfa.school_id", schoolId)
          .gte("paid_at", `${from}T00:00:00`)
          .lte("paid_at", `${to}T23:59:59`)
          .order("paid_at", { ascending: false })
      ),
  });
  const rows = q.data || [];
  const byMode = rows.reduce((m, p) => ((m[p.payment_mode] = (m[p.payment_mode] || 0) + Number(p.amount_paid)), m), {});
  const total = rows.reduce((s, p) => s + Number(p.amount_paid), 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <TextInput type="date" className="w-44" value={from} onChange={(e) => setFrom(e.target.value)} />
        <span className="text-muted-foreground">to</span>
        <TextInput type="date" className="w-44" value={to} onChange={(e) => setTo(e.target.value)} />
        <Button
          variant="outline"
          disabled={!rows.length}
          onClick={() =>
            downloadCsv(`collections-${from}-to-${to}.csv`, [
              ["Receipt", "Date", "Student", "Adm no", "Class", "Fee", "Mode", "Reference", "Amount", "Collected by"],
              ...rows.map((p) => [p.receipt_no, p.paid_at, p.sfa?.student?.full_name, p.sfa?.student?.admission_no, classLabel(p.sfa?.student?.class, p.sfa?.student?.section), p.sfa?.structure?.category?.name, p.payment_mode, p.gateway_ref, p.amount_paid, p.collector?.full_name]),
            ])
          }
        >
          Export CSV
        </Button>
      </div>
      <StatGrid>
        <StatCard label="Total collected" value={formatCurrency(total)} tone="good" hint={`${rows.length} receipts`} />
        {PAYMENT_MODES.map((m) => (byMode[m.value] ? <StatCard key={m.value} label={m.label} value={formatCurrency(byMode[m.value])} tone="info" /> : null))}
      </StatGrid>
      <DataTable
        rows={rows}
        loading={q.isLoading}
        error={q.error}
        searchKeys={["receipt_no", (p) => p.sfa?.student?.full_name, "gateway_ref"]}
        columns={[
          { key: "receipt_no", label: "Receipt" },
          { key: "paid_at", label: "Date", render: (p) => formatDateTime(p.paid_at) },
          { key: "student", label: "Student", render: (p) => p.sfa?.student?.full_name },
          { key: "class", label: "Class", render: (p) => classLabel(p.sfa?.student?.class, p.sfa?.student?.section) },
          { key: "fee", label: "Fee", render: (p) => p.sfa?.structure?.category?.name },
          { key: "mode", label: "Mode", render: (p) => <span className="capitalize">{p.payment_mode.replace("_", " ")}</span> },
          { key: "amount", label: "Amount", render: (p) => formatCurrency(p.amount_paid) },
          { key: "by", label: "Collected by", render: (p) => p.collector?.full_name || "—" },
        ]}
        empty={<EmptyState title="No payments in this period" />}
      />
    </div>
  );
}

export default function FeesPage() {
  const [tab, setTab] = useState("collect");
  return (
    <div className="space-y-6">
      <PageHeader title="Fees" description="Set fee structures, generate instalments, collect payments and track dues." />
      <TabBar
        tabs={[
          { value: "collect", label: "Collect fee" },
          { value: "dues", label: "Dues" },
          { value: "payments", label: "Collections" },
          { value: "setup", label: "Fee structure" },
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === "collect" ? <CollectTab /> : null}
      {tab === "dues" ? <DuesTab /> : null}
      {tab === "payments" ? <PaymentsTab /> : null}
      {tab === "setup" ? <SetupTab /> : null}
    </div>
  );
}
