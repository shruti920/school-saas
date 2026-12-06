"use client";

import { useQuery } from "@tanstack/react-query";
import { ErrorBlock, LoadingBlock, PageHeader } from "@/components/erp/ui";
import useAuth from "@/features/auth/hooks/useAuth";
import MarksEntry from "@/features/erp/MarksEntry";
import { run } from "@/features/erp/hooks";
import useTeacherScope from "@/features/teacher/useTeacherScope";
import { supabase } from "@/lib/supabase/client";

export default function TeacherMarks() {
  const { schoolId } = useAuth();
  const scope = useTeacherScope();
  const q = useQuery({
    queryKey: ["teacher-papers", schoolId],
    enabled: !!schoolId,
    queryFn: () =>
      run(
        supabase
          .from("exam_schedule")
          .select("*, exam:exams!inner(id, name, marks_entry_open, school_id), class:classes(id, name, sections(id, name)), subject:subjects(id, name)")
          .eq("exam.school_id", schoolId)
          .eq("exam.marks_entry_open", true)
          .order("exam_date")
      ),
  });
  const papers = (q.data || []).filter((p) => scope.classSubject.has(`${p.class_id}:${p.subject_id}`));

  return (
    <div className="space-y-6">
      <PageHeader title="Enter marks" description="Exams open for marks entry, for the subjects and classes you teach." />
      {q.error || scope.error ? <ErrorBlock error={q.error || scope.error} /> : q.isLoading || scope.loading ? <LoadingBlock /> : <MarksEntry schedules={papers} allowedSections={scope.sectionIds} />}
    </div>
  );
}
