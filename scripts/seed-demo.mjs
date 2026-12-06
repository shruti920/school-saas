// Seeds a complete demo school so every portal has data to show.
//
//   node scripts/seed-demo.mjs
//
// Needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env and all
// migrations in supabase/migrations applied. Safe to re-run: existing users and
// the demo school are reused; transactional demo data is only added once.
//
// DEMO ONLY — every account uses the password below. Change or delete these
// accounts before using the project with real people.

import { createClient } from "@supabase/supabase-js";
import dotenv from "dotenv";

dotenv.config({ path: ".env" });

const DEMO_PASSWORD = "Demo@12345";
const DOMAIN = "demo.schoolsaas.test";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env");
  process.exit(1);
}
const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

// ---------- helpers ----------
let seed = 42;
const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const pick = (arr) => arr[Math.floor(rand() * arr.length)];
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const addDays = (d, n) => new Date(d.getTime() + n * 86400000);

async function q(promise, label) {
  const { data, error } = await promise;
  if (error) throw new Error(`${label}: ${error.message}`);
  return data;
}

async function insertMany(table, rows, label = table) {
  for (let i = 0; i < rows.length; i += 500) {
    await q(db.from(table).insert(rows.slice(i, i + 500), { defaultToNull: false }), label);
  }
}

async function ensureUser({ email, full_name, role, school_id, designation, phone }) {
  const { data, error } = await db.auth.admin.createUser({
    email,
    password: DEMO_PASSWORD,
    email_confirm: true,
    user_metadata: { full_name, role, school_id, designation, phone },
  });
  if (!error) return data.user.id;
  if (!/already/i.test(error.message)) throw new Error(`${email}: ${error.message}`);
  const existing = await q(db.from("profiles").select("id").eq("email", email).maybeSingle(), "lookup profile");
  if (!existing) throw new Error(`${email} exists in auth but has no profile`);
  return existing.id;
}

// ---------- main ----------
async function main() {
  const today = new Date();
  const ayStart = today.getMonth() >= 3 ? today.getFullYear() : today.getFullYear() - 1;
  const year = `${ayStart}-${ayStart + 1}`;

  // School (trigger creates classes Nursery-12 + current academic year)
  let school = await q(db.from("schools").select("*").eq("state", "Delhi").maybeSingle(), "find school");
  if (!school) {
    school = await q(
      db
        .from("schools")
        .insert({ name: "SchoolSaaS Public School", state: "Delhi", board_type: "CBSE", address: "Sector 12, Dwarka\nNew Delhi 110075", academic_year_start: `${ayStart}-04-01`, academic_year_end: `${ayStart + 1}-03-31` })
        .select()
        .single(),
      "create school"
    );
    console.log("✓ School created");
  } else {
    console.log("• Reusing school", school.name);
  }
  const S = school.id;

  // Make sure classes exist even if the trigger was not installed
  await q(db.rpc("create_default_classes", { target_school_id: S }), "default classes");
  const classes = await q(db.from("classes").select("id, name").eq("school_id", S), "classes");
  const cls = Object.fromEntries(classes.map((c) => [c.name, c.id]));

  // Sections
  const existingSections = await q(db.from("sections").select("id, name, class_id").eq("school_id", S), "sections");
  if (!existingSections.length) {
    const rows = [];
    for (const c of classes) {
      const names = ["6", "7", "8", "9", "10"].includes(c.name) ? ["A", "B"] : ["A"];
      for (const n of names) rows.push({ school_id: S, class_id: c.id, name: n });
    }
    await insertMany("sections", rows);
  }
  const sections = await q(db.from("sections").select("id, name, class_id").eq("school_id", S), "sections");
  const sec = (className, name) => sections.find((s) => s.class_id === cls[className] && s.name === name);

  // Subjects
  const SUBJECTS = [
    ["English", "ENG"],
    ["Hindi", "HIN"],
    ["Mathematics", "MATH"],
    ["Science", "SCI"],
    ["Social Science", "SST"],
    ["Computer Science", "CS"],
  ];
  await q(db.from("subjects").upsert(SUBJECTS.map(([name, code]) => ({ school_id: S, name, code })), { onConflict: "school_id,code", ignoreDuplicates: true }), "subjects");
  const subjects = await q(db.from("subjects").select("id, name, code").eq("school_id", S), "subjects");
  const subj = Object.fromEntries(subjects.map((s) => [s.code, s.id]));

  // Users
  const superAdmin = await ensureUser({ email: `superadmin@${DOMAIN}`, full_name: "Head Office Admin", role: "super_admin", school_id: null });
  const admin = await ensureUser({ email: `admin@${DOMAIN}`, full_name: "Dr. Meera Kapoor", role: "admin", school_id: S, designation: "Principal" });
  const teacherDefs = [
    ["teacher1", "Rahul Verma", "MATH"],
    ["teacher2", "Anita Sharma", "ENG"],
    ["teacher3", "Sunil Yadav", "SCI"],
    ["teacher4", "Pooja Iyer", "HIN"],
    ["teacher5", "Imran Khan", "SST"],
    ["teacher6", "Neha Gupta", "CS"],
  ];
  const teachers = {};
  for (const [handle, name, code] of teacherDefs) {
    teachers[code] = await ensureUser({ email: `${handle}@${DOMAIN}`, full_name: name, role: "teacher", school_id: S, designation: `TGT ${SUBJECTS.find((s) => s[1] === code)[0]}` });
  }
  const accountant = await ensureUser({ email: `accountant@${DOMAIN}`, full_name: "Vikas Jain", role: "accountant", school_id: S, designation: "Accounts Officer" });
  const frontOffice = await ensureUser({ email: `frontoffice@${DOMAIN}`, full_name: "Ritu Malhotra", role: "front_office", school_id: S, designation: "Receptionist" });
  const librarian = await ensureUser({ email: `librarian@${DOMAIN}`, full_name: "Kavita Rao", role: "librarian", school_id: S, designation: "Librarian" });
  const transportMgr = await ensureUser({ email: `transport@${DOMAIN}`, full_name: "Harpreet Singh", role: "transport_manager", school_id: S, designation: "Transport In-charge" });
  console.log("✓ Staff logins ready");

  // Students
  const existingStudents = await q(db.from("students").select("id").eq("school_id", S).limit(1), "students");
  if (!existingStudents.length) {
    const first = ["Aarav", "Vivaan", "Aditya", "Vihaan", "Arjun", "Sai", "Reyansh", "Ayaan", "Krishna", "Ishaan", "Ananya", "Diya", "Aadhya", "Saanvi", "Pari", "Anika", "Navya", "Myra", "Sara", "Kiara"];
    const last = ["Sharma", "Verma", "Gupta", "Singh", "Kumar", "Patel", "Reddy", "Nair", "Joshi", "Mehta", "Chopra", "Bose"];
    const rows = [];
    let n = 1;
    for (const s of sections) {
      const c = classes.find((x) => x.id === s.class_id);
      const count = ["6", "7", "8", "9", "10"].includes(c.name) ? 12 : 4;
      for (let i = 0; i < count; i++) {
        const fn = pick(first);
        const ln = pick(last);
        const gender = first.indexOf(fn) >= 10 ? "female" : "male";
        rows.push({
          school_id: S,
          class_id: c.id,
          section_id: s.id,
          admission_no: `ADM${String(n).padStart(4, "0")}`,
          roll_no: String(i + 1),
          full_name: `${fn} ${ln}`,
          gender,
          date_of_birth: iso(new Date(today.getFullYear() - 6 - (Number(c.name) || 1), Math.floor(rand() * 12), 1 + Math.floor(rand() * 27))),
          admission_date: `${ayStart - 1}-04-0${1 + (n % 9)}`,
          guardian_name: `${pick(["Rajesh", "Sanjay", "Amit", "Deepak", "Manoj", "Suresh"])} ${ln}`,
          guardian_phone: `98${String(10000000 + Math.floor(rand() * 89999999))}`,
          address: `House ${n}, Dwarka, New Delhi`,
          blood_group: pick(["A+", "B+", "O+", "AB+", "B-", "O-"]),
        });
        n++;
      }
    }
    await insertMany("students", rows);
    console.log(`✓ ${rows.length} students`);
  }
  const students = await q(db.from("students").select("id, full_name, class_id, section_id, profile_id").eq("school_id", S).order("admission_no"), "students");

  // Student + parent logins (Class 8-A first two students are siblings for the demo parent)
  const s8a = students.filter((s) => s.section_id === sec("8", "A").id);
  const s6a = students.filter((s) => s.section_id === sec("6", "A").id);
  const studentUser = await ensureUser({ email: `student@${DOMAIN}`, full_name: s8a[0].full_name, role: "student", school_id: S });
  if (!s8a[0].profile_id) await q(db.from("students").update({ profile_id: studentUser }).eq("id", s8a[0].id), "link student");
  const parentUser = await ensureUser({ email: `parent@${DOMAIN}`, full_name: "Rajesh (Parent)", role: "parent", school_id: S, phone: "9810000000" });
  await q(
    db.from("parents_students").upsert(
      [
        { parent_profile_id: parentUser, student_id: s8a[0].id, relation: "father" },
        { parent_profile_id: parentUser, student_id: s6a[0].id, relation: "father" },
      ],
      { onConflict: "parent_profile_id,student_id", ignoreDuplicates: true }
    ),
    "link parent"
  );
  console.log("✓ Student & parent logins ready");

  // Everything below is added only once
  const seeded = await q(db.from("timetable_slots").select("id").eq("school_id", S).limit(1), "check seeded");
  if (seeded.length) {
    console.log("• Demo data already present — skipping transactional data");
    return printLogins();
  }

  // Timetable for 6-A, 8-A, 8-B, 10-A: 6 periods Mon-Sat. Offsets avoid teacher clashes.
  const times = [
    ["08:00", "08:40"],
    ["08:40", "09:20"],
    ["09:20", "10:00"],
    ["10:20", "11:00"],
    ["11:00", "11:40"],
    ["11:40", "12:20"],
  ];
  const codes = SUBJECTS.map((s) => s[1]);
  const ttSections = [sec("6", "A"), sec("8", "A"), sec("8", "B"), sec("10", "A")];
  const slots = [];
  ttSections.forEach((s, si) => {
    for (let d = 1; d <= 6; d++) {
      for (let p = 1; p <= 6; p++) {
        const code = codes[(d + p + si) % 6];
        slots.push({ school_id: S, class_id: s.class_id, section_id: s.id, subject_id: subj[code], teacher_profile_id: teachers[code], day_of_week: d, period_number: p, start_time: times[p - 1][0], end_time: times[p - 1][1], room: `R-${101 + si}`, academic_year: year });
      }
    }
  });
  await insertMany("timetable_slots", slots);
  const tsa = [];
  for (const s of ttSections) for (const code of codes) tsa.push({ school_id: S, teacher_profile_id: teachers[code], subject_id: subj[code], class_id: s.class_id, section_id: s.id, academic_year: year });
  await insertMany("teacher_subject_assignments", tsa);
  console.log("✓ Timetable");

  // Attendance: last 25 school days
  const att = [];
  const staffAtt = [];
  const allStaff = [admin, ...Object.values(teachers), accountant, frontOffice, librarian, transportMgr];
  for (let i = 1, days = 0; days < 25; i++) {
    const d = addDays(today, -i);
    if (d.getDay() === 0) continue;
    days++;
    for (const s of students) {
      const r = rand();
      att.push({ school_id: S, student_id: s.id, date: iso(d), status: r < 0.88 ? "present" : r < 0.94 ? "absent" : r < 0.98 ? "late" : "on_leave", marked_by: teachers.MATH });
    }
    for (const p of allStaff) staffAtt.push({ school_id: S, staff_profile_id: p, date: iso(d), status: rand() < 0.95 ? "present" : "on_leave", marked_by: admin });
  }
  await insertMany("attendance", att);
  await insertMany("staff_attendance", staffAtt);
  console.log(`✓ ${att.length} attendance records`);

  // Fees
  const cats = await q(db.from("fee_categories").insert(["Tuition", "Transport", "Exam"].map((name) => ({ school_id: S, name }))).select(), "fee categories");
  const cat = Object.fromEntries(cats.map((c) => [c.name, c.id]));
  const structures = [];
  for (const c of classes) {
    const base = 1500 + 150 * (Number(c.name) || 0);
    structures.push({ school_id: S, class_id: c.id, fee_category_id: cat.Tuition, amount: base, frequency: "monthly", academic_year: year, due_day: 10, late_fee_per_day: 10 });
    structures.push({ school_id: S, class_id: c.id, fee_category_id: cat.Exam, amount: 1200, frequency: "annual", academic_year: year, due_day: 15, late_fee_per_day: 0 });
  }
  const fs = await q(db.from("fee_structures").insert(structures, { defaultToNull: false }).select(), "fee structures");
  const assignments = [];
  for (const st of students) {
    for (const f of fs.filter((x) => x.class_id === st.class_id)) {
      const n = f.frequency === "monthly" ? 12 : 1;
      for (let i = 0; i < n; i++) {
        const due = new Date(ayStart, 3 + (f.frequency === "monthly" ? i : 4), f.due_day || 10);
        assignments.push({ school_id: S, student_id: st.id, fee_structure_id: f.id, amount_due: f.amount, due_date: iso(due), academic_year: year });
      }
    }
  }
  await insertMany("student_fee_assignments", assignments);
  const dueRows = await q(db.from("student_fee_assignments").select("id, student_id, amount_due, due_date").eq("school_id", S).lte("due_date", iso(today)), "due fees");
  const defaulters = new Set(students.filter(() => rand() < 0.15).map((s) => s.id));
  const payments = [];
  for (const a of dueRows) {
    if (defaulters.has(a.student_id) && a.due_date > iso(addDays(today, -70))) continue;
    payments.push({ student_fee_assignment_id: a.id, amount_paid: a.amount_due, payment_mode: pick(["cash", "online", "online", "cheque"]), paid_by: accountant, paid_at: new Date(`${a.due_date}T10:30:00`).toISOString() });
  }
  await insertMany("fee_payments", payments);
  await q(db.from("student_fee_assignments").update({ status: "overdue" }).eq("school_id", S).eq("status", "pending").lt("due_date", iso(today)), "mark overdue");
  console.log(`✓ Fees: ${assignments.length} instalments, ${payments.length} payments`);

  // Exams
  const ut = await q(
    db.from("exams").insert({ school_id: S, name: "Unit Test 1", exam_category: "unit_test", academic_year: year, start_date: `${ayStart}-07-15`, end_date: `${ayStart}-07-20`, marks_entry_open: false, results_published: true }).select().single(),
    "exam"
  );
  const hy = await q(
    db.from("exams").insert({ school_id: S, name: "Half Yearly", exam_category: "half_yearly", academic_year: year, start_date: `${ayStart}-09-20`, end_date: `${ayStart}-09-30`, marks_entry_open: true, results_published: false }).select().single(),
    "exam"
  );
  const examClasses = ["6", "7", "8", "9", "10"].map((n) => cls[n]);
  const sched = [];
  for (const [exam, max, start] of [
    [ut, 25, new Date(`${ayStart}-07-15`)],
    [hy, 80, new Date(`${ayStart}-09-20`)],
  ]) {
    examClasses.forEach((c) => {
      codes.forEach((code, i) => sched.push({ exam_id: exam.id, class_id: c, subject_id: subj[code], exam_date: iso(addDays(start, i)), start_time: "09:00", end_time: max === 25 ? "10:00" : "12:00", max_marks: max, passing_marks: Math.round(max * 0.33), room: "Exam Hall" }));
    });
  }
  const schedRows = await q(db.from("exam_schedule").insert(sched, { defaultToNull: false }).select(), "exam schedule");
  const marks = [];
  for (const sr of schedRows.filter((r) => r.exam_id === ut.id)) {
    for (const st of students.filter((s) => s.class_id === sr.class_id)) {
      const m = Math.min(25, Math.max(4, Math.round(8 + rand() * 17)));
      marks.push({ exam_schedule_id: sr.id, student_id: st.id, marks_obtained: m, entered_by: teachers.MATH, entered_at: new Date().toISOString() });
    }
  }
  await insertMany("exam_marks", marks);
  console.log(`✓ Exams with ${marks.length} marks`);

  // Library
  const books = [
    ["Wings of Fire", "A. P. J. Abdul Kalam", "Biography"],
    ["The Story of My Experiments with Truth", "M. K. Gandhi", "Biography"],
    ["Malgudi Days", "R. K. Narayan", "Fiction"],
    ["The Jungle Book", "Rudyard Kipling", "Fiction"],
    ["Panchatantra", "Vishnu Sharma", "Fables"],
    ["NCERT Mathematics Class 8", "NCERT", "Textbook"],
    ["NCERT Science Class 8", "NCERT", "Textbook"],
    ["A Brief History of Time", "Stephen Hawking", "Science"],
    ["Harry Potter and the Philosopher's Stone", "J. K. Rowling", "Fiction"],
    ["Godaan", "Munshi Premchand", "Hindi Literature"],
    ["Discovery of India", "Jawaharlal Nehru", "History"],
    ["Ignited Minds", "A. P. J. Abdul Kalam", "Non-fiction"],
  ].map(([title, author, category]) => ({ school_id: S, title, author, category, total_copies: 3, available_copies: 3 }));
  const bookRows = await q(db.from("library_books").insert(books, { defaultToNull: false }).select(), "books");
  const issues = [];
  for (let i = 0; i < 10; i++) {
    const issueDate = addDays(today, -5 - i * 3);
    issues.push({ school_id: S, book_id: bookRows[i].id, student_id: (i < 2 ? s8a : students)[i * 7 % (i < 2 ? s8a.length : students.length)].id, issued_by: librarian, issue_date: iso(issueDate), due_date: iso(addDays(issueDate, 14)) });
  }
  await insertMany("library_issues", issues);
  console.log("✓ Library");

  // Transport & hostel
  const routes = await q(
    db
      .from("transport_routes")
      .insert([
        { school_id: S, route_name: "Route 1 – Dwarka Sec 6–10", vehicle_number: "DL 1PC 4521", driver_name: "Ramesh", driver_phone: "9811111111", capacity: 40 },
        { school_id: S, route_name: "Route 2 – Janakpuri", vehicle_number: "DL 1PC 7788", driver_name: "Mahesh", driver_phone: "9822222222", capacity: 35 },
        { school_id: S, route_name: "Route 3 – Uttam Nagar", vehicle_number: "DL 1PB 1209", driver_name: "Gurpreet", driver_phone: "9833333333", capacity: 30 },
      ])
      .select(),
    "routes"
  );
  await insertMany(
    "student_transport",
    students.slice(0, 24).map((s, i) => ({ school_id: S, student_id: s.id, route_id: routes[i % 3].id, pickup_point: pick(["Metro Gate 2", "Park Corner", "Market Chowk", "Temple Road"]), monthly_fee: 1800, academic_year: year }))
  );
  const rooms = await q(
    db
      .from("hostel_rooms")
      .insert([
        { school_id: S, block_name: "Boys Block A", room_number: "A-101", capacity: 3, warden_profile_id: teachers.SST },
        { school_id: S, block_name: "Boys Block A", room_number: "A-102", capacity: 3, warden_profile_id: teachers.SST },
        { school_id: S, block_name: "Girls Block B", room_number: "B-101", capacity: 3, warden_profile_id: teachers.HIN },
        { school_id: S, block_name: "Girls Block B", room_number: "B-102", capacity: 3, warden_profile_id: teachers.HIN },
      ])
      .select(),
    "rooms"
  );
  await insertMany(
    "hostel_allotments",
    students.slice(-6).map((s, i) => ({ school_id: S, student_id: s.id, room_id: rooms[i % 4].id, allotted_from: `${ayStart}-04-05`, monthly_fee: 6500 }))
  );
  console.log("✓ Transport & hostel");

  // Communication
  await insertMany("notifications", [
    { school_id: S, created_by: admin, title: "Parent–Teacher Meeting on Saturday", body: "PTM for classes 6–10 will be held this Saturday from 9 AM to 12 PM. Please collect the report card from the class teacher.", target_role: "parent" },
    { school_id: S, created_by: admin, title: "Winter uniform from 1st December", body: "All students must wear the winter uniform (navy blazer and sweater) from 1st December.", target_role: null },
    { school_id: S, created_by: accountant, title: "Fee reminder — Q3 instalments", body: "Kindly clear pending tuition fee instalments by the 10th to avoid late fee.", target_role: "parent" },
    { school_id: S, created_by: admin, title: "Staff meeting", body: "All teachers to assemble in the conference room at 2:30 PM on Friday.", target_role: "teacher" },
    { school_id: null, created_by: superAdmin, title: "Annual inter-school sports meet", body: "The franchise sports meet will be held in January. Schools should send their team lists by 20th December.", target_role: null },
  ]);
  await insertMany("school_events", [
    { school_id: S, title: "Winter break", event_type: "holiday", start_date: `${ayStart}-12-25`, end_date: `${ayStart + 1}-01-01`, created_by: admin },
    { school_id: S, title: "Republic Day celebration", event_type: "event", start_date: `${ayStart + 1}-01-26`, created_by: admin },
    { school_id: S, title: "Annual exams begin", event_type: "exam", start_date: `${ayStart + 1}-02-20`, end_date: `${ayStart + 1}-03-10`, created_by: admin },
    { school_id: S, title: "Parent–Teacher Meeting", event_type: "meeting", start_date: iso(addDays(today, 5)), created_by: admin },
    { school_id: S, title: "Science exhibition", event_type: "event", start_date: iso(addDays(today, 12)), description: "Projects from classes 6–10. Parents welcome.", created_by: admin },
  ]);
  await insertMany("homework", [
    { school_id: S, class_id: cls["8"], section_id: sec("8", "A").id, subject_id: subj.MATH, teacher_profile_id: teachers.MATH, title: "Exercise 6.2 — Squares and square roots", description: "Questions 1 to 10 in the notebook.", due_date: iso(addDays(today, 2)) },
    { school_id: S, class_id: cls["8"], section_id: sec("8", "A").id, subject_id: subj.ENG, teacher_profile_id: teachers.ENG, title: "Essay: My favourite festival", description: "250 words.", due_date: iso(addDays(today, 4)) },
    { school_id: S, class_id: cls["6"], section_id: sec("6", "A").id, subject_id: subj.SCI, teacher_profile_id: teachers.SCI, title: "Draw the parts of a plant", description: "Label root, stem, leaf and flower.", due_date: iso(addDays(today, 3)) },
  ]);
  await insertMany("teacher_notes", [
    { school_id: S, teacher_profile_id: teachers.MATH, student_id: s8a[0].id, visibility: "individual", content: "Very good improvement in algebra this month. Please encourage daily practice of 15 minutes." },
    { school_id: S, teacher_profile_id: teachers.ENG, section_id: sec("8", "A").id, visibility: "class", content: "Class 8-A will visit the city library on Friday. Please send a signed consent slip." },
  ]);
  await insertMany("leave_requests", [
    { school_id: S, requester_profile_id: parentUser, student_id: s6a[0].id, from_date: iso(addDays(today, 3)), to_date: iso(addDays(today, 4)), reason: "Family function out of town." },
    { school_id: S, requester_profile_id: teachers.HIN, student_id: null, from_date: iso(addDays(today, 8)), to_date: iso(addDays(today, 8)), reason: "Personal work." },
  ]);
  await insertMany("admission_enquiries", [
    { school_id: S, student_name: "Riya Arora", parent_name: "Sunita Arora", phone: "9876500001", email: "sunita@example.com", class_applying_for: "6", message: "Looking for admission next session." },
    { school_id: S, student_name: "Kabir Sethi", parent_name: "Arun Sethi", phone: "9876500002", class_applying_for: "LKG", status: "contacted" },
    { school_id: null, student_name: "Meher Das", parent_name: "Priya Das", phone: "9876500003", class_applying_for: "9", message: "Which campus is nearest to Noida?" },
  ]);
  console.log("✓ Notices, events, homework, notes, leave, enquiries");

  // Payroll
  const salaries = allStaff.map((p, i) => ({ school_id: S, staff_profile_id: p, base_pay: i === 0 ? 85000 : 42000 + (i % 3) * 3000, allowances: 6000, deductions: 3500, effective_from: `${ayStart}-04-01` }));
  await insertMany("staff_salary_structures", salaries);
  const lastMonth = new Date(today.getFullYear(), today.getMonth() - 1, 1);
  await insertMany(
    "payroll_runs",
    salaries.map((s) => ({ school_id: S, staff_profile_id: s.staff_profile_id, month: iso(new Date(Date.UTC(lastMonth.getFullYear(), lastMonth.getMonth(), 1))), base_pay: s.base_pay + s.allowances, extra_pay: 0, deductions: s.deductions, status: "paid", approved_by: admin, paid_at: new Date(today.getFullYear(), today.getMonth(), 1).toISOString(), payout_ref: "NEFT-BATCH-01" }))
  );
  console.log("✓ Payroll");

  printLogins();
}

function printLogins() {
  console.log(`\nDemo logins (password for all: ${DEMO_PASSWORD})`);
  for (const [role, email] of [
    ["Super admin", "superadmin"],
    ["School admin", "admin"],
    ["Teacher", "teacher1"],
    ["Accountant", "accountant"],
    ["Front office", "frontoffice"],
    ["Librarian", "librarian"],
    ["Transport", "transport"],
    ["Student", "student"],
    ["Parent (2 children)", "parent"],
  ]) {
    console.log(`  ${role.padEnd(20)} ${email}@${DOMAIN}`);
  }
}

main().catch((e) => {
  console.error("\n✗ Seed failed:", e.message);
  process.exit(1);
});
