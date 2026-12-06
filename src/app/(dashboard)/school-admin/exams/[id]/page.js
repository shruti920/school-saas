"use client";

import { useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import CrudManager from "@/components/erp/CrudManager";
import { Badge, DataTable, EmptyState, ErrorBlock, LinkButton, LoadingBlock, PageHeader, Select, TabBar } from "@/components/erp/ui";
import MarksEntry from "@/features/erp/MarksEntry";
import { classOptions, run, sectionOptions, useAction, useClasses, useSubjects } from "@/features/erp/hooks";
import { supabase } from "@/lib/supabase/client";
import { byRoll, classLabel, formatDate, formatTime, gradeFor, percent } from "@/lib/erp";

const SCHEDULE_SELECT = "*, class:classes(id, name, sort_order, sections(id, name)), subject:subjects(id, name)";

function ResultSheet({ exam, schedules }) {
  const { data: classes } = useClasses();
  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const papers = useMemo(() => schedules.filter((s) => s.class_id === classId), [schedules, classId]);

  const q = useQuery({
    queryKey: ["exam-results", exam.id, sectionId],
    enabled: !!sectionId && papers.length > 0,
    queryFn: async () => {
      const students = (await run(supabase.from("students").select("id, full_name, roll_no").eq("section_id", sectionId).eq("is_active", true).order("full_name"))).sort(byRoll);
      const ids = students.map((s) => s.id);
      const marks = ids.length ? await run(supabase.from("exam_marks").select("student_id, exam_schedule_id, marks_obtained").in("exam_schedule_id", papers.map((p) => p.id)).in("student_id", ids)) : [];
      const maxTotal = papers.reduce((s, p) => s + Number(p.max_marks), 0);
      const rows = students.map((s) => {
        const mine = Object.fromEntries(marks.filter((m) => m.student_id === s.id).map((m) => [m.exam_schedule_id, m.marks_obtained]));
        const total = papers.reduce((sum, p) => sum + Number(mine[p.id] || 0), 0);
        const failed = papers.some((p) => mine[p.id] != null && Number(mine[p.id]) < Number(p.passing_marks));
        return { ...s, marks: mine, total, pct: percent(total, maxTotal), failed, entered: Object.keys(mine).length };
      });
      const ranked = [...rows].sort((a, b) => b.total - a.total);
      ranked.forEach((r, i) => (r.rank = i > 0 && r.total === ranked[i - 1].total ? ranked[i - 1].rank : i + 1));
      return rows;
    },
  });

  const exportCsv = () => {
    const head = ["Roll", "Name", ...papers.map((p) => p.subject?.name), "Total", "%", "Grade", "Rank"];
    const lines = [head, ...(q.data || []).map((r) => [r.roll_no || "", r.full_name, ...papers.map((p) => r.marks[p.id] ?? ""), r.total, r.pct, gradeFor(r.pct), r.rank])];
    const blob = new Blob([lines.map((l) => l.map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(",")).join("\n")], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${exam.name}-results.csv`;
    a.click();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <Select className="w-44" value={classId} onChange={(e) => { setClassId(e.target.value); setSectionId(""); }} options={classOptions(classes)} placeholder="Choose class" />
        <Select className="w-40" value={sectionId} onChange={(e) => setSectionId(e.target.value)} options={sectionOptions(classes, classId)} placeholder="Section" disabled={!classId} />
        {q.data?.length ? <Button variant="outline" onClick={exportCsv}>Export CSV</Button> : null}
      </div>
      {!sectionId ? (
        <EmptyState title="Choose a class and section" />
      ) : !papers.length ? (
        <EmptyState title="No papers for this class" message="Add this class to the date sheet first." />
      ) : (
        <DataTable
          rows={q.data}
          loading={q.isLoading}
          error={q.error}
          pageSize={100}
          columns={[
            { key: "rank", label: "Rank" },
            { key: "full_name", label: "Student" },
            ...papers.map((p) => ({ key: p.id, label: `${p.subject?.name} /${Number(p.max_marks)}`, render: (r) => r.marks[p.id] ?? <span className="text-muted-foreground">—</span> })),
            { key: "total", label: "Total" },
            { key: "pct", label: "%", render: (r) => `${r.pct}%` },
            { key: "grade", label: "Grade", render: (r) => gradeFor(r.pct) },
            { key: "result", label: "Result", render: (r) => (r.entered < papers.length ? <Badge tone="amber">Incomplete</Badge> : <Badge tone={r.failed ? "red" : "green"}>{r.failed ? "Fail" : "Pass"}</Badge>) },
          ]}
        />
      )}
    </div>
  );
}

export default function ExamDetailPage() {
  const { id } = useParams();
  const [tab, setTab] = useState("schedule");
  const { data: classes } = useClasses();
  const { data: subjects } = useSubjects();

  const exam = useQuery({ queryKey: ["exams", "detail", id], queryFn: () => run(supabase.from("exams").select("*").eq("id", id).single()) });
  const schedules = useQuery({
    queryKey: ["exam_schedule", id],
    queryFn: () => run(supabase.from("exam_schedule").select(SCHEDULE_SELECT).eq("exam_id", id).order("exam_date")),
  });

  const toggle = useAction((patch) => run(supabase.from("exams").update(patch).eq("id", id)), { success: "Exam updated", invalidate: ["exams"] });

  if (exam.error) return <ErrorBlock error={exam.error} onRetry={exam.refetch} />;
  if (exam.isLoading) return <LoadingBlock />;
  const e = exam.data;
  const scheduleRows = (schedules.data || []).map((s) => ({ ...s, exam: e }));

  return (
    <div className="space-y-6">
      <PageHeader
        title={e.name}
        description={`${e.academic_year}${e.start_date ? ` · ${formatDate(e.start_date)} – ${formatDate(e.end_date)}` : ""}`}
        actions={
          <>
            <LinkButton href="/school-admin/exams">All exams</LinkButton>
            <Button variant={e.marks_entry_open ? "outline" : "default"} onClick={() => toggle.mutate({ marks_entry_open: !e.marks_entry_open })}>
              {e.marks_entry_open ? "Close marks entry" : "Open marks entry"}
            </Button>
            <Button variant={e.results_published ? "destructive" : "default"} onClick={() => toggle.mutate({ results_published: !e.results_published })}>
              {e.results_published ? "Unpublish results" : "Publish results"}
            </Button>
          </>
        }
      />
      <TabBar
        tabs={[
          { value: "schedule", label: "Date sheet" },
          { value: "marks", label: "Enter marks" },
          { value: "results", label: "Result sheet" },
        ]}
        value={tab}
        onChange={setTab}
      />

      {tab === "schedule" ? (
        <CrudManager
          table="exam_schedule"
          select={SCHEDULE_SELECT}
          scoped={false}
          filters={{ exam_id: id }}
          queryKey={["exam_schedule", id]}
          order={{ column: "exam_date", ascending: true }}
          entityName="paper"
          addLabel="Add paper"
          columns={[
            { key: "exam_date", label: "Date", render: (r) => formatDate(r.exam_date) },
            { key: "time", label: "Time", render: (r) => `${formatTime(r.start_time)} – ${formatTime(r.end_time)}` },
            { key: "class", label: "Class", render: (r) => classLabel(r.class) },
            { key: "subject", label: "Subject", render: (r) => r.subject?.name },
            { key: "room", label: "Room" },
            { key: "marks", label: "Max / Pass", render: (r) => `${Number(r.max_marks)} / ${Number(r.passing_marks)}` },
          ]}
          fields={[
            { name: "class_id", label: "Class", type: "select", required: true, options: classOptions(classes) },
            { name: "subject_id", label: "Subject", type: "select", required: true, options: (subjects || []).map((s) => ({ value: s.id, label: s.name })) },
            { name: "exam_date", label: "Date", type: "date", required: true },
            { name: "room", label: "Room" },
            { name: "start_time", label: "Starts", type: "time", required: true },
            { name: "end_time", label: "Ends", type: "time", required: true },
            { name: "max_marks", label: "Max marks", type: "number", required: true, min: 1 },
            { name: "passing_marks", label: "Passing marks", type: "number", required: true, min: 0 },
          ]}
          defaults={{ start_time: "09:00", end_time: "12:00", max_marks: 100, passing_marks: 33, exam_date: e.start_date || "" }}
          fromRow={(r) => ({ ...r, start_time: r.start_time?.slice(0, 5), end_time: r.end_time?.slice(0, 5) })}
          toRow={(v) => {
            if (Number(v.passing_marks) > Number(v.max_marks)) throw new Error("Passing marks cannot exceed max marks");
            return {
              exam_id: id,
              class_id: v.class_id,
              subject_id: v.subject_id,
              exam_date: v.exam_date,
              start_time: v.start_time,
              end_time: v.end_time,
              room: v.room || null,
              max_marks: Number(v.max_marks),
              passing_marks: Number(v.passing_marks),
            };
          }}
        />
      ) : null}
      {tab === "marks" ? (schedules.isLoading ? <LoadingBlock /> : <MarksEntry schedules={scheduleRows} />) : null}
      {tab === "results" ? <ResultSheet exam={e} schedules={schedules.data || []} /> : null}
    </div>
  );
}
