"use client";

import { useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import CrudManager, { FormModal } from "@/components/erp/CrudManager";
import { EmptyState, ErrorBlock, LoadingBlock, PageHeader, Panel, Select, TabBar } from "@/components/erp/ui";
import useAuth from "@/features/auth/hooks/useAuth";
import { classOptions, run, sectionOptions, useAction, useClasses, useCurrentYear, useSchoolQuery, useStaff, useSubjects } from "@/features/erp/hooks";
import { TIMETABLE_SELECT } from "@/features/family/StudentViews";
import { supabase } from "@/lib/supabase/client";
import { DAYS, classLabel, formatCurrency, formatDate, formatTime, todayISO } from "@/lib/erp";
import { cn } from "@/lib/utils";

const DEFAULT_PERIODS = [
  ["08:00", "08:40"],
  ["08:40", "09:20"],
  ["09:20", "10:00"],
  ["10:20", "11:00"],
  ["11:00", "11:40"],
  ["11:40", "12:20"],
  ["13:00", "13:40"],
  ["13:40", "14:20"],
];

function Builder() {
  const { schoolId } = useAuth();
  const year = useCurrentYear();
  const { data: classes } = useClasses();
  const { data: subjects } = useSubjects();
  const { data: teachers } = useStaff(["teacher"]);
  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [cell, setCell] = useState(null);

  const all = useSchoolQuery("timetable", (sid) => run(supabase.from("timetable_slots").select(TIMETABLE_SELECT).eq("school_id", sid)));
  const slots = useMemo(() => (all.data || []).filter((s) => s.section?.id === sectionId), [all.data, sectionId]);
  const periodCount = Math.max(8, ...slots.map((s) => s.period_number));

  const timesFor = (p) => {
    const other = (all.data || []).find((s) => s.period_number === p);
    if (other) return [other.start_time.slice(0, 5), other.end_time.slice(0, 5)];
    return DEFAULT_PERIODS[p - 1] || ["", ""];
  };

  const save = useAction(
    (v) => {
      const row = {
        school_id: schoolId,
        class_id: classId,
        section_id: sectionId,
        subject_id: v.subject_id,
        teacher_profile_id: v.teacher_profile_id,
        day_of_week: cell?.day,
        period_number: cell?.period,
        start_time: v.start_time,
        end_time: v.end_time,
        room: v.room || null,
        academic_year: year,
      };
      if (v.end_time <= v.start_time) throw new Error("End time must be after start time");
      return cell?.slot ? run(supabase.from("timetable_slots").update(row).eq("id", cell?.slot.id)) : run(supabase.from("timetable_slots").insert(row));
    },
    { success: "Timetable saved", invalidate: ["timetable"], onSuccess: () => setCell(null) }
  );

  const remove = useAction(() => run(supabase.from("timetable_slots").delete().eq("id", cell?.slot.id)), {
    success: "Period cleared",
    invalidate: ["timetable"],
    onSuccess: () => setCell(null),
  });

  const submit = (v) => {
    const clash = (all.data || []).find(
      (s) => s.teacher?.id === v.teacher_profile_id && s.day_of_week === cell?.day && s.period_number === cell?.period && s.id !== cell?.slot?.id
    );
    if (clash) return toast.error(`${clash.teacher.full_name} already teaches ${classLabel(clash.class, clash.section)} in this period.`);
    save.mutate(v);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <Select
          className="w-44"
          value={classId}
          onChange={(e) => {
            setClassId(e.target.value);
            setSectionId("");
          }}
          options={classOptions(classes)}
          placeholder="Choose class"
        />
        <Select className="w-40" value={sectionId} onChange={(e) => setSectionId(e.target.value)} options={sectionOptions(classes, classId)} placeholder="Choose section" disabled={!classId} />
        <span className="self-center text-xs text-muted-foreground">Academic year {year}</span>
      </div>

      {all.error ? (
        <ErrorBlock error={all.error} onRetry={all.refetch} />
      ) : all.isLoading ? (
        <LoadingBlock />
      ) : !sectionId ? (
        <EmptyState title="Pick a class and section" message="Then click any cell to set the subject and teacher for that period." />
      ) : (
        <div className="overflow-x-auto border border-border">
          <table className="w-full min-w-[800px] text-xs">
            <thead className="bg-muted/40">
              <tr>
                <th className="w-24 px-2 py-2 text-left font-medium text-muted-foreground">Period</th>
                {DAYS.map((d) => (
                  <th key={d.value} className="px-2 py-2 text-left font-medium text-muted-foreground">
                    {d.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: periodCount }, (_, i) => i + 1).map((p) => {
                const [st, et] = timesFor(p);
                return (
                  <tr key={p} className="border-t border-border">
                    <td className="px-2 py-2">
                      <div className="font-medium">P{p}</div>
                      <div className="text-muted-foreground">{st ? `${formatTime(st)}` : ""}</div>
                    </td>
                    {DAYS.map((d) => {
                      const slot = slots.find((s) => s.day_of_week === d.value && s.period_number === p);
                      return (
                        <td key={d.value} className="p-1">
                          <button
                            type="button"
                            onClick={() => setCell({ day: d.value, period: p, slot, defaults: { start_time: st, end_time: et } })}
                            className={cn(
                              "flex h-16 w-full flex-col items-start justify-center border px-2 text-left transition-colors",
                              slot ? "border-primary/30 bg-primary/5 hover:bg-primary/10" : "border-dashed border-border text-muted-foreground hover:bg-muted/40"
                            )}
                          >
                            {slot ? (
                              <>
                                <span className="font-medium text-foreground">{slot.subject?.name}</span>
                                <span className="truncate text-muted-foreground">{slot.teacher?.full_name}</span>
                              </>
                            ) : (
                              <Plus className="size-3.5" />
                            )}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <FormModal
        open={!!cell}
        onClose={() => setCell(null)}
        title={cell ? `${DAYS.find((d) => d.value === cell?.day)?.label}, period ${cell?.period}` : ""}
        fields={[
          { name: "subject_id", label: "Subject", type: "select", required: true, options: (subjects || []).map((s) => ({ value: s.id, label: s.name })) },
          { name: "teacher_profile_id", label: "Teacher", type: "select", required: true, options: (teachers || []).filter((t) => t.is_active).map((t) => ({ value: t.id, label: t.full_name })) },
          { name: "start_time", label: "Starts", type: "time", required: true },
          { name: "end_time", label: "Ends", type: "time", required: true },
          { name: "room", label: "Room", full: true },
        ]}
        initial={
          cell
            ? cell?.slot
              ? { subject_id: cell?.slot.subject?.id, teacher_profile_id: cell?.slot.teacher?.id, start_time: cell?.slot.start_time.slice(0, 5), end_time: cell?.slot.end_time.slice(0, 5), room: cell?.slot.room }
              : cell?.defaults
            : null
        }
        onSubmit={submit}
        busy={save.isPending}
      >
        {cell?.slot ? (
          <div className="flex justify-end">
            <Button type="button" size="sm" variant="destructive" onClick={() => remove.mutate()} disabled={remove.isPending}>
              Clear this period
            </Button>
          </div>
        ) : null}
      </FormModal>
    </div>
  );
}

function Substitutions() {
  const { data: teachers } = useStaff(["teacher"]);
  const all = useSchoolQuery("timetable", (sid) => run(supabase.from("timetable_slots").select(TIMETABLE_SELECT).eq("school_id", sid)));
  const slotOptions = (v) => {
    if (!v.date) return [];
    const dow = ((new Date(`${v.date}T00:00:00`).getDay() + 6) % 7) + 1;
    return (all.data || [])
      .filter((s) => s.day_of_week === dow)
      .sort((a, b) => a.period_number - b.period_number)
      .map((s) => ({ value: s.id, label: `P${s.period_number} · ${classLabel(s.class, s.section)} · ${s.subject?.name} (${s.teacher?.full_name})` }));
  };
  return (
    <Panel description="Record who covered an absent teacher's class. Extra pay is added to the substitute's payroll automatically." bodyClassName="p-0 sm:p-4">
      <CrudManager
        table="substitutions"
        select="*, slot:timetable_slots(period_number, class:classes(name), section:sections(name), subject:subjects(name)), original:profiles!substitutions_original_teacher_id_fkey(full_name), substitute:profiles!substitutions_substitute_teacher_id_fkey(full_name)"
        order={{ column: "date", ascending: false }}
        entityName="substitution"
        addLabel="Record substitution"
        canEdit={false}
        columns={[
          { key: "date", label: "Date", render: (r) => formatDate(r.date) },
          { key: "slot", label: "Class", render: (r) => `P${r.slot?.period_number} · ${classLabel(r.slot?.class, r.slot?.section)} · ${r.slot?.subject?.name}` },
          { key: "original", label: "Absent teacher", render: (r) => r.original?.full_name },
          { key: "substitute", label: "Covered by", render: (r) => r.substitute?.full_name },
          { key: "extra_pay_amount", label: "Extra pay", render: (r) => formatCurrency(r.extra_pay_amount) },
          { key: "payroll", label: "Payroll", render: (r) => (r.payroll_run_id ? "Included" : "Pending") },
        ]}
        fields={[
          { name: "date", label: "Date", type: "date", required: true, onChangeReset: ["timetable_slot_id"] },
          { name: "timetable_slot_id", label: "Period", type: "select", required: true, full: true, options: slotOptions },
          { name: "substitute_teacher_id", label: "Covered by", type: "select", required: true, options: (teachers || []).map((t) => ({ value: t.id, label: t.full_name })) },
          { name: "extra_pay_amount", label: "Extra pay (₹)", type: "number", min: 0, step: "1" },
        ]}
        defaults={{ date: todayISO(), extra_pay_amount: 0 }}
        toRow={(v) => {
          const slot = (all.data || []).find((s) => s.id === v.timetable_slot_id);
          if (slot?.teacher?.id === v.substitute_teacher_id) throw new Error("The substitute must be a different teacher");
          return { date: v.date, timetable_slot_id: v.timetable_slot_id, original_teacher_id: slot?.teacher?.id, substitute_teacher_id: v.substitute_teacher_id, extra_pay_amount: Number(v.extra_pay_amount) || 0 };
        }}
      />
    </Panel>
  );
}

export default function TimetablePage() {
  const [tab, setTab] = useState("builder");
  return (
    <div className="space-y-6">
      <PageHeader title="Timetable" description="Weekly class timetable. Teacher clashes are blocked automatically." />
      <TabBar
        tabs={[
          { value: "builder", label: "Class timetable" },
          { value: "subs", label: "Substitutions" },
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === "builder" ? <Builder /> : <Substitutions />}
    </div>
  );
}
