"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { DataTable, EmptyState, PageHeader, Select, Spinner, TabBar, TextInput } from "@/components/erp/ui";
import useAuth from "@/features/auth/hooks/useAuth";
import AttendanceMarker from "@/features/erp/AttendanceMarker";
import { classOptions, run, sectionOptions, useClasses, useStaff } from "@/features/erp/hooks";
import { supabase } from "@/lib/supabase/client";
import { ATTENDANCE_STATUSES, ROLE_LABELS, byRoll, errorMessage, percent, todayISO } from "@/lib/erp";
import { cn } from "@/lib/utils";

function StaffAttendance() {
  const { schoolId, profile } = useAuth();
  const qc = useQueryClient();
  const [date, setDate] = useState(todayISO());
  const [changes, setChanges] = useState({});
  const [saving, setSaving] = useState(false);
  const staff = useStaff();
  const existing = useQuery({
    queryKey: ["staff-attendance", schoolId, date],
    queryFn: () => run(supabase.from("staff_attendance").select("staff_profile_id, status").eq("school_id", schoolId).eq("date", date)),
    enabled: !!schoolId,
  });
  const marked = Object.fromEntries((existing.data || []).map((r) => [r.staff_profile_id, r.status]));
  const people = (staff.data || []).filter((s) => s.is_active);
  const statusOf = (s) => changes[s.id] || marked[s.id] || "present";

  async function save() {
    setSaving(true);
    try {
      const rows = people.map((s) => ({ school_id: schoolId, staff_profile_id: s.id, date, status: statusOf(s), marked_by: profile.id }));
      await run(supabase.from("staff_attendance").upsert(rows, { onConflict: "staff_profile_id,date" }));
      toast.success("Staff attendance saved");
      setChanges({});
      qc.invalidateQueries({ queryKey: ["staff-attendance"] });
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      <TextInput type="date" className="w-44" value={date} max={todayISO()} onChange={(e) => { setDate(e.target.value); setChanges({}); }} />
      <DataTable
        rows={people}
        loading={staff.isLoading || existing.isLoading}
        error={staff.error || existing.error}
        pageSize={200}
        columns={[
          { key: "full_name", label: "Name", render: (s) => <span className="font-medium">{s.full_name}</span> },
          { key: "role", label: "Role", render: (s) => ROLE_LABELS[s.role] },
          {
            key: "status",
            label: "Status",
            render: (s) => (
              <div className="flex gap-1">
                {ATTENDANCE_STATUSES.map((st) => (
                  <button
                    key={st.value}
                    type="button"
                    title={st.label}
                    onClick={() => setChanges((c) => ({ ...c, [s.id]: st.value }))}
                    className={cn("min-w-9 border px-2 py-1 text-xs", statusOf(s) === st.value ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground hover:bg-muted/50")}
                  >
                    {st.short}
                  </button>
                ))}
              </div>
            ),
          },
        ]}
      />
      {people.length ? (
        <div className="flex justify-end">
          <Button size="lg" onClick={save} disabled={saving}>
            {saving ? <Spinner className="text-primary-foreground" /> : null} Save staff attendance
          </Button>
        </div>
      ) : null}
    </div>
  );
}

function MonthlyReport() {
  const { data: classes } = useClasses();
  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [month, setMonth] = useState(todayISO().slice(0, 7));

  const report = useQuery({
    queryKey: ["attendance-report", sectionId, month],
    enabled: !!sectionId,
    queryFn: async () => {
      const students = (await run(supabase.from("students").select("id, full_name, roll_no").eq("section_id", sectionId).eq("is_active", true).order("full_name"))).sort(byRoll);
      const [y, m] = month.split("-").map(Number);
      const end = `${month}-${String(new Date(y, m, 0).getDate()).padStart(2, "0")}`;
      const ids = students.map((s) => s.id);
      const recs = ids.length
        ? await run(supabase.from("attendance").select("student_id, status").in("student_id", ids).gte("date", `${month}-01`).lte("date", end).is("period_number", null))
        : [];
      return students.map((s) => {
        const mine = recs.filter((r) => r.student_id === s.id);
        const c = (st) => mine.filter((r) => r.status === st).length;
        const attended = c("present") + c("late") + c("half_day");
        return { ...s, present: c("present"), absent: c("absent"), late: c("late"), leave: c("on_leave"), total: mine.length, pct: percent(attended, mine.length) };
      });
    },
  });

  const exportCsv = () => {
    const lines = [["Roll", "Name", "Present", "Absent", "Late", "Leave", "Days", "%"], ...(report.data || []).map((r) => [r.roll_no || "", r.full_name, r.present, r.absent, r.late, r.leave, r.total, r.pct])];
    const blob = new Blob([lines.map((l) => l.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n")], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `attendance-${month}.csv`;
    a.click();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <Select className="w-44" value={classId} onChange={(e) => { setClassId(e.target.value); setSectionId(""); }} options={classOptions(classes)} placeholder="Choose class" />
        <Select className="w-40" value={sectionId} onChange={(e) => setSectionId(e.target.value)} options={sectionOptions(classes, classId)} placeholder="Choose section" disabled={!classId} />
        <TextInput type="month" className="w-44" value={month} onChange={(e) => setMonth(e.target.value)} />
        {report.data?.length ? (
          <Button variant="outline" onClick={exportCsv}>
            Export CSV
          </Button>
        ) : null}
      </div>
      {!sectionId ? (
        <EmptyState title="Choose a class and section" />
      ) : (
        <DataTable
          rows={report.data}
          loading={report.isLoading}
          error={report.error}
          pageSize={100}
          columns={[
            { key: "roll_no", label: "Roll" },
            { key: "full_name", label: "Student" },
            { key: "present", label: "Present" },
            { key: "absent", label: "Absent" },
            { key: "late", label: "Late" },
            { key: "leave", label: "Leave" },
            { key: "total", label: "Days" },
            { key: "pct", label: "%", render: (r) => (r.total ? <span className={r.pct < 75 ? "text-red-500" : "text-emerald-500"}>{r.pct}%</span> : "—") },
          ]}
        />
      )}
    </div>
  );
}

export default function AttendancePage() {
  const { profile } = useAuth();
  const [tab, setTab] = useState("students");
  const tabs = [
    { value: "students", label: "Student attendance" },
    ...(profile.role === "admin" || profile.role === "front_office" ? [{ value: "staff", label: "Staff attendance" }] : []),
    { value: "report", label: "Monthly report" },
  ];
  return (
    <div className="space-y-6">
      <PageHeader title="Attendance" description="Daily attendance for students and staff. Parents see it instantly in their portal." />
      <TabBar tabs={tabs} value={tab} onChange={setTab} />
      {tab === "students" ? <AttendanceMarker /> : null}
      {tab === "staff" ? <StaffAttendance /> : null}
      {tab === "report" ? <MonthlyReport /> : null}
    </div>
  );
}
