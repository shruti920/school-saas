"use client";

import { Users, UserCog, CalendarCheck, Wallet, AlertTriangle, UserPlus, PlaneTakeoff, Library, Megaphone, CalendarDays } from "lucide-react";
import { EmptyState, ErrorBlock, LoadingBlock, PageHeader, Panel, StatCard, StatGrid, Badge, LinkButton } from "@/components/erp/ui";
import useAuth from "@/features/auth/hooks/useAuth";
import { run, useSchoolQuery } from "@/features/erp/hooks";
import { supabase } from "@/lib/supabase/client";
import { ROLE_LABELS, firstName, formatCurrency, formatDate, percent, todayISO } from "@/lib/erp";

const count = (q) => run(q).then((n) => (typeof n === "number" ? n : 0));

async function loadDashboard(schoolId, role) {
  const today = todayISO();
  const monthStart = `${today.slice(0, 7)}-01`;
  const isAdmin = role === "admin";
  const fees = isAdmin || role === "accountant";
  const office = isAdmin || role === "front_office";

  const [students, staff, attendance, enquiries, leave, collected, dues, library, notices, events] = await Promise.all([
    count(supabase.from("students").select("id", { count: "exact", head: true }).eq("school_id", schoolId).eq("is_active", true)),
    count(supabase.from("profiles").select("id", { count: "exact", head: true }).eq("school_id", schoolId).not("role", "in", "(student,parent)").eq("is_active", true)),
    office ? run(supabase.from("attendance").select("status").eq("school_id", schoolId).eq("date", today).is("period_number", null)) : [],
    office ? count(supabase.from("admission_enquiries").select("id", { count: "exact", head: true }).eq("school_id", schoolId).eq("status", "new")) : 0,
    office ? count(supabase.from("leave_requests").select("id", { count: "exact", head: true }).eq("school_id", schoolId).eq("status", "pending")) : 0,
    fees
      ? run(
          supabase
            .from("fee_payments")
            .select("amount_paid, sfa:student_fee_assignments!inner(school_id)")
            .eq("sfa.school_id", schoolId)
            .eq("status", "success")
            .gte("paid_at", monthStart)
        )
      : [],
    fees
      ? run(
          supabase
            .from("student_fee_assignments")
            .select("amount_due, fee_payments(amount_paid, status), fee_waivers(waived_amount)")
            .eq("school_id", schoolId)
            .in("status", ["pending", "partial", "overdue"])
            .lte("due_date", today)
        )
      : [],
    isAdmin || role === "librarian"
      ? run(supabase.from("library_issues").select("due_date").eq("school_id", schoolId).is("return_date", null))
      : [],
    run(supabase.from("notifications").select("id, title, created_at, target_role").eq("school_id", schoolId).order("created_at", { ascending: false }).limit(5)),
    run(supabase.from("school_events").select("id, title, start_date, event_type").eq("school_id", schoolId).gte("start_date", today).order("start_date").limit(5)),
  ]);

  const present = attendance.filter((a) => ["present", "late", "half_day"].includes(a.status)).length;
  const outstanding = dues.reduce((sum, d) => {
    const paid = (d.fee_payments || []).filter((p) => p.status === "success").reduce((s, p) => s + Number(p.amount_paid), 0);
    const waived = (d.fee_waivers || []).reduce((s, w) => s + Number(w.waived_amount), 0);
    return sum + Math.max(0, Number(d.amount_due) - paid - waived);
  }, 0);

  return {
    students,
    staff,
    attendanceMarked: attendance.length,
    attendanceRate: percent(present, attendance.length),
    enquiries,
    leave,
    collected: collected.reduce((s, p) => s + Number(p.amount_paid), 0),
    outstanding,
    duesCount: dues.length,
    booksOut: library.length,
    booksOverdue: library.filter((i) => i.due_date < today).length,
    notices,
    events,
  };
}

export default function SchoolAdminDashboard() {
  const { profile, school } = useAuth();
  const role = profile.role;
  const { data, isLoading, error, refetch } = useSchoolQuery(["dashboard", role], (sid) => loadDashboard(sid, role));

  const quick = {
    admin: [
      ["/school-admin/students", "Add student"],
      ["/school-admin/attendance", "Mark attendance"],
      ["/school-admin/fees", "Collect fee"],
      ["/school-admin/notices", "Post notice"],
    ],
    accountant: [
      ["/school-admin/fees", "Collect fee"],
      ["/school-admin/payroll", "Payroll"],
    ],
    front_office: [
      ["/school-admin/admissions", "Enquiries"],
      ["/school-admin/students", "Students"],
      ["/school-admin/attendance", "Attendance"],
    ],
    librarian: [["/school-admin/library", "Issue a book"]],
    transport_manager: [["/school-admin/transport", "Manage routes"]],
  }[role];

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome, ${firstName(profile.full_name)}`}
        description={`${school?.name || ""} · ${ROLE_LABELS[role]} · ${formatDate(todayISO())}`}
        actions={quick?.map(([href, label]) => (
          <LinkButton key={href} href={href}>{label}</LinkButton>
        ))}
      />

      {error ? (
        <ErrorBlock error={error} onRetry={refetch} />
      ) : isLoading ? (
        <LoadingBlock />
      ) : (
        <>
          <StatGrid>
            <StatCard label="Active students" value={data.students} icon={Users} />
            <StatCard label="Active staff" value={data.staff} icon={UserCog} tone="info" />
            {["admin", "front_office"].includes(role) ? (
              <>
                <StatCard
                  label="Today's attendance"
                  value={data.attendanceMarked ? `${data.attendanceRate}%` : "Not marked"}
                  hint={data.attendanceMarked ? `${data.attendanceMarked} of ${data.students} students marked` : "No daily attendance recorded yet today"}
                  icon={CalendarCheck}
                  tone={data.attendanceMarked ? (data.attendanceRate >= 85 ? "good" : "warn") : "warn"}
                />
                <StatCard label="New enquiries" value={data.enquiries} hint={`${data.leave} leave request(s) pending`} icon={UserPlus} tone="info" />
              </>
            ) : null}
            {["admin", "accountant"].includes(role) ? (
              <>
                <StatCard label="Collected this month" value={formatCurrency(data.collected)} icon={Wallet} tone="good" />
                <StatCard label="Outstanding dues" value={formatCurrency(data.outstanding)} hint={`${data.duesCount} instalment(s) due`} icon={AlertTriangle} tone={data.outstanding ? "bad" : "good"} />
              </>
            ) : null}
            {["admin", "librarian"].includes(role) ? (
              <StatCard label="Books issued" value={data.booksOut} hint={`${data.booksOverdue} overdue`} icon={Library} tone={data.booksOverdue ? "warn" : "default"} />
            ) : null}
            {role === "admin" ? <StatCard label="Pending leave" value={data.leave} icon={PlaneTakeoff} tone={data.leave ? "warn" : "default"} /> : null}
          </StatGrid>

          <div className="grid gap-6 lg:grid-cols-2">
            <Panel
              title="Latest notices"
              actions={
                <LinkButton size="sm" variant="ghost" href="/school-admin/notices">View all</LinkButton>
              }
            >
              {data.notices.length ? (
                <ul className="divide-y divide-border">
                  {data.notices.map((n) => (
                    <li key={n.id} className="flex items-center justify-between gap-3 py-2">
                      <span className="truncate text-sm">{n.title}</span>
                      <span className="shrink-0 text-xs text-muted-foreground">{formatDate(n.created_at)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState icon={Megaphone} title="No notices yet" />
              )}
            </Panel>

            <Panel
              title="Upcoming events"
              actions={
                <LinkButton size="sm" variant="ghost" href="/school-admin/calendar">Calendar</LinkButton>
              }
            >
              {data.events.length ? (
                <ul className="divide-y divide-border">
                  {data.events.map((e) => (
                    <li key={e.id} className="flex items-center justify-between gap-3 py-2">
                      <span className="truncate text-sm">{e.title}</span>
                      <span className="flex shrink-0 items-center gap-2">
                        <Badge tone={e.event_type === "holiday" ? "green" : e.event_type === "exam" ? "red" : "blue"}>{e.event_type}</Badge>
                        <span className="text-xs text-muted-foreground">{formatDate(e.start_date)}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState icon={CalendarDays} title="No upcoming events" />
              )}
            </Panel>
          </div>
        </>
      )}
    </div>
  );
}
