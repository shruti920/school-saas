"use client";

import { LoadingBlock, PageHeader } from "@/components/erp/ui";
import { HomeworkManager } from "@/features/erp/Communication";
import useTeacherScope from "@/features/teacher/useTeacherScope";

export default function TeacherHomework() {
  const scope = useTeacherScope();
  return (
    <div className="space-y-6">
      <PageHeader title="Homework" description="Students and parents see homework in their portal as soon as you post it." />
      {scope.loading ? <LoadingBlock /> : <HomeworkManager allowedClasses={scope.classes} teacherOnly />}
    </div>
  );
}
