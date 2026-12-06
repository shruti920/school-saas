"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase/client";
import useAuth from "@/features/auth/hooks/useAuth";
import { academicYearFor, errorMessage } from "@/lib/erp";

/** Throws on Supabase errors so react-query can surface them. */
export async function run(promise) {
  const { data, error, count } = await promise;
  if (error) throw error;
  return count != null && data == null ? count : data;
}

/** useQuery scoped to the user's school; disabled until the profile loads. */
export function useSchoolQuery(key, fn, options = {}) {
  const { schoolId, profile } = useAuth();
  const { requireSchool = true, enabled = true, ...rest } = options;
  return useQuery({
    queryKey: [...(Array.isArray(key) ? key : [key]), schoolId],
    queryFn: () => fn(schoolId),
    enabled: (requireSchool ? !!schoolId : !!profile) && enabled,
    ...rest,
  });
}

/** Mutation helper with toast + cache invalidation by key prefix. */
export function useAction(fn, { success, invalidate = [], onSuccess } = {}) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: async (data, vars) => {
      if (success) toast.success(typeof success === "function" ? success(data, vars) : success);
      await Promise.all(invalidate.map((k) => qc.invalidateQueries({ queryKey: Array.isArray(k) ? k : [k] })));
      onSuccess?.(data, vars);
    },
    onError: (err) => toast.error(errorMessage(err)),
  });
}

/* ------------------------------------------------------------------ */
/* Shared lookups                                                      */
/* ------------------------------------------------------------------ */

export function useClasses() {
  return useSchoolQuery("classes", (schoolId) =>
    run(
      supabase
        .from("classes")
        .select("id, name, sort_order, sections(id, name)")
        .eq("school_id", schoolId)
        .order("sort_order")
    ).then((rows) => rows.map((c) => ({ ...c, sections: [...(c.sections || [])].sort((a, b) => a.name.localeCompare(b.name)) })))
  );
}

export function useSubjects() {
  return useSchoolQuery("subjects", (schoolId) =>
    run(supabase.from("subjects").select("id, name, code").eq("school_id", schoolId).order("name"))
  );
}

export function useStaff(roles) {
  return useSchoolQuery(["staff", roles?.join(",") || "all"], (schoolId) => {
    let q = supabase
      .from("profiles")
      .select("id, full_name, role, email, phone, designation, is_active")
      .eq("school_id", schoolId)
      .order("full_name");
    q = roles?.length ? q.in("role", roles) : q.not("role", "in", "(student,parent)");
    return run(q);
  });
}

export function useAcademicYears() {
  return useSchoolQuery("academic_years", (schoolId) =>
    run(supabase.from("academic_years").select("*").eq("school_id", schoolId).order("start_date", { ascending: false }))
  );
}

/** Name of the current academic year ("2025-2026"), falling back to the calendar. */
export function useCurrentYear() {
  const { data } = useAcademicYears();
  return data?.find((y) => y.is_current)?.name || academicYearFor();
}

export function useStudents({ classId, sectionId, activeOnly = true } = {}) {
  return useSchoolQuery(["students", classId || "", sectionId || "", activeOnly], (schoolId) => {
    let q = supabase
      .from("students")
      .select("*, class:classes(id, name, sort_order), section:sections(id, name)")
      .eq("school_id", schoolId)
      .order("full_name");
    if (classId) q = q.eq("class_id", classId);
    if (sectionId) q = q.eq("section_id", sectionId);
    if (activeOnly) q = q.eq("is_active", true);
    return run(q);
  });
}

export function classOptions(classes) {
  return (classes || []).map((c) => ({ value: c.id, label: /^\d+$/.test(c.name) ? `Class ${c.name}` : c.name }));
}

export function sectionOptions(classes, classId) {
  const cls = (classes || []).find((c) => c.id === classId);
  return (cls?.sections || []).map((s) => ({ value: s.id, label: `Section ${s.name}` }));
}
