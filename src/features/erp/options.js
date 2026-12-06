import { classLabel } from "@/lib/erp";

export const studentOptions = (students) =>
  (students || []).map((s) => ({ value: s.id, label: `${s.full_name} · ${classLabel(s.class, s.section)} · ${s.admission_no}` }));

export const staffOptions = (staff) => (staff || []).filter((s) => s.is_active !== false).map((s) => ({ value: s.id, label: s.full_name }));
