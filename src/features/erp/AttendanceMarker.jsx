"use client";

import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorBlock, LoadingBlock, Select, Spinner, TextInput, Badge } from "@/components/erp/ui";
import useAuth from "@/features/auth/hooks/useAuth";
import { classOptions, run, sectionOptions, useClasses } from "@/features/erp/hooks";
import { supabase } from "@/lib/supabase/client";
import { ATTENDANCE_STATUSES, byRoll, errorMessage, todayISO } from "@/lib/erp";
import { cn } from "@/lib/utils";

const TONE = {
  present: "bg-emerald-500 text-white border-emerald-500",
  absent: "bg-red-500 text-white border-red-500",
  late: "bg-amber-500 text-white border-amber-500",
  half_day: "bg-amber-400 text-white border-amber-400",
  on_leave: "bg-sky-500 text-white border-sky-500",
};

/**
 * Daily attendance for one section.
 * `allowedSections` (a Set of section ids) restricts the teacher portal to their own sections.
 */
export default function AttendanceMarker({ allowedSections }) {
  const { schoolId, profile } = useAuth();
  const qc = useQueryClient();
  const { data: allClasses } = useClasses();
  const classes = useMemo(() => {
    if (!allowedSections) return allClasses;
    return (allClasses || [])
      .map((c) => ({ ...c, sections: c.sections.filter((s) => allowedSections.has(s.id)) }))
      .filter((c) => c.sections.length);
  }, [allClasses, allowedSections]);

  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [date, setDate] = useState(todayISO());
  const [changes, setChanges] = useState({});
  const [saving, setSaving] = useState(false);

  const roster = useQuery({
    queryKey: ["attendance-roster", sectionId, date],
    enabled: !!sectionId && !!date,
    queryFn: async () => {
      const [students, leaves] = await Promise.all([
        run(supabase.from("students").select("id, full_name, roll_no, admission_no").eq("section_id", sectionId).eq("is_active", true).order("roll_no", { nullsFirst: false }).order("full_name")),
        run(supabase.from("leave_requests").select("student_id").eq("status", "approved").lte("from_date", date).gte("to_date", date).not("student_id", "is", null)),
      ]);
      const ids = students.map((s) => s.id);
      const marked = ids.length ? await run(supabase.from("attendance").select("id, student_id, status").in("student_id", ids).eq("date", date).is("period_number", null)) : [];
      const onLeave = new Set(leaves.map((l) => l.student_id));
      const byStudent = Object.fromEntries(marked.map((m) => [m.student_id, m]));
      return [...students].sort(byRoll).map((s) => ({ ...s, record: byStudent[s.id] || null, onLeave: onLeave.has(s.id) }));
    },
  });

  const rows = roster.data || [];
  const statusOf = (s) => changes[s.id] || s.record?.status || (s.onLeave ? "on_leave" : "present");
  const alreadyMarked = rows.some((r) => r.record);
  const summary = rows.reduce((m, s) => ((m[statusOf(s)] = (m[statusOf(s)] || 0) + 1), m), {});

  const setAll = (status) => setChanges(Object.fromEntries(rows.map((r) => [r.id, status])));

  async function save() {
    setSaving(true);
    try {
      const inserts = [];
      const updates = [];
      for (const s of rows) {
        const status = statusOf(s);
        if (!s.record) inserts.push({ school_id: schoolId, student_id: s.id, date, period_number: null, status, marked_by: profile.id });
        else if (s.record.status !== status) updates.push({ id: s.record.id, status });
      }
      if (inserts.length) await run(supabase.from("attendance").insert(inserts));
      for (const u of updates) await run(supabase.from("attendance").update({ status: u.status, marked_by: profile.id }).eq("id", u.id));
      toast.success(`Attendance saved for ${rows.length} students`);
      setChanges({});
      qc.invalidateQueries({ queryKey: ["attendance-roster"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      qc.invalidateQueries({ queryKey: ["attendance-report"] });
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-2">
        <Select
          className="w-44"
          value={classId}
          onChange={(e) => {
            setClassId(e.target.value);
            setSectionId("");
            setChanges({});
          }}
          options={classOptions(classes)}
          placeholder="Choose class"
        />
        <Select
          className="w-40"
          value={sectionId}
          onChange={(e) => {
            setSectionId(e.target.value);
            setChanges({});
          }}
          options={sectionOptions(classes, classId)}
          placeholder="Choose section"
          disabled={!classId}
        />
        <TextInput
          type="date"
          className="w-44"
          value={date}
          max={todayISO()}
          onChange={(e) => {
            setDate(e.target.value);
            setChanges({});
          }}
        />
      </div>

      {!sectionId ? (
        <EmptyState title="Choose a class and section" message={allowedSections && !classes?.length ? "You have no classes assigned yet. Ask the admin to add you to the timetable or subject teachers." : "Everyone starts as present — just tap the students who are absent or late."} />
      ) : roster.error ? (
        <ErrorBlock error={roster.error} onRetry={roster.refetch} />
      ) : roster.isLoading ? (
        <LoadingBlock />
      ) : !rows.length ? (
        <EmptyState title="No students in this section" />
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-2 text-xs">
              {alreadyMarked ? <Badge tone="blue">Already marked — editing</Badge> : <Badge tone="amber">Not marked yet</Badge>}
              {ATTENDANCE_STATUSES.map((s) => (summary[s.value] ? <Badge key={s.value}>{`${s.label}: ${summary[s.value]}`}</Badge> : null))}
            </div>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={() => setAll("present")}>
                All present
              </Button>
              <Button size="sm" variant="outline" onClick={() => setAll("absent")}>
                All absent
              </Button>
            </div>
          </div>

          <div className="divide-y divide-border border border-border">
            {rows.map((s) => {
              const current = statusOf(s);
              return (
                <div key={s.id} className="flex flex-col gap-2 px-3 py-2 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <span className="mr-2 inline-block w-8 text-xs text-muted-foreground">{s.roll_no || "—"}</span>
                    <span className="text-sm font-medium">{s.full_name}</span>
                    {s.onLeave ? <Badge tone="blue" className="ml-2">Approved leave</Badge> : null}
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {ATTENDANCE_STATUSES.map((st) => (
                      <button
                        key={st.value}
                        type="button"
                        onClick={() => setChanges((c) => ({ ...c, [s.id]: st.value }))}
                        className={cn("min-w-9 border px-2 py-1 text-xs transition-colors", current === st.value ? TONE[st.value] : "border-border text-muted-foreground hover:bg-muted/50")}
                        title={st.label}
                      >
                        {st.short}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex justify-end">
            <Button size="lg" onClick={save} disabled={saving}>
              {saving ? <Spinner className="text-primary-foreground" /> : null}
              {alreadyMarked ? "Update attendance" : "Save attendance"}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
