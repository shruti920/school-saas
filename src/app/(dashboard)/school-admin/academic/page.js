"use client";

import { useState } from "react";
import { Plus, Trash2, Wand2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import CrudManager, { FormModal } from "@/components/erp/CrudManager";
import { Badge, ConfirmDialog, EmptyState, ErrorBlock, LoadingBlock, PageHeader, Panel, TabBar } from "@/components/erp/ui";
import useAuth from "@/features/auth/hooks/useAuth";
import { classOptions, run, sectionOptions, useAction, useClasses, useCurrentYear, useSchoolQuery, useStaff, useSubjects } from "@/features/erp/hooks";
import { supabase } from "@/lib/supabase/client";
import { academicYearFor, classLabel, formatDate } from "@/lib/erp";

function ClassesTab() {
  const { schoolId } = useAuth();
  const classes = useClasses();
  const counts = useSchoolQuery("student-counts", (sid) =>
    run(supabase.from("students").select("section_id").eq("school_id", sid).eq("is_active", true)).then((rows) =>
      rows.reduce((m, r) => ((m[r.section_id] = (m[r.section_id] || 0) + 1), m), {})
    )
  );
  const [addingClass, setAddingClass] = useState(false);
  const [addingSection, setAddingSection] = useState(null);
  const [deleting, setDeleting] = useState(null);

  const inv = ["classes", "student-counts"];
  const seed = useAction(() => run(supabase.rpc("create_default_classes", { target_school_id: schoolId })), { success: "Standard classes Nursery–12 created", invalidate: inv });
  const addClass = useAction((v) => run(supabase.from("classes").insert({ school_id: schoolId, name: v.name.trim(), sort_order: Number(v.sort_order) || 99 })), {
    success: "Class added",
    invalidate: inv,
    onSuccess: () => setAddingClass(false),
  });
  const addSection = useAction(
    (v) => {
      const names = v.name
        .split(",")
        .map((n) => n.trim().toUpperCase())
        .filter(Boolean);
      return run(supabase.from("sections").insert(names.map((name) => ({ school_id: schoolId, class_id: addingSection?.id, name }))));
    },
    { success: "Section(s) added", invalidate: inv, onSuccess: () => setAddingSection(null) }
  );
  const remove = useAction((d) => run(supabase.from(d.type === "class" ? "classes" : "sections").delete().eq("id", d.id)), {
    success: "Deleted",
    invalidate: inv,
    onSuccess: () => setDeleting(null),
  });

  if (classes.error) return <ErrorBlock error={classes.error} onRetry={classes.refetch} />;
  if (classes.isLoading) return <LoadingBlock />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="outline" onClick={() => seed.mutate()} disabled={seed.isPending}>
          <Wand2 /> Create Nursery–12
        </Button>
        <Button onClick={() => setAddingClass(true)}>
          <Plus /> Add class
        </Button>
      </div>

      {!classes.data.length ? (
        <EmptyState title="No classes yet" message="Click “Create Nursery–12” to add the standard classes in one go, then add sections (A, B, C…) to each." />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {classes.data.map((c) => {
            const total = c.sections.reduce((s, sec) => s + (counts.data?.[sec.id] || 0), 0);
            return (
              <div key={c.id} className="space-y-3 border border-border bg-card p-4">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="font-semibold">{classLabel(c)}</p>
                    <p className="text-xs text-muted-foreground">{total} students</p>
                  </div>
                  <Button size="icon-sm" variant="ghost" aria-label="Delete class" onClick={() => setDeleting({ type: "class", ...c })}>
                    <Trash2 className="text-destructive" />
                  </Button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {c.sections.map((s) => (
                    <span key={s.id} className="inline-flex items-center gap-1 border border-border px-2 py-0.5 text-xs">
                      {s.name}
                      <span className="text-muted-foreground">({counts.data?.[s.id] || 0})</span>
                      <button type="button" aria-label={`Delete section ${s.name}`} onClick={() => setDeleting({ type: "section", ...s, className: c.name })} className="text-muted-foreground hover:text-destructive">
                        <X className="size-3" />
                      </button>
                    </span>
                  ))}
                  <button type="button" onClick={() => setAddingSection(c)} className="inline-flex items-center gap-1 border border-dashed border-border px-2 py-0.5 text-xs text-muted-foreground hover:text-foreground">
                    <Plus className="size-3" /> Section
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <FormModal
        open={addingClass}
        onClose={() => setAddingClass(false)}
        title="Add class"
        fields={[
          { name: "name", label: "Class name", required: true, placeholder: "e.g. 6 or Pre-Nursery" },
          { name: "sort_order", label: "Display order", type: "number", hint: "Lower numbers appear first" },
        ]}
        initial={addingClass ? { sort_order: (classes.data?.length || 0) + 1 } : null}
        onSubmit={(v) => addClass.mutate(v)}
        busy={addClass.isPending}
      />
      <FormModal
        open={!!addingSection}
        onClose={() => setAddingSection(null)}
        title={`Add sections to ${classLabel(addingSection)}`}
        fields={[{ name: "name", label: "Section name(s)", required: true, full: true, placeholder: "A, B, C", hint: "Separate several with commas" }]}
        initial={addingSection ? {} : null}
        onSubmit={(v) => addSection.mutate(v)}
        busy={addSection.isPending}
      />
      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={() => remove.mutate(deleting)}
        busy={remove.isPending}
        title={deleting?.type === "class" ? `Delete ${classLabel(deleting)}?` : `Delete section ${deleting?.name}?`}
        message="Only possible when no students, timetable or fees use it."
      />
    </div>
  );
}

function SubjectTeachersTab() {
  const { data: classes } = useClasses();
  const { data: subjects } = useSubjects();
  const { data: teachers } = useStaff(["teacher"]);
  const year = useCurrentYear();
  return (
    <CrudManager
      table="teacher_subject_assignments"
      select="*, teacher:profiles!teacher_subject_assignments_teacher_profile_id_fkey(full_name), subject:subjects(name), class:classes(name), section:sections(name)"
      entityName="assignment"
      addLabel="Assign teacher"
      canEdit={false}
      searchKeys={[(r) => r.teacher?.full_name, (r) => r.subject?.name, (r) => r.class?.name]}
      columns={[
        { key: "teacher", label: "Teacher", render: (r) => r.teacher?.full_name },
        { key: "subject", label: "Subject", render: (r) => r.subject?.name },
        { key: "class", label: "Class", render: (r) => classLabel(r.class, r.section) },
        { key: "academic_year", label: "Year" },
      ]}
      fields={[
        { name: "teacher_profile_id", label: "Teacher", type: "select", required: true, options: (teachers || []).map((t) => ({ value: t.id, label: t.full_name })) },
        { name: "subject_id", label: "Subject", type: "select", required: true, options: (subjects || []).map((s) => ({ value: s.id, label: s.name })) },
        { name: "class_id", label: "Class", type: "select", required: true, options: classOptions(classes), onChangeReset: ["section_id"] },
        { name: "section_id", label: "Section", type: "select", required: true, options: (v) => sectionOptions(classes, v.class_id) },
        { name: "academic_year", label: "Academic year", required: true },
      ]}
      defaults={{ academic_year: year }}
      toRow={(v) => ({ teacher_profile_id: v.teacher_profile_id, subject_id: v.subject_id, class_id: v.class_id, section_id: v.section_id, academic_year: v.academic_year })}
    />
  );
}

function YearsTab() {
  const setCurrent = useAction((id) => run(supabase.rpc("set_current_academic_year", { target_year: id })), { success: "Current academic year changed", invalidate: ["academic_years"] });
  const next = academicYearFor();
  const startYear = Number(next.slice(0, 4));
  return (
    <CrudManager
      table="academic_years"
      order={{ column: "start_date", ascending: false }}
      entityName="academic year"
      addLabel="Add academic year"
      columns={[
        { key: "name", label: "Year", render: (r) => <span className="font-medium">{r.name}</span> },
        { key: "start_date", label: "Starts", render: (r) => formatDate(r.start_date) },
        { key: "end_date", label: "Ends", render: (r) => formatDate(r.end_date) },
        { key: "is_current", label: "", render: (r) => (r.is_current ? <Badge tone="green">Current</Badge> : null) },
      ]}
      rowActions={(r) =>
        r.is_current ? null : (
          <Button size="sm" variant="outline" onClick={() => setCurrent.mutate(r.id)}>
            Make current
          </Button>
        )
      }
      fields={[
        { name: "name", label: "Name", required: true, placeholder: "2026-2027", full: true },
        { name: "start_date", label: "Start date", type: "date", required: true },
        { name: "end_date", label: "End date", type: "date", required: true },
      ]}
      defaults={{ name: next, start_date: `${startYear}-04-01`, end_date: `${startYear + 1}-03-31` }}
      toRow={(v) => ({ name: v.name.trim(), start_date: v.start_date, end_date: v.end_date })}
    />
  );
}

export default function AcademicPage() {
  const [tab, setTab] = useState("classes");
  return (
    <div className="space-y-6">
      <PageHeader title="Classes & subjects" description="Set up classes, sections, subjects, subject teachers and academic years." />
      <TabBar
        tabs={[
          { value: "classes", label: "Classes & sections" },
          { value: "subjects", label: "Subjects" },
          { value: "teachers", label: "Subject teachers" },
          { value: "years", label: "Academic years" },
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === "classes" ? <ClassesTab /> : null}
      {tab === "subjects" ? (
        <Panel bodyClassName="p-0 sm:p-4">
          <CrudManager
            table="subjects"
            order={{ column: "name", ascending: true }}
            entityName="subject"
            addLabel="Add subject"
            searchKeys={["name", "code"]}
            columns={[
              { key: "name", label: "Subject", render: (r) => <span className="font-medium">{r.name}</span> },
              { key: "code", label: "Code" },
            ]}
            fields={[
              { name: "name", label: "Subject name", required: true },
              { name: "code", label: "Code", required: true, placeholder: "e.g. MATH" },
            ]}
            toRow={(v) => ({ name: v.name.trim(), code: v.code.trim().toUpperCase() })}
          />
        </Panel>
      ) : null}
      {tab === "teachers" ? <SubjectTeachersTab /> : null}
      {tab === "years" ? <YearsTab /> : null}
    </div>
  );
}
