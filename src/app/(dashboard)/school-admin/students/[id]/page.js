"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { KeyRound, Link2, Pencil, UserPlus, Unlink } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FormModal } from "@/components/erp/CrudManager";
import CredentialsDialog from "@/components/erp/CredentialsDialog";
import { Badge, ConfirmDialog, DataTable, EmptyState, ErrorBlock, KeyValue, LinkButton, LoadingBlock, PageHeader, Panel, StatusBadge, TabBar } from "@/components/erp/ui";
import useAuth from "@/features/auth/hooks/useAuth";
import { run, useAction, useClasses, useStaff } from "@/features/erp/hooks";
import { studentFields, studentToRow } from "@/features/erp/studentForm";
import { createLogin, resetPassword } from "@/features/erp/userApi";
import { AttendanceView, FeeLedgerView, LibraryView, ResultsView } from "@/features/family/StudentViews";
import { supabase } from "@/lib/supabase/client";
import { classLabel, errorMessage, formatDate } from "@/lib/erp";

export default function StudentDetailPage() {
  const { id } = useParams();
  const { profile } = useAuth();
  const isAdmin = profile.role === "admin";
  const canWrite = ["admin", "front_office", "accountant"].includes(profile.role);
  const [tab, setTab] = useState("profile");
  const [editing, setEditing] = useState(false);
  const [creds, setCreds] = useState(null);
  const [loginFor, setLoginFor] = useState(null); // 'student' | 'parent'
  const [linking, setLinking] = useState(false);
  const [unlinking, setUnlinking] = useState(null);
  const [statusChange, setStatusChange] = useState(false);

  const { data: classes } = useClasses();
  const parentsList = useStaff(["parent"]);

  const student = useQuery({
    queryKey: ["students", "detail", id],
    queryFn: () =>
      run(
        supabase
          .from("students")
          .select("*, class:classes(id, name), section:sections(id, name), login:profiles!students_profile_id_fkey(id, email, is_active), parents:parents_students(id, relation, parent:profiles(id, full_name, email, phone, is_active))")
          .eq("id", id)
          .single()
      ),
  });

  const s = student.data;

  const save = useAction((v) => run(supabase.from("students").update(studentToRow(v)).eq("id", id)), {
    success: "Student updated",
    invalidate: ["students"],
    onSuccess: () => setEditing(false),
  });

  const toggleActive = useAction(() => run(supabase.from("students").update({ is_active: !s?.is_active }).eq("id", id)), {
    success: () => (s?.is_active ? "Student marked as left" : "Student re-activated"),
    invalidate: ["students", "dashboard"],
    onSuccess: () => setStatusChange(false),
  });

  const makeLogin = useAction(
    (v) =>
      createLogin({
        email: v.email,
        full_name: loginFor === "student" ? s?.full_name : v.full_name,
        phone: v.phone,
        role: loginFor,
        student_id: loginFor === "student" ? id : undefined,
        student_ids: loginFor === "parent" ? [id] : undefined,
        relation: v.relation,
        password: v.password || undefined,
      }),
    {
      success: "Login created",
      invalidate: ["students", "staff"],
      onSuccess: (res, v) => {
        setLoginFor(null);
        if (res.password) setCreds({ email: res.email, password: res.password });
        else toast.info(`Login created for ${v.email}`);
      },
    }
  );

  const link = useAction((v) => run(supabase.from("parents_students").insert({ parent_profile_id: v.parent_id, student_id: id, relation: v.relation || "guardian" })), {
    success: "Parent linked",
    invalidate: ["students"],
    onSuccess: () => setLinking(false),
  });

  const unlink = useAction((row) => run(supabase.from("parents_students").delete().eq("id", row.id)), {
    success: "Parent unlinked",
    invalidate: ["students"],
    onSuccess: () => setUnlinking(null),
  });

  const reset = async (userId, email) => {
    try {
      const res = await resetPassword(userId);
      setCreds({ email, password: res.password });
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  if (student.error) return <ErrorBlock error={student.error} onRetry={student.refetch} />;
  if (student.isLoading) return <LoadingBlock />;

  const tabs = [
    { value: "profile", label: "Profile & logins" },
    { value: "attendance", label: "Attendance" },
    ...(["admin", "accountant"].includes(profile.role) ? [{ value: "fees", label: "Fees" }] : []),
    ...(isAdmin ? [{ value: "results", label: "Results" }] : []),
    { value: "library", label: "Library" },
  ];

  const relationOptions = [
    { value: "father", label: "Father" },
    { value: "mother", label: "Mother" },
    { value: "guardian", label: "Guardian" },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={s.full_name}
        description={`${classLabel(s.class, s.section)} · Adm. no. ${s.admission_no}${s.roll_no ? ` · Roll ${s.roll_no}` : ""}`}
        actions={
          <>
            <StatusBadge status={s.is_active ? "active" : "inactive"} />
            <LinkButton href="/school-admin/students">All students</LinkButton>
            {canWrite ? (
              <>
                <Button variant="outline" onClick={() => setEditing(true)}>
                  <Pencil /> Edit
                </Button>
                <Button variant={s.is_active ? "destructive" : "default"} onClick={() => setStatusChange(true)}>
                  {s.is_active ? "Mark as left" : "Re-activate"}
                </Button>
              </>
            ) : null}
          </>
        }
      />

      <TabBar tabs={tabs} value={tab} onChange={setTab} />

      {tab === "profile" ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <Panel title="Student details">
            <KeyValue
              items={[
                ["Date of birth", formatDate(s.date_of_birth)],
                ["Gender", s.gender ? s.gender[0].toUpperCase() + s.gender.slice(1) : "—"],
                ["Blood group", s.blood_group],
                ["Admission date", formatDate(s.admission_date)],
                ["Guardian", s.guardian_name],
                ["Guardian phone", s.guardian_phone],
                ["Address", s.address],
              ]}
            />
          </Panel>

          <div className="space-y-6">
            <Panel
              title="Student login"
              description="Usually for Class 6 and above."
              actions={
                isAdmin && !s.login ? (
                  <Button size="sm" onClick={() => setLoginFor("student")}>
                    <KeyRound /> Create login
                  </Button>
                ) : null
              }
            >
              {s.login ? (
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span>{s.login.email}</span>
                  {isAdmin ? (
                    <Button size="sm" variant="outline" onClick={() => reset(s.login.id, s.login.email)}>
                      Reset password
                    </Button>
                  ) : null}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">No login. Parents can still see everything from the parent portal.</p>
              )}
            </Panel>

            <Panel
              title="Parents / guardians"
              actions={
                isAdmin ? (
                  <>
                    <Button size="sm" variant="outline" onClick={() => setLinking(true)}>
                      <Link2 /> Link existing
                    </Button>
                    <Button size="sm" onClick={() => setLoginFor("parent")}>
                      <UserPlus /> New parent login
                    </Button>
                  </>
                ) : null
              }
              bodyClassName="p-0"
            >
              <DataTable
                rows={s.parents}
                columns={[
                  { key: "name", label: "Name", render: (p) => p.parent?.full_name },
                  { key: "relation", label: "Relation", render: (p) => <Badge>{p.relation || "guardian"}</Badge> },
                  { key: "contact", label: "Contact", render: (p) => [p.parent?.email, p.parent?.phone].filter(Boolean).join(" · ") },
                  ...(isAdmin
                    ? [
                        {
                          key: "_a",
                          label: "",
                          className: "w-px",
                          render: (p) => (
                            <div className="flex gap-1">
                              <Button size="sm" variant="ghost" onClick={() => reset(p.parent.id, p.parent.email)}>
                                Reset password
                              </Button>
                              <Button size="icon-sm" variant="ghost" aria-label="Unlink" onClick={() => setUnlinking(p)}>
                                <Unlink className="text-destructive" />
                              </Button>
                            </div>
                          ),
                        },
                      ]
                    : []),
                ]}
                empty={<EmptyState title="No parent linked" message="Create a parent login so they can see attendance, fees, results and notices." />}
              />
            </Panel>
          </div>
        </div>
      ) : null}

      {tab === "attendance" ? <AttendanceView studentId={id} /> : null}
      {tab === "fees" ? <FeeLedgerView student={s} /> : null}
      {tab === "results" ? <ResultsView studentId={id} /> : null}
      {tab === "library" ? <LibraryView studentId={id} /> : null}

      <FormModal
        open={editing}
        onClose={() => setEditing(false)}
        title="Edit student"
        fields={studentFields(classes)}
        initial={editing ? s : null}
        onSubmit={(v) => save.mutate(v)}
        busy={save.isPending}
        size="lg"
      />

      <FormModal
        open={!!loginFor}
        onClose={() => setLoginFor(null)}
        title={loginFor === "student" ? `Create login for ${s.full_name}` : "Create parent login"}
        description="Leave the password empty to generate a secure one."
        fields={
          loginFor === "student"
            ? [
                { name: "email", label: "Email", type: "email", required: true, full: true },
                { name: "password", label: "Password (optional)", type: "text", full: true },
              ]
            : [
                { name: "full_name", label: "Parent name", required: true },
                { name: "relation", label: "Relation", type: "select", options: relationOptions, placeholder: undefined },
                { name: "email", label: "Email", type: "email", required: true },
                { name: "phone", label: "Phone", type: "tel" },
                { name: "password", label: "Password (optional)", type: "text", full: true },
              ]
        }
        initial={loginFor ? (loginFor === "parent" ? { full_name: s.guardian_name || "", phone: s.guardian_phone || "", relation: "father" } : {}) : null}
        onSubmit={(v) => makeLogin.mutate(v)}
        busy={makeLogin.isPending}
        submitLabel="Create login"
      />

      <FormModal
        open={linking}
        onClose={() => setLinking(false)}
        title="Link an existing parent"
        description="Use this for siblings: one parent login can see all their children."
        fields={[
          {
            name: "parent_id",
            label: "Parent",
            type: "select",
            required: true,
            full: true,
            options: (parentsList.data || []).filter((p) => !s.parents.some((x) => x.parent?.id === p.id)).map((p) => ({ value: p.id, label: `${p.full_name}${p.email ? ` (${p.email})` : ""}` })),
          },
          { name: "relation", label: "Relation", type: "select", options: relationOptions, placeholder: undefined },
        ]}
        initial={linking ? { relation: "guardian" } : null}
        onSubmit={(v) => link.mutate(v)}
        busy={link.isPending}
        submitLabel="Link parent"
      />

      <ConfirmDialog
        open={!!unlinking}
        onClose={() => setUnlinking(null)}
        onConfirm={() => unlink.mutate(unlinking)}
        busy={unlink.isPending}
        title="Unlink parent?"
        message="The parent will no longer see this student's information. Their login is not deleted."
        confirmLabel="Unlink"
      />

      <ConfirmDialog
        open={statusChange}
        onClose={() => setStatusChange(false)}
        onConfirm={() => toggleActive.mutate()}
        busy={toggleActive.isPending}
        title={s.is_active ? "Mark student as left?" : "Re-activate student?"}
        message={s.is_active ? "They will be hidden from class lists, attendance and new fee generation. Records are kept." : "They will appear in class lists again."}
        confirmLabel={s.is_active ? "Mark as left" : "Re-activate"}
      />

      <CredentialsDialog creds={creds} onClose={() => setCreds(null)} />
    </div>
  );
}
