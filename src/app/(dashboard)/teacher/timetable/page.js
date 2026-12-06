"use client";

import { ErrorBlock, LoadingBlock, PageHeader } from "@/components/erp/ui";
import { TimetableGrid } from "@/features/family/StudentViews";
import useTeacherScope from "@/features/teacher/useTeacherScope";

export default function TeacherTimetable() {
  const scope = useTeacherScope();
  return (
    <div className="space-y-6">
      <PageHeader title="My timetable" description="Your weekly teaching schedule." />
      {scope.error ? <ErrorBlock error={scope.error} /> : scope.loading ? <LoadingBlock /> : <TimetableGrid slots={scope.slots} show="class" />}
    </div>
  );
}
