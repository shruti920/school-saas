import { randomBytes } from "node:crypto";
import { createClient as createServerSupabase } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

const SCHOOL_ADMIN_CAN_CREATE = ["teacher", "accountant", "front_office", "librarian", "transport_manager", "student", "parent"];
const ALL_ROLES = ["admin", ...SCHOOL_ADMIN_CAN_CREATE];

function fail(message, status = 400) {
  return Response.json({ error: message }, { status });
}

function generatePassword() {
  // 12 chars, readable: no 0/O/1/l
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  const bytes = randomBytes(12);
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
}

/** Returns the caller's profile, or a Response on failure. */
async function getCaller() {
  const supabase = await createServerSupabase();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) return { error: fail("Not signed in", 401) };
  const { data: profile } = await supabase.from("profiles").select("id, role, school_id, is_active").eq("id", auth.user.id).maybeSingle();
  if (!profile || !profile.is_active) return { error: fail("Not allowed", 403) };
  if (!["super_admin", "admin"].includes(profile.role)) return { error: fail("Only school admins can manage logins", 403) };
  return { profile };
}

/** Create a login (auth user + profile) and optionally link it to student records. */
export async function POST(request) {
  const { profile: caller, error } = await getCaller();
  if (error) return error;

  let body;
  try {
    body = await request.json();
  } catch {
    return fail("Invalid request body");
  }

  const email = String(body.email || "").trim().toLowerCase();
  const fullName = String(body.full_name || "").trim();
  const role = body.role;
  let schoolId = body.school_id || null;

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail("A valid email is required");
  if (!fullName) return fail("Full name is required");

  if (caller.role === "super_admin") {
    if (!ALL_ROLES.includes(role)) return fail("Invalid role");
    if (!schoolId) return fail("Choose a school");
  } else {
    if (!SCHOOL_ADMIN_CAN_CREATE.includes(role)) return fail("You cannot create this type of account", 403);
    schoolId = caller.school_id;
  }

  const password = body.password ? String(body.password) : generatePassword();
  if (password.length < 8) return fail("Password must be at least 8 characters");

  let admin;
  try {
    admin = createAdminClient();
  } catch (e) {
    return fail(e.message, 500);
  }

  // Validate student links belong to the same school.
  const studentIds = role === "student" ? [body.student_id].filter(Boolean) : role === "parent" ? (body.student_ids || []).filter(Boolean) : [];
  if (studentIds.length) {
    const { data: students, error: sErr } = await admin.from("students").select("id, school_id, profile_id").in("id", studentIds);
    if (sErr) return fail(sErr.message, 500);
    if (students.length !== studentIds.length || students.some((s) => s.school_id !== schoolId)) return fail("Selected student not found in this school");
    if (role === "student" && students[0].profile_id) return fail("This student already has a login");
  }

  const { data: created, error: createErr } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: {
      full_name: fullName,
      role,
      school_id: schoolId,
      phone: body.phone || null,
      designation: body.designation || null,
    },
  });
  if (createErr) {
    const msg = /already been registered|already exists/i.test(createErr.message) ? "An account with this email already exists" : createErr.message;
    return fail(msg);
  }

  const userId = created.user.id;

  if (role === "student" && studentIds[0]) {
    const { error: linkErr } = await admin.from("students").update({ profile_id: userId }).eq("id", studentIds[0]);
    if (linkErr) return fail(`Login created but linking failed: ${linkErr.message}`, 500);
  }
  if (role === "parent" && studentIds.length) {
    const rows = studentIds.map((sid) => ({ parent_profile_id: userId, student_id: sid, relation: body.relation || "guardian" }));
    const { error: linkErr } = await admin.from("parents_students").insert(rows);
    if (linkErr) return fail(`Login created but linking failed: ${linkErr.message}`, 500);
  }

  await admin.from("audit_log").insert({
    school_id: schoolId,
    actor_profile_id: caller.id,
    action: "user_created",
    table_name: "profiles",
    record_id: userId,
    new_data: { email, role, full_name: fullName },
  });

  return Response.json({ id: userId, email, password: body.password ? null : password });
}

/** Reset a password or enable/disable an account. */
export async function PATCH(request) {
  const { profile: caller, error } = await getCaller();
  if (error) return error;

  let body;
  try {
    body = await request.json();
  } catch {
    return fail("Invalid request body");
  }

  const admin = createAdminClient();
  const { data: target } = await admin.from("profiles").select("id, role, school_id").eq("id", body.user_id).maybeSingle();
  if (!target) return fail("User not found", 404);
  if (target.id === caller.id) return fail("Use 'My account' to change your own login");
  if (caller.role !== "super_admin" && (target.school_id !== caller.school_id || target.role === "admin" || target.role === "super_admin")) {
    return fail("Not allowed", 403);
  }

  if (body.action === "reset_password") {
    const password = body.password ? String(body.password) : generatePassword();
    if (password.length < 8) return fail("Password must be at least 8 characters");
    const { error: e } = await admin.auth.admin.updateUserById(target.id, { password });
    if (e) return fail(e.message, 500);
    return Response.json({ ok: true, password: body.password ? null : password });
  }

  if (body.action === "set_active") {
    const active = !!body.is_active;
    const { error: e1 } = await admin.from("profiles").update({ is_active: active }).eq("id", target.id);
    if (e1) return fail(e1.message, 500);
    const { error: e2 } = await admin.auth.admin.updateUserById(target.id, { ban_duration: active ? "none" : "876000h" });
    if (e2) return fail(e2.message, 500);
    return Response.json({ ok: true });
  }

  return fail("Unknown action");
}
