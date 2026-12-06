"use client";

import { PageHeader } from "@/components/erp/ui";
import { LeaveReview } from "@/features/erp/Communication";

export default function LeavePage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Leave requests" description="Student leave applied by parents, and staff leave. Approved student leave is pre-filled when attendance is taken." />
      <LeaveReview />
    </div>
  );
}
