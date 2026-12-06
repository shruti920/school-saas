"use client";

import { PageHeader } from "@/components/erp/ui";
import { HomeworkManager } from "@/features/erp/Communication";

export default function HomeworkPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Homework" description="All homework given across the school." />
      <HomeworkManager />
    </div>
  );
}
