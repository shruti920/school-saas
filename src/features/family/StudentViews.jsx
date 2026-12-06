"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge, DataTable, EmptyState, ErrorBlock, LoadingBlock, Modal, Panel, StatCard, StatGrid, StatusBadge } from "@/components/erp/ui";
import { supabase } from "@/lib/supabase/client";
import { run } from "@/features/erp/hooks";
import { DAYS, classLabel, formatCurrency, formatDate, formatDateTime, formatTime, gradeFor, percent, todayISO } from "@/lib/erp";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------------ */
/* Attendance                                                          */
/* ------------------------------------------------------------------ */

const STATUS_CELL = {
  present: "bg-emerald-500/20 text-emerald-600 dark:text-emerald-400",
  absent: "bg-red-500/20 text-red-600 dark:text-red-400",
  late: "bg-amber-500/20 text-amber-700 dark:text-amber-400",
  half_day: "bg-amber-500/20 text-amber-700 dark:text-amber-400",
  on_leave: "bg-sky-500/20 text-sky-700 dark:text-sky-400",
};

export function AttendanceView({ studentId }) {
  const [month, setMonth] = useState(todayISO().slice(0, 7));
  const year = useQuery({
    queryKey: ["student-attendance", studentId],
    queryFn: () => run(supabase.from("attendance").select("date, status").eq("student_id", studentId).is("period_number", null).order("date")),
    enabled: !!studentId,
  });

  const rows = useMemo(() => year.data || [], [year.data]);
  const byDate = useMemo(() => Object.fromEntries(rows.map((r) => [r.date, r.status])), [rows]);
  const total = rows.length;
  const present = rows.filter((r) => ["present", "late", "half_day"].includes(r.status)).length;
  const absent = rows.filter((r) => r.status === "absent").length;

  const [y, m] = month.split("-").map(Number);
  const first = new Date(y, m - 1, 1);
  const daysInMonth = new Date(y, m, 0).getDate();
  const lead = (first.getDay() + 6) % 7; // Monday first
  const shift = (delta) => {
    const d = new Date(y, m - 1 + delta, 1);
    setMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
  };

  if (year.error) return <ErrorBlock error={year.error} onRetry={year.refetch} />;
  if (year.isLoading) return <LoadingBlock />;

  return (
    <div className="space-y-4">
      <StatGrid>
        <StatCard label="Attendance" value={total ? `${percent(present, total)}%` : "—"} tone={percent(present, total) >= 75 ? "good" : "warn"} hint="Overall this year" />
        <StatCard label="Days present" value={present} tone="good" />
        <StatCard label="Days absent" value={absent} tone={absent ? "bad" : "default"} />
        <StatCard label="Days recorded" value={total} tone="info" />
      </StatGrid>

      <Panel
        title={first.toLocaleDateString("en-IN", { month: "long", year: "numeric" })}
        actions={
          <div className="flex gap-1">
            <Button size="icon-sm" variant="outline" onClick={() => shift(-1)} aria-label="Previous month">
              <ChevronLeft />
            </Button>
            <Button size="icon-sm" variant="outline" onClick={() => shift(1)} aria-label="Next month">
              <ChevronRight />
            </Button>
          </div>
        }
      >
        <div className="grid grid-cols-7 gap-1 text-center text-xs">
          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
            <div key={d} className="py-1 text-muted-foreground">
              {d}
            </div>
          ))}
          {Array.from({ length: lead }).map((_, i) => (
            <div key={`l${i}`} />
          ))}
          {Array.from({ length: daysInMonth }).map((_, i) => {
            const date = `${month}-${String(i + 1).padStart(2, "0")}`;
            const st = byDate[date];
            return (
              <div key={date} title={st ? st.replace("_", " ") : "Not recorded"} className={cn("flex aspect-square flex-col items-center justify-center border border-border/50", st ? STATUS_CELL[st] : "text-muted-foreground")}>
                <span>{i + 1}</span>
                {st ? <span className="text-[9px] uppercase">{st === "half_day" ? "H" : st === "on_leave" ? "LV" : st[0]}</span> : null}
              </div>
            );
          })}
        </div>
      </Panel>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Fees                                                                */
/* ------------------------------------------------------------------ */

export function useFeeLedger(studentId) {
  return useQuery({
    queryKey: ["fee-ledger", studentId],
    queryFn: () =>
      run(
        supabase
          .from("student_fee_assignments")
          .select("*, structure:fee_structures(frequency, category:fee_categories(name)), fee_payments(*), fee_waivers(*)")
          .eq("student_id", studentId)
          .order("due_date")
      ).then((rows) =>
        rows.map((r) => {
          const paid = r.fee_payments.filter((p) => p.status === "success").reduce((s, p) => s + Number(p.amount_paid), 0);
          const waived = r.fee_waivers.reduce((s, w) => s + Number(w.waived_amount), 0);
          return { ...r, paid, waived, balance: Math.max(0, Number(r.amount_due) - paid - waived) };
        })
      ),
    enabled: !!studentId,
  });
}

export function FeeLedgerView({ student, actions }) {
  const ledger = useFeeLedger(student?.id);
  const [receipt, setReceipt] = useState(null);
  const rows = useMemo(() => ledger.data || [], [ledger.data]);
  const payments = rows.flatMap((r) => r.fee_payments.map((p) => ({ ...p, category: r.structure?.category?.name, due_date: r.due_date }))).sort((a, b) => b.paid_at.localeCompare(a.paid_at));

  if (ledger.error) return <ErrorBlock error={ledger.error} onRetry={ledger.refetch} />;
  if (ledger.isLoading) return <LoadingBlock />;

  const total = rows.reduce((s, r) => s + Number(r.amount_due), 0);
  const paid = rows.reduce((s, r) => s + r.paid, 0);
  const waived = rows.reduce((s, r) => s + r.waived, 0);
  const today = todayISO();
  const dueNow = rows.filter((r) => r.due_date <= today).reduce((s, r) => s + r.balance, 0);

  return (
    <div className="space-y-4">
      <StatGrid>
        <StatCard label="Total fees (year)" value={formatCurrency(total)} />
        <StatCard label="Paid" value={formatCurrency(paid)} tone="good" hint={waived ? `${formatCurrency(waived)} waived` : undefined} />
        <StatCard label="Due now" value={formatCurrency(dueNow)} tone={dueNow ? "bad" : "good"} />
        <StatCard label="Remaining (year)" value={formatCurrency(total - paid - waived)} tone="info" />
      </StatGrid>

      <Panel title="Instalments" bodyClassName="p-0 sm:p-4">
        <DataTable
          rows={rows}
          columns={[
            { key: "cat", label: "Fee", render: (r) => r.structure?.category?.name || "Fee" },
            { key: "due_date", label: "Due date", render: (r) => formatDate(r.due_date) },
            { key: "amount_due", label: "Amount", render: (r) => formatCurrency(r.amount_due) },
            { key: "paid", label: "Paid", render: (r) => formatCurrency(r.paid + r.waived) },
            { key: "balance", label: "Balance", render: (r) => <span className={r.balance && r.due_date <= today ? "text-red-500" : ""}>{formatCurrency(r.balance)}</span> },
            { key: "status", label: "Status", render: (r) => <StatusBadge status={r.status} /> },
            ...(actions ? [{ key: "_a", label: "", className: "w-px", render: (r) => actions(r) }] : []),
          ]}
          empty={<EmptyState title="No fees assigned yet" />}
        />
      </Panel>

      <Panel title="Payment history" bodyClassName="p-0 sm:p-4">
        <DataTable
          rows={payments}
          columns={[
            { key: "receipt_no", label: "Receipt" },
            { key: "paid_at", label: "Date", render: (p) => formatDateTime(p.paid_at) },
            { key: "category", label: "Fee" },
            { key: "payment_mode", label: "Mode", render: (p) => <span className="capitalize">{p.payment_mode.replace("_", " ")}</span> },
            { key: "amount_paid", label: "Amount", render: (p) => formatCurrency(p.amount_paid) },
            {
              key: "_r",
              label: "",
              className: "w-px",
              render: (p) => (
                <Button size="sm" variant="ghost" onClick={() => setReceipt(p)}>
                  <Printer /> Receipt
                </Button>
              ),
            },
          ]}
          empty={<EmptyState title="No payments yet" />}
        />
      </Panel>

      <ReceiptModal payment={receipt} student={student} onClose={() => setReceipt(null)} />
    </div>
  );
}

export function ReceiptModal({ payment, student, onClose }) {
  if (!payment) return null;
  return (
    <Modal
      open={!!payment}
      onClose={onClose}
      title="Fee receipt"
      size="md"
      footer={
        <Button onClick={() => window.print()}>
          <Printer /> Print
        </Button>
      }
    >
      <div id="print-area" className="space-y-3 border border-border p-4 text-sm">
        <div className="flex justify-between">
          <strong>Receipt {payment.receipt_no}</strong>
          <span>{formatDateTime(payment.paid_at)}</span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <span className="text-muted-foreground">Student</span>
          <span>{student?.full_name}</span>
          <span className="text-muted-foreground">Admission no.</span>
          <span>{student?.admission_no}</span>
          <span className="text-muted-foreground">Class</span>
          <span>{classLabel(student?.class, student?.section)}</span>
          <span className="text-muted-foreground">Fee</span>
          <span>
            {payment.category || "Fee"} (due {formatDate(payment.due_date)})
          </span>
          <span className="text-muted-foreground">Payment mode</span>
          <span className="capitalize">{payment.payment_mode.replace("_", " ")}</span>
          {payment.gateway_ref ? (
            <>
              <span className="text-muted-foreground">Reference</span>
              <span>{payment.gateway_ref}</span>
            </>
          ) : null}
        </div>
        <div className="flex justify-between border-t border-border pt-3 text-base">
          <span>Amount paid</span>
          <strong>{formatCurrency(payment.amount_paid)}</strong>
        </div>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Results / report card                                               */
/* ------------------------------------------------------------------ */

export function ResultsView({ studentId }) {
  const q = useQuery({
    queryKey: ["student-results", studentId],
    queryFn: () =>
      run(
        supabase
          .from("exam_marks")
          .select("id, marks_obtained, grade, remarks, schedule:exam_schedule(id, max_marks, passing_marks, exam_date, subject:subjects(name), exam:exams(id, name, exam_category, academic_year, start_date))")
          .eq("student_id", studentId)
      ),
    enabled: !!studentId,
  });

  const exams = useMemo(() => {
    const map = new Map();
    for (const m of q.data || []) {
      const e = m.schedule?.exam;
      if (!e) continue;
      if (!map.has(e.id)) map.set(e.id, { ...e, subjects: [] });
      map.get(e.id).subjects.push(m);
    }
    return [...map.values()].sort((a, b) => (b.start_date || "").localeCompare(a.start_date || ""));
  }, [q.data]);

  if (q.error) return <ErrorBlock error={q.error} onRetry={q.refetch} />;
  if (q.isLoading) return <LoadingBlock />;
  if (!exams.length) return <EmptyState title="No results published yet" message="Results appear here once the school publishes them." />;

  return (
    <div className="space-y-4">
      {exams.map((e) => {
        const subjects = [...e.subjects].sort((a, b) => (a.schedule.subject?.name || "").localeCompare(b.schedule.subject?.name || ""));
        const max = subjects.reduce((s, m) => s + Number(m.schedule.max_marks), 0);
        const got = subjects.reduce((s, m) => s + Number(m.marks_obtained || 0), 0);
        const pct = percent(got, max);
        const failed = subjects.some((m) => m.marks_obtained != null && Number(m.marks_obtained) < Number(m.schedule.passing_marks));
        return (
          <Panel
            key={e.id}
            title={e.name}
            description={`${e.academic_year} · ${e.exam_category.replace("_", " ")}`}
            actions={
              <div className="flex items-center gap-2">
                <Badge tone={failed ? "red" : "green"}>{failed ? "Needs improvement" : "Pass"}</Badge>
                <Badge tone="primary">
                  {pct}% · {gradeFor(pct)}
                </Badge>
              </div>
            }
            bodyClassName="p-0"
          >
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-xs text-muted-foreground">
                <tr>
                  <th className="px-4 py-2 text-left font-medium">Subject</th>
                  <th className="px-4 py-2 text-right font-medium">Marks</th>
                  <th className="px-4 py-2 text-right font-medium">Max</th>
                  <th className="px-4 py-2 text-right font-medium">Grade</th>
                  <th className="hidden px-4 py-2 text-left font-medium sm:table-cell">Remarks</th>
                </tr>
              </thead>
              <tbody>
                {subjects.map((m) => {
                  const p = percent(Number(m.marks_obtained || 0), Number(m.schedule.max_marks));
                  const fail = m.marks_obtained != null && Number(m.marks_obtained) < Number(m.schedule.passing_marks);
                  return (
                    <tr key={m.id} className="border-t border-border">
                      <td className="px-4 py-2">{m.schedule.subject?.name}</td>
                      <td className={cn("px-4 py-2 text-right tabular-nums", fail && "text-red-500")}>{m.marks_obtained ?? "AB"}</td>
                      <td className="px-4 py-2 text-right text-muted-foreground tabular-nums">{Number(m.schedule.max_marks)}</td>
                      <td className="px-4 py-2 text-right">{m.grade || gradeFor(p)}</td>
                      <td className="hidden px-4 py-2 text-muted-foreground sm:table-cell">{m.remarks || ""}</td>
                    </tr>
                  );
                })}
                <tr className="border-t border-border font-medium">
                  <td className="px-4 py-2">Total</td>
                  <td className="px-4 py-2 text-right tabular-nums">{got}</td>
                  <td className="px-4 py-2 text-right tabular-nums">{max}</td>
                  <td className="px-4 py-2 text-right">{gradeFor(pct)}</td>
                  <td className="hidden sm:table-cell" />
                </tr>
              </tbody>
            </table>
          </Panel>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Library                                                             */
/* ------------------------------------------------------------------ */

export function LibraryView({ studentId }) {
  const q = useQuery({
    queryKey: ["student-library", studentId],
    queryFn: () => run(supabase.from("library_issues").select("*, book:library_books(title, author)").eq("student_id", studentId).order("issue_date", { ascending: false })),
    enabled: !!studentId,
  });
  const today = todayISO();
  return (
    <DataTable
      rows={q.data}
      loading={q.isLoading}
      error={q.error}
      onRetry={q.refetch}
      columns={[
        { key: "book", label: "Book", render: (r) => `${r.book?.title || ""}${r.book?.author ? ` — ${r.book.author}` : ""}` },
        { key: "issue_date", label: "Issued", render: (r) => formatDate(r.issue_date) },
        { key: "due_date", label: "Due", render: (r) => <span className={!r.return_date && r.due_date < today ? "text-red-500" : ""}>{formatDate(r.due_date)}</span> },
        { key: "return_date", label: "Returned", render: (r) => formatDate(r.return_date) },
        { key: "fine_amount", label: "Fine", render: (r) => (Number(r.fine_amount) ? formatCurrency(r.fine_amount) : "—") },
        { key: "status", label: "Status", render: (r) => <StatusBadge status={r.return_date ? "returned" : r.due_date < today ? "overdue" : "issued"} /> },
      ]}
      empty={<EmptyState title="No library books borrowed" />}
    />
  );
}

/* ------------------------------------------------------------------ */
/* Timetable                                                           */
/* ------------------------------------------------------------------ */

export function TimetableGrid({ slots, show = "teacher" }) {
  const periods = [...new Set((slots || []).map((s) => s.period_number))].sort((a, b) => a - b);
  const days = DAYS.filter((d) => d.value <= 6);
  const today = ((new Date().getDay() + 6) % 7) + 1;

  if (!slots?.length) return <EmptyState title="No timetable yet" message="The timetable has not been set up." />;

  return (
    <div className="overflow-x-auto border border-border">
      <table className="w-full min-w-[720px] text-xs">
        <thead className="bg-muted/40">
          <tr>
            <th className="w-20 px-2 py-2 text-left font-medium text-muted-foreground">Period</th>
            {days.map((d) => (
              <th key={d.value} className={cn("px-2 py-2 text-left font-medium", d.value === today ? "text-primary" : "text-muted-foreground")}>
                {d.short}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {periods.map((p) => (
            <tr key={p} className="border-t border-border align-top">
              <td className="px-2 py-2 font-medium">P{p}</td>
              {days.map((d) => {
                const slot = slots.find((s) => s.day_of_week === d.value && s.period_number === p);
                return (
                  <td key={d.value} className={cn("px-2 py-2", d.value === today && "bg-primary/5")}>
                    {slot ? (
                      <div className="space-y-0.5">
                        <div className="font-medium">{slot.subject?.name}</div>
                        <div className="text-muted-foreground">
                          {show === "teacher" ? slot.teacher?.full_name : classLabel(slot.class, slot.section)}
                          {slot.room ? ` · ${slot.room}` : ""}
                        </div>
                        <div className="text-muted-foreground">
                          {formatTime(slot.start_time)}–{formatTime(slot.end_time)}
                        </div>
                      </div>
                    ) : (
                      <span className="text-muted-foreground/40">—</span>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export const TIMETABLE_SELECT = "id, day_of_week, period_number, start_time, end_time, room, academic_year, class:classes(id, name), section:sections(id, name), subject:subjects(id, name), teacher:profiles!timetable_slots_teacher_profile_id_fkey(id, full_name)";

export function SectionTimetable({ sectionId }) {
  const q = useQuery({
    queryKey: ["timetable", "section", sectionId],
    queryFn: () => run(supabase.from("timetable_slots").select(TIMETABLE_SELECT).eq("section_id", sectionId)),
    enabled: !!sectionId,
  });
  if (q.error) return <ErrorBlock error={q.error} onRetry={q.refetch} />;
  if (q.isLoading) return <LoadingBlock />;
  return <TimetableGrid slots={q.data} show="teacher" />;
}
