"use client";

import { useState } from "react";
import { LoadingBlock, PageHeader, TabBar } from "@/components/erp/ui";
import { LeaveReview, MyLeave } from "@/features/erp/Communication";
import useTeacherScope from "@/features/teacher/useTeacherScope";

export default function TeacherLeave() {
  const scope = useTeacherScope();
  const [tab, setTab] = useState("students");
  return (
    <div className="space-y-6">
      <PageHeader title="Leave" description="Approve leave applied by parents for your students, or apply for your own leave." />
      <TabBar
        tabs={[
          { value: "students", label: "Student leave" },
          { value: "mine", label: "My leave" },
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === "students" ? scope.loading ? <LoadingBlock /> : <LeaveReview studentOnly sectionIds={scope.sectionIds} /> : <MyLeave />}
    </div>
  );
}
