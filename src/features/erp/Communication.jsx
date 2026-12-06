"use client";

import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import CrudManager from "@/components/erp/CrudManager";
import { Badge, DataTable, EmptyState, ErrorBlock, LoadingBlock, Panel, Select, StatusBadge } from "@/components/erp/ui";
import useAuth from "@/features/auth/hooks/useAuth";
import { classOptions, run, sectionOptions, useAction, useClasses, useSubjects } from "@/features/erp/hooks";
import { supabase } from "@/lib/supabase/client";
import { EVENT_TYPES, ROLE_LABELS, classLabel, formatDate, formatDateTime, todayISO } from "@/lib/erp";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------------ */
/* Notices                                                             */
/* ------------------------------------------------------------------ */

const AUDIENCES = [
  { value: "", label: "Everyone" },
  { value: "parent", label: "Parents" },
  { value: "student", label: "Students" },
  { value: "teacher", label: "Teachers" },
  { value: "accountant", label: "Accountants" },
  { value: "front_office", label: "Front office" },
  { value: "librarian", label: "Librarians" },
  { value: "transport_manager", label: "Transport managers" },
];

export function NoticeManager({ allowedClasses }) {
  const { profile } = useAuth();
  const { data: all } = useClasses();
  const classes = allowedClasses || all;
  return (
    <CrudManager
      table="notifications"
      select="*, author:profiles!notifications_created_by_fkey(full_name), class:classes(name), section:sections(name)"
      entityName="notice"
      addLabel="Post notice"
      canEdit={false}
      canDelete
      searchKeys={["title", "body"]}
      columns={[
        { key: "created_at", label: "Posted", render: (r) => formatDateTime(r.created_at) },
        {
          key: "title",
          label: "Notice",
          className: "max-w-md",
          render: (r) => (
            <div className="min-w-0">
              <p className="font-medium">{r.title}</p>
              {r.body ? <p className="line-clamp-2 text-xs whitespace-pre-line text-muted-foreground">{r.body}</p> : null}
            </div>
          ),
        },
        {
          key: "audience",
          label: "Audience",
          render: (r) => (
            <div className="flex flex-wrap gap-1">
              <Badge tone="blue">{r.target_role ? ROLE_LABELS[r.target_role] : "Everyone"}</Badge>
              {r.class ? <Badge>{classLabel(r.class, r.section)}</Badge> : null}
            </div>
          ),
        },
        { key: "author", label: "By", render: (r) => r.author?.full_name },
      ]}
      fields={[
        { name: "title", label: "Title", required: true, full: true },
        { name: "body", label: "Message", type: "textarea", rows: 5 },
        { name: "target_role", label: "Send to", type: "select", options: AUDIENCES.slice(1), placeholder: "Everyone" },
        { name: "target_class_id", label: "Only this class (optional)", type: "select", options: classOptions(classes), placeholder: "All classes", onChangeReset: ["target_section_id"] },
        { name: "target_section_id", label: "Only this section (optional)", type: "select", options: (v) => sectionOptions(classes, v.target_class_id), placeholder: "All sections", showWhen: (v) => !!v.target_class_id },
      ]}
      defaults={profile.role === "teacher" ? { target_role: "parent" } : {}}
      toRow={(v) => ({
        title: v.title.trim(),
        body: v.body || null,
        target_role: v.target_role || null,
        target_class_id: v.target_class_id || null,
        target_section_id: v.target_section_id || null,
        created_by: profile.id,
      })}
    />
  );
}

/** Read-only notice feed with read/unread tracking. */
export function NoticeFeed({ limit }) {
  const { profile, schoolId } = useAuth();
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["notice-feed", profile.id, limit || 0],
    queryFn: async () => {
      let query = supabase
        .from("notifications")
        .select("id, title, body, created_at, target_role, school_id, author:profiles!notifications_created_by_fkey(full_name), notification_reads(profile_id)")
        .order("created_at", { ascending: false });
      query = schoolId ? query.or(`school_id.eq.${schoolId},school_id.is.null`) : query;
      if (limit) query = query.limit(limit);
      return run(query);
    },
  });

  const markRead = async (n) => {
    if (n.notification_reads?.some((r) => r.profile_id === profile.id)) return;
    await supabase.from("notification_reads").insert({ notification_id: n.id, profile_id: profile.id });
    qc.invalidateQueries({ queryKey: ["notice-feed"] });
  };

  if (q.error) return <ErrorBlock error={q.error} onRetry={q.refetch} />;
  if (q.isLoading) return <LoadingBlock />;
  if (!q.data.length) return <EmptyState title="No notices" message="School announcements will appear here." />;

  return (
    <ul className="divide-y divide-border border border-border">
      {q.data.map((n) => {
        const unread = !n.notification_reads?.some((r) => r.profile_id === profile.id);
        return (
          <li key={n.id}>
            <details className="group" onToggle={(e) => e.currentTarget.open && markRead(n)}>
              <summary className="flex cursor-pointer list-none items-start justify-between gap-3 px-4 py-3 hover:bg-muted/30">
                <div className="min-w-0">
                  <p className={cn("text-sm", unread && "font-semibold")}>
                    {unread ? <span className="mr-2 inline-block size-2 rounded-full bg-primary align-middle" /> : null}
                    {n.title}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatDateTime(n.created_at)} · {n.school_id ? n.author?.full_name || "School" : "Head office"}
                  </p>
                </div>
              </summary>
              {n.body ? <p className="px-4 pb-4 text-sm whitespace-pre-line text-muted-foreground">{n.body}</p> : null}
            </details>
          </li>
        );
      })}
    </ul>
  );
}

/* ------------------------------------------------------------------ */
/* Calendar                                                            */
/* ------------------------------------------------------------------ */

const EVENT_TONE = { holiday: "green", exam: "red", event: "blue", meeting: "amber", other: "gray" };

export function EventsList({ editable }) {
  const { profile } = useAuth();
  if (editable) {
    return (
      <CrudManager
        table="school_events"
        order={{ column: "start_date", ascending: true }}
        entityName="event"
        addLabel="Add event / holiday"
        searchKeys={["title", "description"]}
        columns={[
          { key: "start_date", label: "Date", render: (r) => (r.end_date && r.end_date !== r.start_date ? `${formatDate(r.start_date)} – ${formatDate(r.end_date)}` : formatDate(r.start_date)) },
          { key: "title", label: "Event", render: (r) => <span className="font-medium">{r.title}</span> },
          { key: "event_type", label: "Type", render: (r) => <Badge tone={EVENT_TONE[r.event_type]}>{r.event_type}</Badge> },
          { key: "description", label: "Details", className: "max-w-sm truncate" },
        ]}
        fields={[
          { name: "title", label: "Title", required: true, full: true },
          { name: "event_type", label: "Type", type: "select", required: true, options: EVENT_TYPES },
          { name: "start_date", label: "Date", type: "date", required: true },
          { name: "end_date", label: "Until (optional)", type: "date" },
          { name: "description", label: "Details", type: "textarea" },
        ]}
        defaults={{ event_type: "event", start_date: todayISO() }}
        toRow={(v) => ({ title: v.title.trim(), event_type: v.event_type, start_date: v.start_date, end_date: v.end_date || null, description: v.description || null, created_by: profile.id })}
      />
    );
  }
  return <EventsReadOnly />;
}

function EventsReadOnly() {
  const { schoolId } = useAuth();
  const [showPast, setShowPast] = useState(false);
  const today = todayISO();
  const q = useQuery({
    queryKey: ["school_events", "feed", schoolId, showPast],
    enabled: !!schoolId,
    queryFn: () => {
      let query = supabase.from("school_events").select("*").eq("school_id", schoolId).order("start_date");
      if (!showPast) query = query.or(`start_date.gte.${today},end_date.gte.${today}`);
      return run(query);
    },
  });
  return (
    <DataTable
      rows={q.data}
      loading={q.isLoading}
      error={q.error}
      toolbar={
        <Button variant="outline" size="sm" onClick={() => setShowPast((s) => !s)}>
          {showPast ? "Upcoming only" : "Show past events"}
        </Button>
      }
      columns={[
        { key: "start_date", label: "Date", render: (r) => (r.end_date && r.end_date !== r.start_date ? `${formatDate(r.start_date)} – ${formatDate(r.end_date)}` : formatDate(r.start_date)) },
        { key: "title", label: "Event", render: (r) => <span className="font-medium">{r.title}</span> },
        { key: "event_type", label: "Type", render: (r) => <Badge tone={EVENT_TONE[r.event_type]}>{r.event_type}</Badge> },
        { key: "description", label: "Details" },
      ]}
      empty={<EmptyState title="No upcoming events" />}
    />
  );
}

/* ------------------------------------------------------------------ */
/* Homework                                                            */
/* ------------------------------------------------------------------ */

export function HomeworkManager({ allowedClasses, teacherOnly }) {
  const { profile } = useAuth();
  const { data: all } = useClasses();
  const { data: subjects } = useSubjects();
  const classes = allowedClasses || all;
  return (
    <CrudManager
      table="homework"
      select="*, class:classes(name), section:sections(name), subject:subjects(name), teacher:profiles(full_name)"
      filters={teacherOnly ? { teacher_profile_id: profile.id } : {}}
      entityName="homework"
      addLabel="Give homework"
      searchKeys={["title", (r) => r.subject?.name]}
      columns={[
        { key: "created_at", label: "Given", render: (r) => formatDate(r.created_at) },
        { key: "class", label: "Class", render: (r) => classLabel(r.class, r.section) },
        { key: "subject", label: "Subject", render: (r) => r.subject?.name || "—" },
        {
          key: "title",
          label: "Homework",
          className: "max-w-md",
          render: (r) => (
            <div>
              <p className="font-medium">{r.title}</p>
              {r.description ? <p className="line-clamp-2 text-xs text-muted-foreground">{r.description}</p> : null}
            </div>
          ),
        },
        { key: "due_date", label: "Due", render: (r) => formatDate(r.due_date) },
        ...(teacherOnly ? [] : [{ key: "teacher", label: "Teacher", render: (r) => r.teacher?.full_name }]),
      ]}
      fields={[
        { name: "class_id", label: "Class", type: "select", required: true, options: classOptions(classes), onChangeReset: ["section_id"] },
        { name: "section_id", label: "Section", type: "select", required: true, options: (v) => sectionOptions(classes, v.class_id) },
        { name: "subject_id", label: "Subject", type: "select", options: (subjects || []).map((s) => ({ value: s.id, label: s.name })) },
        { name: "due_date", label: "Due date", type: "date" },
        { name: "title", label: "Title", required: true, full: true },
        { name: "description", label: "Instructions", type: "textarea", rows: 4 },
      ]}
      fromRow={(r) => r}
      toRow={(v, { editing }) => ({
        class_id: v.class_id,
        section_id: v.section_id,
        subject_id: v.subject_id || null,
        due_date: v.due_date || null,
        title: v.title.trim(),
        description: v.description || null,
        teacher_profile_id: editing?.teacher_profile_id || profile.id,
      })}
    />
  );
}

export function HomeworkFeed({ sectionId }) {
  const q = useQuery({
    queryKey: ["homework", "section", sectionId],
    enabled: !!sectionId,
    queryFn: () =>
      run(supabase.from("homework").select("*, subject:subjects(name), teacher:profiles(full_name)").eq("section_id", sectionId).order("created_at", { ascending: false }).limit(100)),
  });
  const today = todayISO();
  if (!sectionId) return <EmptyState title="No class assigned" />;
  if (q.error) return <ErrorBlock error={q.error} onRetry={q.refetch} />;
  if (q.isLoading) return <LoadingBlock />;
  if (!q.data.length) return <EmptyState title="No homework" message="Homework given by teachers will appear here." />;
  return (
    <div className="space-y-3">
      {q.data.map((h) => (
        <Panel
          key={h.id}
          title={h.title}
          description={`${h.subject?.name || "General"} · ${h.teacher?.full_name || ""} · given ${formatDate(h.created_at)}`}
          actions={h.due_date ? <Badge tone={h.due_date < today ? "gray" : "amber"}>Due {formatDate(h.due_date)}</Badge> : null}
        >
          <p className="text-sm whitespace-pre-line text-muted-foreground">{h.description || "No extra instructions."}</p>
        </Panel>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Leave requests                                                      */
/* ------------------------------------------------------------------ */

export function LeaveReview({ studentOnly, sectionIds }) {
  const { schoolId, profile } = useAuth();
  const [status, setStatus] = useState("pending");
  const q = useQuery({
    queryKey: ["leave_requests", "review", schoolId, status],
    enabled: !!schoolId,
    queryFn: () => {
      let query = supabase
        .from("leave_requests")
        .select("*, requester:profiles!leave_requests_requester_profile_id_fkey(full_name, role), student:students(full_name, section_id, class:classes(name), section:sections(name)), reviewer:profiles!leave_requests_reviewed_by_fkey(full_name)")
        .eq("school_id", schoolId)
        .order("created_at", { ascending: false });
      if (status) query = query.eq("status", status);
      if (studentOnly) query = query.not("student_id", "is", null);
      return run(query);
    },
  });
  const rows = useMemo(() => (q.data || []).filter((r) => !sectionIds || (r.student && sectionIds.has(r.student.section_id))), [q.data, sectionIds]);

  const decide = useAction(
    ({ id, decision }) => run(supabase.from("leave_requests").update({ status: decision, reviewed_by: profile.id, reviewed_at: new Date().toISOString() }).eq("id", id)),
    { success: (_, v) => `Leave ${v.decision}`, invalidate: ["leave_requests", "dashboard", "attendance-roster"] }
  );

  return (
    <DataTable
      rows={rows}
      loading={q.isLoading}
      error={q.error}
      onRetry={q.refetch}
      searchKeys={[(r) => r.student?.full_name, (r) => r.requester?.full_name, "reason"]}
      toolbar={
        <Select
          className="w-36"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          options={[
            { value: "pending", label: "Pending" },
            { value: "approved", label: "Approved" },
            { value: "rejected", label: "Rejected" },
          ]}
          placeholder="All"
        />
      }
      columns={[
        {
          key: "who",
          label: "For",
          render: (r) =>
            r.student ? (
              <div>
                <p className="font-medium">{r.student.full_name}</p>
                <p className="text-xs text-muted-foreground">{classLabel(r.student.class, r.student.section)}</p>
              </div>
            ) : (
              <div>
                <p className="font-medium">{r.requester?.full_name}</p>
                <p className="text-xs text-muted-foreground">Staff · {ROLE_LABELS[r.requester?.role]}</p>
              </div>
            ),
        },
        { key: "dates", label: "Dates", render: (r) => (r.from_date === r.to_date ? formatDate(r.from_date) : `${formatDate(r.from_date)} – ${formatDate(r.to_date)}`) },
        { key: "reason", label: "Reason", className: "max-w-sm whitespace-normal" },
        { key: "requester", label: "Applied by", render: (r) => (r.student ? r.requester?.full_name : "—") },
        { key: "status", label: "Status", render: (r) => <StatusBadge status={r.status} /> },
        {
          key: "_a",
          label: "",
          className: "w-px",
          render: (r) =>
            r.status === "pending" ? (
              <div className="flex gap-1">
                <Button size="sm" onClick={() => decide.mutate({ id: r.id, decision: "approved" })}>
                  <Check /> Approve
                </Button>
                <Button size="sm" variant="destructive" onClick={() => decide.mutate({ id: r.id, decision: "rejected" })}>
                  <X /> Reject
                </Button>
              </div>
            ) : (
              <span className="text-xs text-muted-foreground">{r.reviewer?.full_name}</span>
            ),
        },
      ]}
      empty={<EmptyState title="No leave requests" />}
    />
  );
}

/** Leave applications by the signed-in user (parent for a child, or staff for themselves). */
export function MyLeave({ studentId }) {
  const { profile } = useAuth();
  return (
    <CrudManager
      table="leave_requests"
      queryKey={["leave_requests", "mine", studentId || "self"]}
      filters={{ requester_profile_id: profile.id, ...(studentId ? { student_id: studentId } : {}) }}
      select="*, reviewer:profiles!leave_requests_reviewed_by_fkey(full_name)"
      entityName="leave request"
      addLabel="Apply for leave"
      canEdit={false}
      columns={[
        { key: "dates", label: "Dates", render: (r) => (r.from_date === r.to_date ? formatDate(r.from_date) : `${formatDate(r.from_date)} – ${formatDate(r.to_date)}`) },
        { key: "reason", label: "Reason", className: "max-w-md whitespace-normal" },
        { key: "status", label: "Status", render: (r) => <StatusBadge status={r.status} /> },
        { key: "reviewer", label: "Reviewed by", render: (r) => r.reviewer?.full_name || "—" },
      ]}
      fields={[
        { name: "from_date", label: "From", type: "date", required: true },
        { name: "to_date", label: "To", type: "date", required: true },
        { name: "reason", label: "Reason", type: "textarea", required: true },
      ]}
      defaults={{ from_date: todayISO(), to_date: todayISO() }}
      toRow={(v) => {
        if (v.to_date < v.from_date) throw new Error("'To' date must be on or after 'From' date");
        return { from_date: v.from_date, to_date: v.to_date, reason: v.reason.trim(), requester_profile_id: profile.id, student_id: studentId || null, status: "pending" };
      }}
      emptyMessage="Applications you submit will show here with their status."
    />
  );
}
