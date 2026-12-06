"use client";

import { useQuery } from "@tanstack/react-query";
import { Award, CalendarCheck, ClipboardList, Wallet } from "lucide-react";
import { EmptyState, ErrorBlock, KeyValue, LinkButton, LoadingBlock, PageHeader, Panel, StatCard, StatGrid, Badge } from "@/components/erp/ui";
import useAuth from "@/features/auth/hooks/useAuth";
import { EventsList, HomeworkFeed, MyLeave, NoticeFeed } from "@/features/erp/Communication";
import { run } from "@/features/erp/hooks";
import { useChild } from "@/features/family/ChildContext";
import { AttendanceView, FeeLedgerView, LibraryView, ResultsView, SectionTimetable, useFeeLedger } from "@/features/family/StudentViews";
import { supabase } from "@/lib/supabase/client";
import { classLabel, firstName, formatCurrency, formatDate, formatDateTime, formatTime, percent, todayISO } from "@/lib/erp";

/** Wraps a page that needs the selected child. */
function WithChild({ title, description, children }) {
  const { student, loading, error } = useChild();
  const { profile } = useAuth();
  return (
    <div className="space-y-6">
      <PageHeader title={title} description={student ? `${description ? `${description} · ` : ""}${student.full_name}, ${classLabel(student.class, student.section)}` : description} />
      {error ? (
        <ErrorBlock error={error} />
      ) : loading ? (
        <LoadingBlock />
      ) : !student ? (
        <EmptyState
          title={profile.role === "parent" ? "No child linked to your account" : "Your student record is not linked yet"}
          message="Please contact the school office to link your account."
        />
      ) : (
        children(student)
      )}
    </div>
  );
}

function useBase() {
  const { profile } = useAuth();
  return profile.role === "parent" ? "/parent" : "/student";
}

export function FamilyDashboard() {
  const { profile } = useAuth();
  const { student } = useChild();
  const base = useBase();
  const ledger = useFeeLedger(student?.id);
  const today = todayISO();
  const dow = ((new Date().getDay() + 6) % 7) + 1;

  const summary = useQuery({
    queryKey: ["family-dashboard", student?.id],
    enabled: !!student,
    queryFn: async () => {
      const [att, slots, hw] = await Promise.all([
        run(supabase.from("attendance").select("status, date").eq("student_id", student.id).is("period_number", null)),
        run(supabase.from("timetable_slots").select("period_number, start_time, end_time, subject:subjects(name), teacher:profiles!timetable_slots_teacher_profile_id_fkey(full_name)").eq("section_id", student.section_id).eq("day_of_week", dow).order("period_number")),
        run(supabase.from("homework").select("id, title, due_date, subject:subjects(name)").eq("section_id", student.section_id).gte("due_date", today).order("due_date").limit(5)),
      ]);
      const present = att.filter((a) => ["present", "late", "half_day"].includes(a.status)).length;
      return { pct: percent(present, att.length), days: att.length, todayStatus: att.find((a) => a.date === today)?.status, slots, hw };
    },
  });

  const dueNow = (ledger.data || []).filter((r) => r.due_date <= today).reduce((s, r) => s + r.balance, 0);

  return (
    <WithChild title={`Hello, ${firstName(profile.full_name)}`} description={formatDate(today)}>
      {(s) => (
        <>
          <StatGrid>
            <StatCard
              label="Attendance"
              value={summary.data?.days ? `${summary.data.pct}%` : "—"}
              hint={summary.data?.todayStatus ? `Today: ${summary.data.todayStatus.replace("_", " ")}` : "Today: not marked yet"}
              icon={CalendarCheck}
              tone={summary.data?.pct >= 75 ? "good" : "warn"}
            />
            <StatCard label="Fees due now" value={ledger.isLoading ? "—" : formatCurrency(dueNow)} icon={Wallet} tone={dueNow ? "bad" : "good"} />
            <StatCard label="Homework due" value={summary.data?.hw.length ?? "—"} icon={ClipboardList} tone="info" />
            <StatCard label="Class" value={classLabel(s.class, s.section)} hint={`Adm. no. ${s.admission_no}${s.roll_no ? ` · Roll ${s.roll_no}` : ""}`} icon={Award} />
          </StatGrid>

          <div className="grid gap-6 lg:grid-cols-2">
            <Panel title="Today's timetable" actions={<LinkButton size="sm" variant="ghost" href={`${base}/timetable`}>Full week</LinkButton>}>
              {summary.isLoading ? (
                <LoadingBlock />
              ) : summary.data?.slots.length ? (
                <ul className="divide-y divide-border">
                  {summary.data.slots.map((sl) => (
                    <li key={sl.period_number} className="flex justify-between gap-2 py-2 text-sm">
                      <span>
                        <span className="mr-2 text-muted-foreground">P{sl.period_number}</span>
                        <strong>{sl.subject?.name}</strong> <span className="text-muted-foreground">· {sl.teacher?.full_name}</span>
                      </span>
                      <span className="text-xs text-muted-foreground">{formatTime(sl.start_time)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState title="No classes today" />
              )}
            </Panel>
            <Panel title="Upcoming homework" actions={<LinkButton size="sm" variant="ghost" href={`${base}/homework`}>All homework</LinkButton>}>
              {summary.data?.hw.length ? (
                <ul className="divide-y divide-border">
                  {summary.data.hw.map((h) => (
                    <li key={h.id} className="flex justify-between gap-2 py-2 text-sm">
                      <span>
                        <strong>{h.subject?.name || "General"}</strong> · {h.title}
                      </span>
                      <Badge tone="amber">Due {formatDate(h.due_date)}</Badge>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState title="Nothing due" />
              )}
            </Panel>
          </div>

          <Panel title="Latest notices" actions={<LinkButton size="sm" variant="ghost" href={`${base}/notices`}>All notices</LinkButton>}>
            <NoticeFeed limit={5} />
          </Panel>

          <Panel title="Student details">
            <KeyValue
              items={[
                ["Name", s.full_name],
                ["Class", classLabel(s.class, s.section)],
                ["Admission no.", s.admission_no],
                ["Date of birth", formatDate(s.date_of_birth)],
                ["Blood group", s.blood_group],
                ["Guardian", s.guardian_name],
                ["Guardian phone", s.guardian_phone],
                ["Address", s.address],
              ]}
            />
          </Panel>
        </>
      )}
    </WithChild>
  );
}

export function FamilyTimetable() {
  return <WithChild title="Timetable">{(s) => <SectionTimetable sectionId={s.section_id} />}</WithChild>;
}

export function FamilyAttendance() {
  return <WithChild title="Attendance">{(s) => <AttendanceView studentId={s.id} />}</WithChild>;
}

export function FamilyHomework() {
  return <WithChild title="Homework">{(s) => <HomeworkFeed sectionId={s.section_id} />}</WithChild>;
}

export function FamilyResults() {
  return <WithChild title="Results" description="Report cards">{(s) => <ResultsView studentId={s.id} />}</WithChild>;
}

export function FamilyFees() {
  return (
    <WithChild title="Fees">
      {(s) => (
        <>
          <FeeLedgerView student={s} />
          <p className="text-xs text-muted-foreground">To pay, visit the school accounts office or use the payment details shared by the school. Receipts appear here as soon as payment is recorded.</p>
        </>
      )}
    </WithChild>
  );
}

export function FamilyLibrary() {
  return <WithChild title="Library">{(s) => <LibraryView studentId={s.id} />}</WithChild>;
}

export function FamilyCalendar() {
  return (
    <div className="space-y-6">
      <PageHeader title="School calendar" description="Holidays, exams and events." />
      <EventsList />
    </div>
  );
}

export function FamilyNotices() {
  return (
    <div className="space-y-6">
      <PageHeader title="Notices" description="Circulars and announcements from the school." />
      <NoticeFeed />
    </div>
  );
}

export function ParentNotes() {
  return (
    <WithChild title="Teacher notes" description="Messages from teachers">
      {(s) => <TeacherNotesFeed student={s} />}
    </WithChild>
  );
}

function TeacherNotesFeed({ student }) {
  const q = useQuery({
    queryKey: ["teacher-notes", student.id],
    queryFn: () =>
      run(
        supabase
          .from("teacher_notes")
          .select("*, teacher:profiles(full_name)")
          .or(`student_id.eq.${student.id},section_id.eq.${student.section_id}`)
          .order("created_at", { ascending: false })
      ),
  });
  if (q.error) return <ErrorBlock error={q.error} onRetry={q.refetch} />;
  if (q.isLoading) return <LoadingBlock />;
  if (!q.data.length) return <EmptyState title="No notes yet" message="Notes from your child's teachers will appear here." />;
  return (
    <div className="space-y-3">
      {q.data.map((n) => (
        <Panel
          key={n.id}
          title={n.teacher?.full_name}
          description={formatDateTime(n.created_at)}
          actions={<Badge tone={n.visibility === "individual" ? "primary" : "blue"}>{n.visibility === "individual" ? "About your child" : "Whole class"}</Badge>}
        >
          <p className="text-sm whitespace-pre-line">{n.content}</p>
        </Panel>
      ))}
    </div>
  );
}

export function ParentLeave() {
  return (
    <WithChild title="Apply for leave" description="The class teacher will approve it">
      {(s) => <MyLeave key={s.id} studentId={s.id} />}
    </WithChild>
  );
}
