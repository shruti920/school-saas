"use client";

import { PageHeader } from "@/components/erp/ui";
import useAuth from "@/features/auth/hooks/useAuth";
import { EventsList } from "@/features/erp/Communication";

export default function CalendarPage() {
  const { profile } = useAuth();
  return (
    <div className="space-y-6">
      <PageHeader title="School calendar" description="Holidays, exams, events and meetings — visible to teachers, students and parents." />
      <EventsList editable={["admin", "accountant", "front_office", "librarian", "transport_manager"].includes(profile.role)} />
    </div>
  );
}
