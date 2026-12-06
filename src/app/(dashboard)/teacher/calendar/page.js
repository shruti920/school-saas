"use client";

import { PageHeader } from "@/components/erp/ui";
import { EventsList } from "@/features/erp/Communication";

export default function Page() {
  return (
    <div className="space-y-6">
      <PageHeader title="School calendar" description="Holidays, exams and events." />
      <EventsList />
    </div>
  );
}
