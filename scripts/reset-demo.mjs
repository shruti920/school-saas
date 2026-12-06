// Deletes the demo school and all @demo.schoolsaas.test logins so seed-demo.mjs can run again.
// Usage: node scripts/reset-demo.mjs
import { createClient } from "@supabase/supabase-js";
import dotenv from "dotenv";
dotenv.config({ path: ".env", quiet: true });
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const { data: school } = await db.from("schools").select("id").eq("state", "Delhi").maybeSingle();
const S = school.id;
const order = "audit_log notifications teacher_notes leave_requests homework school_events payroll_runs staff_salary_structures staff_attendance attendance substitutions timetable_slots teacher_subject_assignments library_issues library_books hostel_allotments hostel_rooms student_transport transport_routes student_fee_assignments fee_structures fee_categories board_exam_results competitive_exam_results exams admission_enquiries students".split(" ");
for (const t of order) { const r = await db.from(t).delete().eq("school_id", S); if (r.error) console.log(t, r.error.message); }
const { data: users } = await db.auth.admin.listUsers({ perPage: 1000 });
const demoIds = users.users.filter((u) => u.email?.endsWith("@demo.schoolsaas.test")).map((u) => u.id);
await db.from("notifications").delete().is("school_id", null).in("created_by", demoIds);
for (const u of users.users.filter((u) => u.email?.endsWith("@demo.schoolsaas.test"))) { const x = await db.auth.admin.deleteUser(u.id); if (x.error) console.log(u.email, x.error.message || x.error.status); }
await db.from("admission_enquiries").delete().is("school_id", null);
const r = await db.from("schools").delete().eq("id", S);
console.log("reset:", r.error?.message || "ok");
