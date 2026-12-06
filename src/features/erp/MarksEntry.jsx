"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge, EmptyState, ErrorBlock, LoadingBlock, Select, Spinner } from "@/components/erp/ui";
import useAuth from "@/features/auth/hooks/useAuth";
import { run } from "@/features/erp/hooks";
import { supabase } from "@/lib/supabase/client";
import { byRoll, classLabel, errorMessage, formatDate, gradeFor, percent } from "@/lib/erp";

/**
 * Marks entry for one exam paper (exam_schedule row) and one section.
 * schedules: [{ id, max_marks, passing_marks, exam_date, class: {id,name, sections:[...]}, subject: {name}, exam: {name, marks_entry_open} }]
 */
export default function MarksEntry({ schedules, allowedSections }) {
  const { profile } = useAuth();
  const qc = useQueryClient();
  const [scheduleId, setScheduleId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [edits, setEdits] = useState({});
  const [saving, setSaving] = useState(false);

  const schedule = (schedules || []).find((s) => s.id === scheduleId);
  const sections = (schedule?.class?.sections || []).filter((s) => !allowedSections || allowedSections.has(s.id));
  const locked = schedule && !schedule.exam?.marks_entry_open && profile.role !== "admin";

  const roster = useQuery({
    queryKey: ["marks-roster", scheduleId, sectionId],
    enabled: !!scheduleId && !!sectionId,
    queryFn: async () => {
      const students = (await run(supabase.from("students").select("id, full_name, roll_no").eq("section_id", sectionId).eq("is_active", true).order("roll_no", { nullsFirst: false }).order("full_name"))).sort(byRoll);
      const ids = students.map((s) => s.id);
      const marks = ids.length ? await run(supabase.from("exam_marks").select("student_id, marks_obtained, remarks").eq("exam_schedule_id", scheduleId).in("student_id", ids)) : [];
      const by = Object.fromEntries(marks.map((m) => [m.student_id, m]));
      return students.map((s) => ({ ...s, mark: by[s.id] || null }));
    },
  });

  const rows = roster.data || [];
  const valueOf = (s, field) => (edits[s.id]?.[field] !== undefined ? edits[s.id][field] : (s.mark?.[field] ?? ""));
  const setValue = (id, field, v) => setEdits((e) => ({ ...e, [id]: { ...e[id], [field]: v } }));
  const max = Number(schedule?.max_marks || 0);

  async function save() {
    const payload = [];
    for (const s of rows) {
      const raw = valueOf(s, "marks_obtained");
      const remarks = valueOf(s, "remarks") || null;
      if (raw === "" && !s.mark && !remarks) continue;
      const marks = raw === "" ? null : Number(raw);
      if (marks != null && (Number.isNaN(marks) || marks < 0 || marks > max)) {
        return toast.error(`Marks for ${s.full_name} must be between 0 and ${max}`);
      }
      payload.push({
        exam_schedule_id: scheduleId,
        student_id: s.id,
        marks_obtained: marks,
        grade: marks == null ? null : gradeFor(percent(marks, max)),
        remarks,
        entered_by: profile.id,
        entered_at: new Date().toISOString(),
      });
    }
    if (!payload.length) return toast.info("Nothing to save");
    setSaving(true);
    try {
      await run(supabase.from("exam_marks").upsert(payload, { onConflict: "exam_schedule_id,student_id" }));
      toast.success(`Saved marks for ${payload.length} students`);
      setEdits({});
      qc.invalidateQueries({ queryKey: ["marks-roster"] });
      qc.invalidateQueries({ queryKey: ["exam-results"] });
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <Select
          className="w-full sm:w-96"
          value={scheduleId}
          onChange={(e) => {
            setScheduleId(e.target.value);
            setSectionId("");
            setEdits({});
          }}
          options={(schedules || []).map((s) => ({
            value: s.id,
            label: `${s.exam?.name ? `${s.exam.name} · ` : ""}${classLabel(s.class)} · ${s.subject?.name} (${formatDate(s.exam_date)})`,
          }))}
          placeholder="Choose exam paper"
        />
        <Select
          className="w-40"
          value={sectionId}
          onChange={(e) => {
            setSectionId(e.target.value);
            setEdits({});
          }}
          options={sections.map((s) => ({ value: s.id, label: `Section ${s.name}` }))}
          placeholder="Section"
          disabled={!scheduleId}
        />
      </div>

      {!schedules?.length ? (
        <EmptyState title="No exam papers to mark" message="Papers appear here once the admin adds them to an exam's date sheet." />
      ) : !scheduleId || !sectionId ? (
        <EmptyState title="Choose an exam paper and section" />
      ) : roster.error ? (
        <ErrorBlock error={roster.error} onRetry={roster.refetch} />
      ) : roster.isLoading ? (
        <LoadingBlock />
      ) : !rows.length ? (
        <EmptyState title="No students in this section" />
      ) : (
        <>
          <div className="flex flex-wrap gap-2 text-xs">
            <Badge>Max {max}</Badge>
            <Badge>Pass {Number(schedule.passing_marks)}</Badge>
            {locked ? <Badge tone="red">Marks entry is closed for this exam</Badge> : <Badge tone="green">Marks entry open</Badge>}
            <span className="text-muted-foreground">Leave blank for absent.</span>
          </div>
          <div className="overflow-x-auto border border-border">
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-xs text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 text-left font-medium">Roll</th>
                  <th className="px-3 py-2 text-left font-medium">Student</th>
                  <th className="px-3 py-2 text-left font-medium">Marks</th>
                  <th className="px-3 py-2 text-left font-medium">Grade</th>
                  <th className="px-3 py-2 text-left font-medium">Remarks</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((s) => {
                  const v = valueOf(s, "marks_obtained");
                  const n = v === "" ? null : Number(v);
                  const bad = n != null && (Number.isNaN(n) || n < 0 || n > max);
                  return (
                    <tr key={s.id} className="border-t border-border">
                      <td className="px-3 py-1.5 text-muted-foreground">{s.roll_no || "—"}</td>
                      <td className="px-3 py-1.5">{s.full_name}</td>
                      <td className="px-3 py-1.5">
                        <input
                          type="number"
                          inputMode="decimal"
                          min={0}
                          max={max}
                          step="0.5"
                          disabled={locked}
                          value={v}
                          onChange={(e) => setValue(s.id, "marks_obtained", e.target.value)}
                          className={`h-8 w-24 border bg-background px-2 text-sm ${bad ? "border-destructive" : "border-input"}`}
                        />
                      </td>
                      <td className="px-3 py-1.5">{n == null || bad ? "—" : gradeFor(percent(n, max))}</td>
                      <td className="px-3 py-1.5">
                        <input
                          disabled={locked}
                          value={valueOf(s, "remarks")}
                          onChange={(e) => setValue(s.id, "remarks", e.target.value)}
                          className="h-8 w-full min-w-40 border border-input bg-background px-2 text-sm"
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {!locked ? (
            <div className="flex justify-end">
              <Button size="lg" onClick={save} disabled={saving}>
                {saving ? <Spinner className="text-primary-foreground" /> : null} Save marks
              </Button>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
