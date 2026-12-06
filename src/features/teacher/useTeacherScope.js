"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import useAuth from "@/features/auth/hooks/useAuth";
import { run, useClasses } from "@/features/erp/hooks";
import { TIMETABLE_SELECT } from "@/features/family/StudentViews";
import { supabase } from "@/lib/supabase/client";

/** The sections / subjects a teacher teaches, from the timetable and subject assignments. */
export default function useTeacherScope() {
  const { profile } = useAuth();
  const { data: allClasses, isLoading: classesLoading } = useClasses();

  const q = useQuery({
    queryKey: ["teacher-scope", profile.id],
    queryFn: async () => {
      const [slots, assignments] = await Promise.all([
        run(supabase.from("timetable_slots").select(TIMETABLE_SELECT).eq("teacher_profile_id", profile.id)),
        run(supabase.from("teacher_subject_assignments").select("class_id, section_id, subject_id").eq("teacher_profile_id", profile.id)),
      ]);
      return { slots, assignments };
    },
  });

  return useMemo(() => {
    const slots = q.data?.slots || [];
    const assignments = q.data?.assignments || [];
    const pairs = [
      ...slots.map((s) => ({ class_id: s.class?.id, section_id: s.section?.id, subject_id: s.subject?.id })),
      ...assignments,
    ];
    const sectionIds = new Set(pairs.map((p) => p.section_id).filter(Boolean));
    const classSubject = new Set(pairs.map((p) => `${p.class_id}:${p.subject_id}`));
    const classes = (allClasses || [])
      .map((c) => ({ ...c, sections: c.sections.filter((s) => sectionIds.has(s.id)) }))
      .filter((c) => c.sections.length);
    return { slots, sectionIds, classSubject, classes, loading: q.isLoading || classesLoading, error: q.error };
  }, [q.data, q.isLoading, q.error, allClasses, classesLoading]);
}
