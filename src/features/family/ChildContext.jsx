"use client";

import { createContext, useContext, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import useAuth from "@/features/auth/hooks/useAuth";
import { supabase } from "@/lib/supabase/client";
import { run } from "@/features/erp/hooks";
import { classLabel } from "@/lib/erp";

const ChildContext = createContext(null);

const STUDENT_SELECT = "*, class:classes(id, name), section:sections(id, name)";

async function loadChildren(profile) {
  if (profile.role === "student") {
    const rows = await run(supabase.from("students").select(STUDENT_SELECT).eq("profile_id", profile.id));
    return rows;
  }
  const links = await run(
    supabase.from("parents_students").select(`relation, student:students(${STUDENT_SELECT})`).eq("parent_profile_id", profile.id)
  );
  return links.map((l) => ({ ...l.student, relation: l.relation })).filter((s) => s.id);
}

/** Provides the student whose data a parent/student portal is showing. */
export function ChildProvider({ children }) {
  const { profile } = useAuth();
  const [selectedId, setSelectedId] = useState(null);

  const query = useQuery({
    queryKey: ["my-children", profile?.id],
    queryFn: () => loadChildren(profile),
    enabled: !!profile && ["parent", "student"].includes(profile.role),
  });

  const students = query.data || [];
  const student = students.find((s) => s.id === selectedId) || students[0] || null;

  return (
    <ChildContext.Provider value={{ students, student, setStudentId: setSelectedId, loading: query.isLoading, error: query.error }}>
      {children}
    </ChildContext.Provider>
  );
}

export function useChild() {
  const ctx = useContext(ChildContext);
  if (!ctx) throw new Error("useChild must be used inside <ChildProvider>");
  return ctx;
}

export function ChildSwitcher() {
  const { students, student, setStudentId } = useChild();
  if (students.length < 2) {
    return student ? <span className="hidden text-sm text-muted-foreground sm:inline">{student.full_name} · {classLabel(student.class, student.section)}</span> : null;
  }
  return (
    <select
      aria-label="Choose child"
      value={student?.id || ""}
      onChange={(e) => setStudentId(e.target.value)}
      className="h-8 border border-input bg-background px-2 text-sm"
    >
      {students.map((s) => (
        <option key={s.id} value={s.id}>
          {s.full_name} ({classLabel(s.class, s.section)})
        </option>
      ))}
    </select>
  );
}
