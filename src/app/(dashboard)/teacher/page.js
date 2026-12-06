"use client";

import { useQuery } from "@tanstack/react-query";
import { CalendarCheck, ClipboardList, PlaneTakeoff, Users } from "lucide-react";
import { EmptyState, ErrorBlock, LinkButton, LoadingBlock, PageHeader, Panel, StatCard, StatGrid } from "@/components/erp/ui";
import useAuth from "@/features/auth/hooks/useAuth";
import { NoticeFeed } from "@/features/erp/Communication";
import { run } from "@/features/erp/hooks";
import useTeacherScope from "@/features/teacher/useTeacherScope";
import { supabase } from "@/lib/supabase/client";
import { classLabel, firstName, formatDate, formatTime, todayISO } from "@/lib/erp";

export default function TeacherDashboard() {
  const { profile, school } = useAuth();
  const scope = useTeacherScope();
  const today = todayISO();
  const dow = ((new Date().getDay() + 6) % 7) + 1;
  const todays = scope.slots.filter((s) => s.day_of_week === dow).sort((a, b) => a.period_number - b.period_number);
  const ids = [...scope.sectionIds];

  const stats = useQuery({
    queryKey: ["teacher-dashboard", profile.id, ids.join(",")],
    enabled: !scope.loading,
    queryFn: async () => {
      if (!ids.length) return { students: 0, unmarked: [], leave: 0 };
      const [students, marked, leave] = await Promise.all([
        run(supabase.from("students").select("id, section_id").in("section_id", ids).eq("is_active", true)),
        run(supabase.from("attendance").select("student_id, students!inner(section_id)").eq("date", today).is("period_number", null).in("students.section_id", ids)),
        run(supabase.from("leave_requests").select("id, student:students!inner(section_id)").eq("status", "pending").in("student.section_id", ids)),
      ]);
      const markedSections = new Set(marked.map((m) => m.students.section_id));
      return { students: students.length, unmarked: ids.filter((id) => !markedSections.has(id)), leave: leave.length };
    },
  });

  const sectionName = (id) => {
    for (const c of scope.classes) for (const s of c.sections) if (s.id === id) return classLabel(c, s);
    return "";
  };

  return (
    <div className="space-y-6">
      <PageHeader title={`Good day, ${firstName(profile.full_name)}`} description={`${school?.name || ""} · ${formatDate(today)}`} actions={<LinkButton href="/teacher/attendance">Take attendance</LinkButton>} />

      {scope.error ? <ErrorBlock error={scope.error} /> : null}

      <StatGrid>
        <StatCard label="My classes" value={scope.sectionIds.size} icon={Users} />
        <StatCard label="My students" value={stats.data?.students ?? "—"} icon={Users} tone="info" />
        <StatCard
          label="Attendance pending today"
          value={stats.data ? stats.data.unmarked.length : "—"}
          hint={stats.data?.unmarked.length ? stats.data.unmarked.map(sectionName).join(", ") : "All marked"}
          icon={CalendarCheck}
          tone={stats.data?.unmarked.length ? "warn" : "good"}
        />
        <StatCard label="Leave requests" value={stats.data?.leave ?? "—"} icon={PlaneTakeoff} tone={stats.data?.leave ? "warn" : "default"} />
      </StatGrid>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Today's classes" actions={<LinkButton size="sm" variant="ghost" href="/teacher/timetable">Full timetable</LinkButton>}>
          {scope.loading ? (
            <LoadingBlock />
          ) : todays.length ? (
            <ul className="divide-y divide-border">
              {todays.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <span>
                    <span className="mr-2 text-muted-foreground">P{s.period_number}</span>
                    <strong>{s.subject?.name}</strong> · {classLabel(s.class, s.section)}
                    {s.room ? <span className="text-muted-foreground"> · {s.room}</span> : null}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {formatTime(s.start_time)}–{formatTime(s.end_time)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={ClipboardList} title="No classes today" />
          )}
        </Panel>
        <Panel title="Latest notices" actions={<LinkButton size="sm" variant="ghost" href="/teacher/notices">All notices</LinkButton>}>
          <NoticeFeed limit={5} />
        </Panel>
      </div>
    </div>
  );
}
