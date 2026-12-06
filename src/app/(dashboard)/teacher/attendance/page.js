"use client";

import { LoadingBlock, PageHeader } from "@/components/erp/ui";
import AttendanceMarker from "@/features/erp/AttendanceMarker";
import useTeacherScope from "@/features/teacher/useTeacherScope";

export default function TeacherAttendance() {
  const scope = useTeacherScope();
  return (
    <div className="space-y-6">
      <PageHeader title="Take attendance" description="Daily attendance for your classes. Parents see it immediately." />
      {scope.loading ? <LoadingBlock /> : <AttendanceMarker allowedSections={scope.sectionIds} />}
    </div>
  );
}
