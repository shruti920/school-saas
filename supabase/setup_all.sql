-- ===== supabase/migrations/0001_initial_schema.sql =====
-- ============================================================================
-- 0001_initial_schema.sql
-- School Management SaaS — Initial Schema
-- Covers every module from the PRD: schools, people, timetable, attendance,
-- exams, fees, payroll, library, transport, hostel, notes, notifications,
-- admissions, audit log.
--
-- Design notes:
-- - Every tenant-scoped table carries a school_id column (denormalized even
--   where it could be derived via a join) specifically so RLS policies can
--   filter on it directly without expensive joins.
-- - Nursery–Class 5 students have NO auth login (per PRD): students.profile_id
--   is nullable and only populated for Class 6+ students who get accounts.
-- - super_admin has school_id = NULL in profiles (franchise-level, not tied
--   to one school).
-- ============================================================================

create extension if not exists "pgcrypto"; -- for gen_random_uuid()

-- ----------------------------------------------------------------------------
-- ENUMS
-- ----------------------------------------------------------------------------

create type public.user_role as enum (
  'super_admin',
  'admin',            -- School Admin / Principal
  'teacher',
  'student',
  'parent',
  'accountant',
  'front_office',
  'librarian',
  'transport_manager'
);

create type public.board_type as enum ('CBSE', 'ICSE', 'STATE');

create type public.attendance_status as enum ('present', 'absent', 'late', 'half_day', 'on_leave');

create type public.fee_frequency as enum ('one_time', 'monthly', 'quarterly', 'annual');

create type public.fee_status as enum ('pending', 'partial', 'paid', 'overdue', 'waived', 'refunded');

create type public.payment_mode as enum ('online', 'cash', 'cheque', 'bank_transfer');

create type public.payroll_status as enum ('draft', 'approved', 'paid');

create type public.note_visibility as enum ('individual', 'class');

create type public.exam_category as enum ('unit_test', 'half_yearly', 'annual', 'board', 'competitive', 'other');

create type public.enquiry_status as enum ('new', 'contacted', 'converted', 'rejected');

-- ----------------------------------------------------------------------------
-- HELPER: updated_at trigger function (reused across tables)
-- ----------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- 1. SCHOOLS  (franchise branches, one per state)
-- ----------------------------------------------------------------------------

create table public.schools (
  id                    uuid primary key default gen_random_uuid(),
  name                  text not null,
  state                 text not null,
  board_type            public.board_type not null,
  address               text,
  academic_year_start   date not null,
  academic_year_end     date not null,
  is_active             boolean not null default true,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  unique (state) -- enforced business rule: one school per state
);

create trigger trg_schools_updated_at
before update on public.schools
for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 2. PROFILES  (1:1 extension of auth.users — every logged-in person)
-- ----------------------------------------------------------------------------

create table public.profiles (
  id            uuid primary key references auth.users(id) on delete cascade,
  school_id     uuid references public.schools(id) on delete restrict, -- null only for super_admin
  role          public.user_role not null,
  full_name     text not null,
  phone         text,
  avatar_url    text,
  is_active     boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint chk_super_admin_no_school
    check ( (role = 'super_admin' and school_id is null) or (role <> 'super_admin' and school_id is not null) )
);

create index idx_profiles_school_role on public.profiles (school_id, role);

create trigger trg_profiles_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

-- Auto-create a profile row whenever an auth user is created.
-- Admin creates users via Supabase Admin API with user_metadata:
-- { "role": "...", "school_id": "...", "full_name": "...", "phone": "..." }
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, school_id, role, full_name, phone)
  values (
    new.id,
    nullif(new.raw_user_meta_data->>'school_id', '')::uuid,
    coalesce((new.raw_user_meta_data->>'role')::public.user_role, 'parent'),
    coalesce(new.raw_user_meta_data->>'full_name', 'Unnamed User'),
    new.raw_user_meta_data->>'phone'
  );
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- ----------------------------------------------------------------------------
-- 3. MASTER DATA — classes, sections, subjects (per school)
-- ----------------------------------------------------------------------------

create table public.classes (
  id            uuid primary key default gen_random_uuid(),
  school_id     uuid not null references public.schools(id) on delete cascade,
  name          text not null, -- 'Nursery','LKG','UKG','1'..'12'
  sort_order    smallint not null,
  created_at    timestamptz not null default now(),
  unique (school_id, name)
);

create table public.sections (
  id            uuid primary key default gen_random_uuid(),
  school_id     uuid not null references public.schools(id) on delete cascade, -- denormalized for RLS
  class_id      uuid not null references public.classes(id) on delete cascade,
  name          text not null, -- 'A','B','C'
  created_at    timestamptz not null default now(),
  unique (class_id, name)
);

create table public.subjects (
  id            uuid primary key default gen_random_uuid(),
  school_id     uuid not null references public.schools(id) on delete cascade,
  name          text not null,
  code          text not null,
  created_at    timestamptz not null default now(),
  unique (school_id, code)
);

-- ----------------------------------------------------------------------------
-- 4. STUDENTS  (independent entity — login optional, Class 6+ only)
-- ----------------------------------------------------------------------------

create table public.students (
  id                uuid primary key default gen_random_uuid(),
  school_id         uuid not null references public.schools(id) on delete cascade,
  profile_id        uuid unique references public.profiles(id) on delete set null, -- null until Class 6+ login created
  class_id          uuid not null references public.classes(id),
  section_id        uuid not null references public.sections(id),
  admission_no      text not null,
  full_name         text not null,
  date_of_birth     date,
  gender            text,
  admission_date    date not null default current_date,
  is_active         boolean not null default true,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (school_id, admission_no)
);

create index idx_students_school_class_section on public.students (school_id, class_id, section_id);

create trigger trg_students_updated_at
before update on public.students
for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 5. PARENTS <-> STUDENTS  (many-to-many, sibling support)
-- ----------------------------------------------------------------------------

create table public.parents_students (
  id                  uuid primary key default gen_random_uuid(),
  parent_profile_id   uuid not null references public.profiles(id) on delete cascade,
  student_id          uuid not null references public.students(id) on delete cascade,
  relation            text, -- 'father','mother','guardian'
  created_at          timestamptz not null default now(),
  unique (parent_profile_id, student_id)
);

create index idx_parents_students_student on public.parents_students (student_id);

-- ----------------------------------------------------------------------------
-- 6. TEACHER SUBJECT/CLASS ASSIGNMENTS
-- ----------------------------------------------------------------------------

create table public.teacher_subject_assignments (
  id                  uuid primary key default gen_random_uuid(),
  school_id           uuid not null references public.schools(id) on delete cascade,
  teacher_profile_id  uuid not null references public.profiles(id) on delete cascade,
  subject_id          uuid not null references public.subjects(id) on delete cascade,
  class_id            uuid not null references public.classes(id) on delete cascade,
  section_id          uuid not null references public.sections(id) on delete cascade,
  academic_year       text not null,
  created_at          timestamptz not null default now(),
  unique (teacher_profile_id, subject_id, class_id, section_id, academic_year)
);

-- ----------------------------------------------------------------------------
-- 7. TIMETABLE
-- ----------------------------------------------------------------------------

create table public.timetable_slots (
  id                  uuid primary key default gen_random_uuid(),
  school_id           uuid not null references public.schools(id) on delete cascade,
  class_id            uuid not null references public.classes(id),
  section_id          uuid not null references public.sections(id),
  subject_id          uuid not null references public.subjects(id),
  teacher_profile_id  uuid not null references public.profiles(id),
  day_of_week         smallint not null check (day_of_week between 1 and 7),
  period_number       smallint not null check (period_number > 0),
  start_time          time not null,
  end_time            time not null,
  room                text,
  academic_year       text not null,
  created_at          timestamptz not null default now(),
  -- a section can't have two subjects in the same period
  unique (section_id, day_of_week, period_number, academic_year),
  -- a teacher can't be in two places in the same period
  unique (teacher_profile_id, day_of_week, period_number, academic_year)
);

create index idx_timetable_school on public.timetable_slots (school_id);

-- Substitutions: logged when a teacher covers another's absent class.
-- Feeds directly into payroll extra-pay (see 0008 payroll tables).
create table public.substitutions (
  id                      uuid primary key default gen_random_uuid(),
  school_id               uuid not null references public.schools(id) on delete cascade,
  timetable_slot_id       uuid not null references public.timetable_slots(id) on delete cascade,
  date                    date not null,
  original_teacher_id     uuid not null references public.profiles(id),
  substitute_teacher_id   uuid not null references public.profiles(id),
  extra_pay_amount        numeric(10,2) not null default 0,
  payroll_run_id          uuid, -- set once processed into a payroll run (FK added in 0008 after payroll_runs exists)
  created_at              timestamptz not null default now(),
  unique (timetable_slot_id, date)
);

-- ----------------------------------------------------------------------------
-- 8. ATTENDANCE
-- ----------------------------------------------------------------------------

create table public.attendance (
  id              uuid primary key default gen_random_uuid(),
  school_id       uuid not null references public.schools(id) on delete cascade,
  student_id      uuid not null references public.students(id) on delete cascade,
  date            date not null,
  period_number   smallint, -- null = whole-day attendance
  status          public.attendance_status not null,
  marked_by       uuid not null references public.profiles(id),
  created_at      timestamptz not null default now()
);

-- Unique per student/date/period, treating NULL period as its own single slot (daily)
create unique index idx_attendance_unique
  on public.attendance (student_id, date, coalesce(period_number, -1));

create index idx_attendance_school_date on public.attendance (school_id, date);

create table public.staff_attendance (
  id                  uuid primary key default gen_random_uuid(),
  school_id           uuid not null references public.schools(id) on delete cascade,
  staff_profile_id    uuid not null references public.profiles(id) on delete cascade,
  date                date not null,
  status              public.attendance_status not null,
  marked_by           uuid not null references public.profiles(id),
  created_at          timestamptz not null default now(),
  unique (staff_profile_id, date)
);

-- ----------------------------------------------------------------------------
-- 9. EXAMS, EXAM TIMETABLE, MARKS
-- ----------------------------------------------------------------------------

create table public.exams (
  id                  uuid primary key default gen_random_uuid(),
  school_id           uuid not null references public.schools(id) on delete cascade,
  name                text not null, -- e.g. 'Half Yearly 2025-26'
  exam_category       public.exam_category not null,
  academic_year       text not null,
  start_date          date,
  end_date            date,
  marks_entry_open    boolean not null default false,
  created_at          timestamptz not null default now()
);

-- Exam timetable — separate from the regular class timetable.
create table public.exam_schedule (
  id              uuid primary key default gen_random_uuid(),
  exam_id         uuid not null references public.exams(id) on delete cascade,
  class_id        uuid not null references public.classes(id),
  subject_id      uuid not null references public.subjects(id),
  exam_date       date not null,
  start_time      time not null,
  end_time        time not null,
  room            text,
  max_marks       numeric(6,2) not null,
  passing_marks   numeric(6,2) not null,
  created_at      timestamptz not null default now(),
  unique (exam_id, class_id, subject_id)
);

create table public.exam_marks (
  id                  uuid primary key default gen_random_uuid(),
  exam_schedule_id    uuid not null references public.exam_schedule(id) on delete cascade,
  student_id          uuid not null references public.students(id) on delete cascade,
  marks_obtained      numeric(6,2),
  grade               text,
  remarks             text,
  entered_by          uuid references public.profiles(id),
  entered_at          timestamptz,
  created_at          timestamptz not null default now(),
  unique (exam_schedule_id, student_id)
);

-- Manual entry: board exam (10th/12th) results, for internal analytics only.
create table public.board_exam_results (
  id              uuid primary key default gen_random_uuid(),
  school_id       uuid not null references public.schools(id) on delete cascade,
  student_id      uuid not null references public.students(id) on delete cascade,
  board_type      public.board_type not null,
  exam_year       int not null,
  percentage      numeric(5,2),
  grade           text,
  subjects_detail jsonb, -- [{ "subject": "Maths", "marks": 92, "max_marks": 100 }, ...]
  created_at      timestamptz not null default now()
);

-- Manual entry: JEE/NEET/CUET/etc qualifiers, for alumni/marketing analytics.
create table public.competitive_exam_results (
  id            uuid primary key default gen_random_uuid(),
  school_id     uuid not null references public.schools(id) on delete cascade,
  student_id    uuid not null references public.students(id) on delete cascade,
  exam_name     text not null, -- 'JEE Main', 'NEET', 'CUET', 'CLAT', etc.
  exam_year     int not null,
  rank          int,
  score         numeric(8,2),
  qualified     boolean not null default false,
  created_at    timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 10. FEES
-- ----------------------------------------------------------------------------

create table public.fee_categories (
  id            uuid primary key default gen_random_uuid(),
  school_id     uuid not null references public.schools(id) on delete cascade,
  name          text not null, -- 'Tuition','Transport','Hostel','Misc'
  created_at    timestamptz not null default now(),
  unique (school_id, name)
);

create table public.fee_structures (
  id                  uuid primary key default gen_random_uuid(),
  school_id           uuid not null references public.schools(id) on delete cascade,
  class_id            uuid not null references public.classes(id),
  fee_category_id     uuid not null references public.fee_categories(id),
  amount              numeric(10,2) not null,
  frequency           public.fee_frequency not null,
  academic_year       text not null,
  due_day             smallint, -- day of month fee is due, for recurring frequencies
  late_fee_per_day    numeric(8,2) not null default 0,
  created_at          timestamptz not null default now()
);

-- Actual fee line items assigned to a specific student for the year
-- (generated from fee_structures, with room for per-student overrides/opt-ins
-- like transport or hostel).
create table public.student_fee_assignments (
  id                  uuid primary key default gen_random_uuid(),
  school_id           uuid not null references public.schools(id) on delete cascade,
  student_id          uuid not null references public.students(id) on delete cascade,
  fee_structure_id    uuid not null references public.fee_structures(id),
  amount_due          numeric(10,2) not null,
  due_date            date not null,
  status              public.fee_status not null default 'pending',
  academic_year       text not null,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create trigger trg_student_fee_assignments_updated_at
before update on public.student_fee_assignments
for each row execute function public.set_updated_at();

create table public.fee_payments (
  id                          uuid primary key default gen_random_uuid(),
  student_fee_assignment_id  uuid not null references public.student_fee_assignments(id) on delete cascade,
  amount_paid                 numeric(10,2) not null,
  payment_mode                public.payment_mode not null,
  gateway_name                text, -- 'razorpay','cashfree', null if offline
  gateway_ref                  text,
  paid_by                      uuid references public.profiles(id),
  receipt_no                   text,
  status                       text not null default 'success', -- success/failed/refunded
  paid_at                      timestamptz not null default now()
);

create table public.fee_waivers (
  id                          uuid primary key default gen_random_uuid(),
  student_fee_assignment_id  uuid not null references public.student_fee_assignments(id) on delete cascade,
  waived_amount               numeric(10,2) not null,
  reason                      text,
  approved_by                 uuid not null references public.profiles(id),
  created_at                  timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 11. PAYROLL  (staff salary + substitution extra pay)
-- ----------------------------------------------------------------------------

create table public.staff_salary_structures (
  id                  uuid primary key default gen_random_uuid(),
  school_id           uuid not null references public.schools(id) on delete cascade,
  staff_profile_id    uuid not null references public.profiles(id) on delete cascade,
  base_pay            numeric(10,2) not null,
  allowances          numeric(10,2) not null default 0,
  deductions          numeric(10,2) not null default 0,
  effective_from      date not null default current_date,
  created_at          timestamptz not null default now()
);

create table public.payroll_runs (
  id                  uuid primary key default gen_random_uuid(),
  school_id           uuid not null references public.schools(id) on delete cascade,
  staff_profile_id    uuid not null references public.profiles(id) on delete cascade,
  month               date not null, -- first day of the month this run covers
  base_pay            numeric(10,2) not null default 0,
  extra_pay           numeric(10,2) not null default 0, -- aggregated substitution pay etc.
  deductions          numeric(10,2) not null default 0,
  net_pay             numeric(10,2) generated always as (base_pay + extra_pay - deductions) stored,
  status              public.payroll_status not null default 'draft',
  approved_by         uuid references public.profiles(id),
  payout_ref          text,
  paid_at             timestamptz,
  created_at          timestamptz not null default now(),
  unique (staff_profile_id, month)
);

-- now that payroll_runs exists, wire up the FK left pending on substitutions
alter table public.substitutions
  add constraint fk_substitutions_payroll_run
  foreign key (payroll_run_id) references public.payroll_runs(id) on delete set null;

-- ----------------------------------------------------------------------------
-- 12. LIBRARY
-- ----------------------------------------------------------------------------

create table public.library_books (
  id                  uuid primary key default gen_random_uuid(),
  school_id           uuid not null references public.schools(id) on delete cascade,
  title               text not null,
  author              text,
  isbn                text,
  category            text,
  total_copies        int not null default 1,
  available_copies    int not null default 1,
  created_at          timestamptz not null default now(),
  check (available_copies >= 0 and available_copies <= total_copies)
);

create table public.library_issues (
  id              uuid primary key default gen_random_uuid(),
  school_id       uuid not null references public.schools(id) on delete cascade,
  book_id         uuid not null references public.library_books(id) on delete cascade,
  student_id      uuid not null references public.students(id) on delete cascade,
  issued_by       uuid not null references public.profiles(id),
  issue_date      date not null default current_date,
  due_date        date not null,
  return_date     date,
  fine_amount     numeric(8,2) not null default 0,
  status          text not null default 'issued', -- issued/returned/overdue
  created_at      timestamptz not null default now()
);

create index idx_library_issues_student on public.library_issues (student_id);

-- ----------------------------------------------------------------------------
-- 13. TRANSPORT
-- ----------------------------------------------------------------------------

create table public.transport_routes (
  id              uuid primary key default gen_random_uuid(),
  school_id       uuid not null references public.schools(id) on delete cascade,
  route_name      text not null,
  vehicle_number  text,
  driver_name     text,
  driver_phone    text,
  capacity        int,
  created_at      timestamptz not null default now()
);

create table public.student_transport (
  id              uuid primary key default gen_random_uuid(),
  school_id       uuid not null references public.schools(id) on delete cascade,
  student_id      uuid not null references public.students(id) on delete cascade,
  route_id        uuid not null references public.transport_routes(id),
  pickup_point    text,
  monthly_fee     numeric(8,2),
  academic_year   text not null,
  created_at      timestamptz not null default now(),
  unique (student_id, academic_year)
);

-- ----------------------------------------------------------------------------
-- 14. HOSTEL
-- ----------------------------------------------------------------------------

create table public.hostel_rooms (
  id                    uuid primary key default gen_random_uuid(),
  school_id             uuid not null references public.schools(id) on delete cascade,
  block_name            text not null,
  room_number           text not null,
  capacity              int not null default 1,
  warden_profile_id     uuid references public.profiles(id),
  created_at            timestamptz not null default now(),
  unique (school_id, block_name, room_number)
);

create table public.hostel_allotments (
  id                uuid primary key default gen_random_uuid(),
  school_id         uuid not null references public.schools(id) on delete cascade,
  student_id        uuid not null references public.students(id) on delete cascade,
  room_id           uuid not null references public.hostel_rooms(id),
  allotted_from     date not null default current_date,
  allotted_to       date,
  monthly_fee       numeric(8,2),
  created_at        timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 15. TEACHER NOTES TO PARENTS
-- ----------------------------------------------------------------------------

create table public.teacher_notes (
  id                    uuid primary key default gen_random_uuid(),
  school_id             uuid not null references public.schools(id) on delete cascade,
  teacher_profile_id    uuid not null references public.profiles(id),
  student_id            uuid references public.students(id) on delete cascade,  -- set when visibility = 'individual'
  section_id            uuid references public.sections(id) on delete cascade, -- set when visibility = 'class'
  visibility            public.note_visibility not null,
  content               text not null,
  created_at            timestamptz not null default now(),
  check (
    (visibility = 'individual' and student_id is not null and section_id is null)
    or
    (visibility = 'class' and section_id is not null and student_id is null)
  )
);

create index idx_teacher_notes_student on public.teacher_notes (student_id);
create index idx_teacher_notes_section on public.teacher_notes (section_id);

-- ----------------------------------------------------------------------------
-- 16. NOTIFICATIONS / CIRCULARS  (in-app only, per PRD)
-- ----------------------------------------------------------------------------

create table public.notifications (
  id                uuid primary key default gen_random_uuid(),
  school_id         uuid references public.schools(id) on delete cascade, -- null = franchise-wide, Super Admin only
  created_by        uuid not null references public.profiles(id),
  title             text not null,
  body              text,
  target_role       public.user_role,     -- null = all roles
  target_class_id   uuid references public.classes(id),
  target_section_id uuid references public.sections(id),
  created_at        timestamptz not null default now()
);

create table public.notification_reads (
  id                uuid primary key default gen_random_uuid(),
  notification_id   uuid not null references public.notifications(id) on delete cascade,
  profile_id        uuid not null references public.profiles(id) on delete cascade,
  read_at           timestamptz not null default now(),
  unique (notification_id, profile_id)
);

-- ----------------------------------------------------------------------------
-- 17. ADMISSION ENQUIRIES  (public homepage lead form -> Front Office CRM)
-- ----------------------------------------------------------------------------

create table public.admission_enquiries (
  id                    uuid primary key default gen_random_uuid(),
  school_id             uuid references public.schools(id) on delete set null, -- state/school preference, nullable
  student_name          text not null,
  parent_name           text not null,
  phone                 text not null,
  email                 text,
  class_applying_for    text,
  message               text,
  status                public.enquiry_status not null default 'new',
  created_at            timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 18. AUDIT LOG
-- ----------------------------------------------------------------------------

create table public.audit_log (
  id                  uuid primary key default gen_random_uuid(),
  school_id           uuid references public.schools(id) on delete set null,
  actor_profile_id    uuid references public.profiles(id),
  action              text not null, -- e.g. 'fee_waiver_approved', 'marks_edited'
  table_name          text not null,
  record_id           uuid,
  old_data            jsonb,
  new_data            jsonb,
  created_at          timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 19. UTILITY: seed the standard Nursery-12 class list for a new school
-- Call after inserting a school: select public.create_default_classes('<school_id>');
-- ----------------------------------------------------------------------------

create or replace function public.create_default_classes(target_school_id uuid)
returns void
language plpgsql
as $$
declare
  class_names text[] := array['Nursery','LKG','UKG','1','2','3','4','5','6','7','8','9','10','11','12'];
  i int;
begin
  for i in 1 .. array_length(class_names, 1) loop
    insert into public.classes (school_id, name, sort_order)
    values (target_school_id, class_names[i], i)
    on conflict (school_id, name) do nothing;
  end loop;
end;
$$;

-- ===== supabase/migrations/0002_rls_policies.sql =====
-- ============================================================================
-- 0002_rls_policies.sql
-- Row Level Security — the real enforcement layer for multi-tenancy and
-- role-based access. Every tenant-scoped table gets RLS enabled; nothing
-- relies on the app to "remember" to filter by school_id.
--
-- DESIGN CHOICE: helper functions read from the `profiles` table (SECURITY
-- DEFINER, STABLE) rather than custom JWT claims. This avoids requiring a
-- Supabase Auth Hook to be configured in the dashboard before anything works,
-- and is a well-established, safe pattern. If school count/load grows large
-- enough that the extra lookup matters, custom JWT claims can be added later
-- as a pure performance optimization — the policies below don't need to
-- change, only the helper function bodies would.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- HELPER FUNCTIONS
-- ----------------------------------------------------------------------------

create or replace function public.auth_role()
returns public.user_role
language sql stable security definer set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.auth_school_id()
returns uuid
language sql stable security definer set search_path = public
as $$
  select school_id from public.profiles where id = auth.uid();
$$;

create or replace function public.is_super_admin()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'super_admin');
$$;

-- true if the caller is super_admin, OR belongs to the given school
create or replace function public.same_school(target_school uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select public.is_super_admin() or public.auth_school_id() = target_school;
$$;

-- true if caller is super_admin, OR is management staff (admin/accountant/
-- front_office/librarian/transport_manager) of the given school
create or replace function public.is_school_management(target_school uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select public.is_super_admin() or (
    public.auth_school_id() = target_school
    and public.auth_role() in ('admin','accountant','front_office','librarian','transport_manager')
  );
$$;

-- true if caller is super_admin, OR is specifically the Admin/Principal of the given school
create or replace function public.is_admin_of(target_school uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select public.is_super_admin() or (public.auth_school_id() = target_school and public.auth_role() = 'admin');
$$;

-- true if caller is a teacher belonging to the given school
create or replace function public.is_teacher_of(target_school uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select public.auth_school_id() = target_school and public.auth_role() = 'teacher';
$$;

-- true if the caller (parent) is linked to the given student
create or replace function public.is_parent_of_student(target_student uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.parents_students ps
    where ps.student_id = target_student and ps.parent_profile_id = auth.uid()
  );
$$;

-- true if the caller (parent) has any child in the given section (for class-wide notes)
create or replace function public.is_parent_in_section(target_section uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.parents_students ps
    join public.students s on s.id = ps.student_id
    where s.section_id = target_section and ps.parent_profile_id = auth.uid()
  );
$$;

-- true if the caller IS the given student (Class 6+ students with their own login)
create or replace function public.is_self_student(target_student uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.students s
    where s.id = target_student and s.profile_id = auth.uid()
  );
$$;

-- ----------------------------------------------------------------------------
-- ENABLE RLS on every table
-- ----------------------------------------------------------------------------

alter table public.schools enable row level security;
alter table public.profiles enable row level security;
alter table public.classes enable row level security;
alter table public.sections enable row level security;
alter table public.subjects enable row level security;
alter table public.students enable row level security;
alter table public.parents_students enable row level security;
alter table public.teacher_subject_assignments enable row level security;
alter table public.timetable_slots enable row level security;
alter table public.substitutions enable row level security;
alter table public.attendance enable row level security;
alter table public.staff_attendance enable row level security;
alter table public.exams enable row level security;
alter table public.exam_schedule enable row level security;
alter table public.exam_marks enable row level security;
alter table public.board_exam_results enable row level security;
alter table public.competitive_exam_results enable row level security;
alter table public.fee_categories enable row level security;
alter table public.fee_structures enable row level security;
alter table public.student_fee_assignments enable row level security;
alter table public.fee_payments enable row level security;
alter table public.fee_waivers enable row level security;
alter table public.staff_salary_structures enable row level security;
alter table public.payroll_runs enable row level security;
alter table public.library_books enable row level security;
alter table public.library_issues enable row level security;
alter table public.transport_routes enable row level security;
alter table public.student_transport enable row level security;
alter table public.hostel_rooms enable row level security;
alter table public.hostel_allotments enable row level security;
alter table public.teacher_notes enable row level security;
alter table public.notifications enable row level security;
alter table public.notification_reads enable row level security;
alter table public.admission_enquiries enable row level security;
alter table public.audit_log enable row level security;

-- ----------------------------------------------------------------------------
-- SCHOOLS
-- ----------------------------------------------------------------------------

create policy schools_select on public.schools
for select using ( public.is_super_admin() or id = public.auth_school_id() );

create policy schools_insert on public.schools
for insert with check ( public.is_super_admin() );

create policy schools_update on public.schools
for update using ( public.is_super_admin() or public.is_admin_of(id) );

create policy schools_delete on public.schools
for delete using ( public.is_super_admin() );

-- ----------------------------------------------------------------------------
-- PROFILES
-- ----------------------------------------------------------------------------

create policy profiles_select on public.profiles
for select using (
  id = auth.uid()
  or public.is_super_admin()
  or public.same_school(school_id)
);

create policy profiles_insert on public.profiles
for insert with check ( public.is_super_admin() or public.is_admin_of(school_id) );

create policy profiles_update on public.profiles
for update using ( id = auth.uid() or public.is_super_admin() or public.is_admin_of(school_id) );

create policy profiles_delete on public.profiles
for delete using ( public.is_super_admin() or public.is_admin_of(school_id) );

-- ----------------------------------------------------------------------------
-- MASTER DATA: classes, sections, subjects
-- ----------------------------------------------------------------------------

create policy classes_select on public.classes for select using ( public.same_school(school_id) );
create policy classes_write  on public.classes for all using ( public.is_admin_of(school_id) ) with check ( public.is_admin_of(school_id) );

create policy sections_select on public.sections for select using ( public.same_school(school_id) );
create policy sections_write  on public.sections for all using ( public.is_admin_of(school_id) ) with check ( public.is_admin_of(school_id) );

create policy subjects_select on public.subjects for select using ( public.same_school(school_id) );
create policy subjects_write  on public.subjects for all using ( public.is_admin_of(school_id) ) with check ( public.is_admin_of(school_id) );

-- ----------------------------------------------------------------------------
-- STUDENTS
-- ----------------------------------------------------------------------------

create policy students_select on public.students
for select using (
  public.same_school(school_id)              -- any staff/teacher/parent/student in-school context handled below too
  or public.is_self_student(id)
  or public.is_parent_of_student(id)
);

create policy students_insert on public.students
for insert with check ( public.is_school_management(school_id) );

create policy students_update on public.students
for update using ( public.is_school_management(school_id) );

create policy students_delete on public.students
for delete using ( public.is_admin_of(school_id) );

-- ----------------------------------------------------------------------------
-- PARENTS <-> STUDENTS
-- ----------------------------------------------------------------------------

create policy parents_students_select on public.parents_students
for select using (
  parent_profile_id = auth.uid()
  or public.is_super_admin()
  or exists (
    select 1 from public.students s
    where s.id = parents_students.student_id and public.same_school(s.school_id)
  )
);

create policy parents_students_write on public.parents_students
for all using (
  exists (
    select 1 from public.students s
    where s.id = parents_students.student_id and public.is_school_management(s.school_id)
  )
)
with check (
  exists (
    select 1 from public.students s
    where s.id = parents_students.student_id and public.is_school_management(s.school_id)
  )
);

-- ----------------------------------------------------------------------------
-- TEACHER ASSIGNMENTS, TIMETABLE, SUBSTITUTIONS
-- ----------------------------------------------------------------------------

create policy teacher_assignments_select on public.teacher_subject_assignments
for select using ( public.same_school(school_id) );

create policy teacher_assignments_write on public.teacher_subject_assignments
for all using ( public.is_admin_of(school_id) ) with check ( public.is_admin_of(school_id) );

create policy timetable_select on public.timetable_slots
for select using ( public.same_school(school_id) );

create policy timetable_write on public.timetable_slots
for all using ( public.is_admin_of(school_id) ) with check ( public.is_admin_of(school_id) );

create policy substitutions_select on public.substitutions
for select using ( public.same_school(school_id) );

create policy substitutions_write on public.substitutions
for all using ( public.is_admin_of(school_id) ) with check ( public.is_admin_of(school_id) );

-- ----------------------------------------------------------------------------
-- ATTENDANCE
-- ----------------------------------------------------------------------------

create policy attendance_select on public.attendance
for select using (
  public.is_school_management(school_id)
  or public.is_teacher_of(school_id)
  or public.is_self_student(student_id)
  or public.is_parent_of_student(student_id)
);

create policy attendance_insert on public.attendance
for insert with check (
  public.is_school_management(school_id)
  or (public.is_teacher_of(school_id) and marked_by = auth.uid())
);

create policy attendance_update on public.attendance
for update using ( public.is_admin_of(school_id) or marked_by = auth.uid() );

create policy attendance_delete on public.attendance
for delete using ( public.is_admin_of(school_id) );

create policy staff_attendance_select on public.staff_attendance
for select using (
  public.is_school_management(school_id)
  or staff_profile_id = auth.uid()
);

create policy staff_attendance_write on public.staff_attendance
for all using (
  public.is_school_management(school_id) or staff_profile_id = auth.uid()
)
with check (
  public.is_school_management(school_id) or staff_profile_id = auth.uid()
);

-- ----------------------------------------------------------------------------
-- EXAMS, EXAM SCHEDULE (TIMETABLE), MARKS
-- ----------------------------------------------------------------------------

create policy exams_select on public.exams for select using ( public.same_school(school_id) );
create policy exams_write  on public.exams for all using ( public.is_admin_of(school_id) ) with check ( public.is_admin_of(school_id) );

create policy exam_schedule_select on public.exam_schedule
for select using (
  exists (select 1 from public.exams e where e.id = exam_schedule.exam_id and public.same_school(e.school_id))
);

create policy exam_schedule_write on public.exam_schedule
for all using (
  exists (select 1 from public.exams e where e.id = exam_schedule.exam_id and public.is_admin_of(e.school_id))
)
with check (
  exists (select 1 from public.exams e where e.id = exam_schedule.exam_id and public.is_admin_of(e.school_id))
);

create policy exam_marks_select on public.exam_marks
for select using (
  public.is_super_admin()
  or exists (
    select 1 from public.exam_schedule es join public.exams e on e.id = es.exam_id
    where es.id = exam_marks.exam_schedule_id and public.same_school(e.school_id)
  )
  or public.is_self_student(student_id)
  or public.is_parent_of_student(student_id)
);

create policy exam_marks_insert on public.exam_marks
for insert with check (
  exists (
    select 1 from public.exam_schedule es join public.exams e on e.id = es.exam_id
    where es.id = exam_marks.exam_schedule_id
      and e.marks_entry_open = true
      and (public.is_admin_of(e.school_id) or public.is_teacher_of(e.school_id))
  )
);

create policy exam_marks_update on public.exam_marks
for update using (
  entered_by = auth.uid()
  or exists (
    select 1 from public.exam_schedule es join public.exams e on e.id = es.exam_id
    where es.id = exam_marks.exam_schedule_id and public.is_admin_of(e.school_id)
  )
);

create policy exam_marks_delete on public.exam_marks
for delete using (
  exists (
    select 1 from public.exam_schedule es join public.exams e on e.id = es.exam_id
    where es.id = exam_marks.exam_schedule_id and public.is_admin_of(e.school_id)
  )
);

create policy board_results_select on public.board_exam_results
for select using (
  public.same_school(school_id) or public.is_self_student(student_id) or public.is_parent_of_student(student_id)
);
create policy board_results_write on public.board_exam_results
for all using ( public.is_admin_of(school_id) ) with check ( public.is_admin_of(school_id) );

create policy competitive_results_select on public.competitive_exam_results
for select using (
  public.same_school(school_id) or public.is_self_student(student_id) or public.is_parent_of_student(student_id)
);
create policy competitive_results_write on public.competitive_exam_results
for all using ( public.is_admin_of(school_id) ) with check ( public.is_admin_of(school_id) );

-- ----------------------------------------------------------------------------
-- FEES
-- ----------------------------------------------------------------------------

create policy fee_categories_select on public.fee_categories for select using ( public.same_school(school_id) );
create policy fee_categories_write  on public.fee_categories for all using ( public.is_school_management(school_id) ) with check ( public.is_school_management(school_id) );

create policy fee_structures_select on public.fee_structures for select using ( public.same_school(school_id) );
create policy fee_structures_write  on public.fee_structures for all using ( public.is_school_management(school_id) ) with check ( public.is_school_management(school_id) );

create policy student_fee_assignments_select on public.student_fee_assignments
for select using (
  public.is_school_management(school_id)
  or public.is_self_student(student_id)
  or public.is_parent_of_student(student_id)
);

create policy student_fee_assignments_write on public.student_fee_assignments
for all using ( public.is_school_management(school_id) ) with check ( public.is_school_management(school_id) );

create policy fee_payments_select on public.fee_payments
for select using (
  paid_by = auth.uid()
  or exists (
    select 1 from public.student_fee_assignments sfa
    where sfa.id = fee_payments.student_fee_assignment_id
      and (
        public.is_school_management(sfa.school_id)
        or public.is_self_student(sfa.student_id)
        or public.is_parent_of_student(sfa.student_id)
      )
  )
);

create policy fee_payments_insert on public.fee_payments
for insert with check (
  paid_by = auth.uid()
  or exists (
    select 1 from public.student_fee_assignments sfa
    where sfa.id = fee_payments.student_fee_assignment_id and public.is_school_management(sfa.school_id)
  )
);

create policy fee_payments_update on public.fee_payments
for update using (
  exists (
    select 1 from public.student_fee_assignments sfa
    where sfa.id = fee_payments.student_fee_assignment_id and public.is_school_management(sfa.school_id)
  )
);

create policy fee_waivers_all on public.fee_waivers
for all using (
  exists (
    select 1 from public.student_fee_assignments sfa
    where sfa.id = fee_waivers.student_fee_assignment_id and public.is_school_management(sfa.school_id)
  )
)
with check (
  exists (
    select 1 from public.student_fee_assignments sfa
    where sfa.id = fee_waivers.student_fee_assignment_id and public.is_school_management(sfa.school_id)
  )
);

-- ----------------------------------------------------------------------------
-- PAYROLL
-- ----------------------------------------------------------------------------

create policy salary_structures_select on public.staff_salary_structures
for select using ( public.is_school_management(school_id) or staff_profile_id = auth.uid() );

create policy salary_structures_write on public.staff_salary_structures
for all using ( public.is_admin_of(school_id) ) with check ( public.is_admin_of(school_id) );

create policy payroll_runs_select on public.payroll_runs
for select using ( public.is_school_management(school_id) or staff_profile_id = auth.uid() );

create policy payroll_runs_write on public.payroll_runs
for all using ( public.is_admin_of(school_id) ) with check ( public.is_admin_of(school_id) );

-- ----------------------------------------------------------------------------
-- LIBRARY
-- ----------------------------------------------------------------------------

create policy library_books_select on public.library_books for select using ( public.same_school(school_id) );
create policy library_books_write  on public.library_books for all using ( public.is_school_management(school_id) ) with check ( public.is_school_management(school_id) );

create policy library_issues_select on public.library_issues
for select using (
  public.is_school_management(school_id)
  or public.is_self_student(student_id)
  or public.is_parent_of_student(student_id)
);

create policy library_issues_write on public.library_issues
for all using ( public.is_school_management(school_id) ) with check ( public.is_school_management(school_id) );

-- ----------------------------------------------------------------------------
-- TRANSPORT
-- ----------------------------------------------------------------------------

create policy transport_routes_select on public.transport_routes for select using ( public.same_school(school_id) );
create policy transport_routes_write  on public.transport_routes for all using ( public.is_school_management(school_id) ) with check ( public.is_school_management(school_id) );

create policy student_transport_select on public.student_transport
for select using (
  public.is_school_management(school_id)
  or public.is_self_student(student_id)
  or public.is_parent_of_student(student_id)
);

create policy student_transport_write on public.student_transport
for all using ( public.is_school_management(school_id) ) with check ( public.is_school_management(school_id) );

-- ----------------------------------------------------------------------------
-- HOSTEL
-- ----------------------------------------------------------------------------

create policy hostel_rooms_select on public.hostel_rooms for select using ( public.same_school(school_id) );
create policy hostel_rooms_write  on public.hostel_rooms for all using ( public.is_admin_of(school_id) ) with check ( public.is_admin_of(school_id) );

create policy hostel_allotments_select on public.hostel_allotments
for select using (
  public.is_school_management(school_id)
  or public.is_self_student(student_id)
  or public.is_parent_of_student(student_id)
);

create policy hostel_allotments_write on public.hostel_allotments
for all using ( public.is_admin_of(school_id) ) with check ( public.is_admin_of(school_id) );

-- ----------------------------------------------------------------------------
-- TEACHER NOTES TO PARENTS
-- Enforced here at the DB level: a parent can ONLY ever see notes addressed
-- to their own linked student(s) or their child's section — never anyone else's.
-- ----------------------------------------------------------------------------

create policy teacher_notes_select on public.teacher_notes
for select using (
  teacher_profile_id = auth.uid()
  or public.is_admin_of(school_id)
  or (visibility = 'individual' and public.is_parent_of_student(student_id))
  or (visibility = 'class' and public.is_parent_in_section(section_id))
);

create policy teacher_notes_insert on public.teacher_notes
for insert with check ( public.is_teacher_of(school_id) and teacher_profile_id = auth.uid() );

create policy teacher_notes_update on public.teacher_notes
for update using ( teacher_profile_id = auth.uid() or public.is_admin_of(school_id) );

create policy teacher_notes_delete on public.teacher_notes
for delete using ( teacher_profile_id = auth.uid() or public.is_admin_of(school_id) );

-- ----------------------------------------------------------------------------
-- NOTIFICATIONS
-- ----------------------------------------------------------------------------

create policy notifications_select on public.notifications
for select using (
  school_id is null                      -- franchise-wide notice, visible to all authenticated users
  or public.same_school(school_id)
);

create policy notifications_insert on public.notifications
for insert with check (
  (school_id is null and public.is_super_admin())
  or public.is_school_management(school_id)
  or public.is_teacher_of(school_id)
);

create policy notification_reads_own on public.notification_reads
for all using ( profile_id = auth.uid() ) with check ( profile_id = auth.uid() );

-- ----------------------------------------------------------------------------
-- ADMISSION ENQUIRIES  (public form submits without auth; only staff can read)
-- ----------------------------------------------------------------------------

create policy admission_enquiries_public_insert on public.admission_enquiries
for insert to anon, authenticated
with check ( true );

create policy admission_enquiries_select on public.admission_enquiries
for select using (
  school_id is null and public.is_super_admin()
  or (school_id is not null and public.is_school_management(school_id))
);

create policy admission_enquiries_update on public.admission_enquiries
for update using (
  public.is_super_admin() or (school_id is not null and public.is_school_management(school_id))
);

-- ----------------------------------------------------------------------------
-- AUDIT LOG  (management/super_admin read-only visibility; writes happen
-- through security-definer trigger functions in application logic, not
-- direct client inserts)
-- ----------------------------------------------------------------------------

create policy audit_log_select on public.audit_log
for select using (
  public.is_super_admin() or (school_id is not null and public.is_admin_of(school_id))
);

-- ===== supabase/migrations/0003_academic_years.sql =====
-- ============================================================================
-- 0003_academic_years.sql
-- Academic Year Management
--
-- Fixed: the original version used a sub-query inside a CHECK constraint
-- (not allowed by Postgres) and a delete policy with two USING clauses
-- (syntax error), so it could never be applied. "Only one current year per
-- school" is now a partial unique index instead.
-- ============================================================================

create table if not exists public.academic_years (
  id              uuid primary key default gen_random_uuid(),
  school_id       uuid not null references public.schools(id) on delete cascade,
  name            text not null, -- e.g. '2025-2026'
  start_date      date not null,
  end_date        date not null,
  is_current      boolean not null default false,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint valid_date_range check (end_date >= start_date),
  constraint unique_school_name unique (school_id, name)
);

-- At most one current academic year per school.
create unique index if not exists idx_academic_years_one_current
  on public.academic_years (school_id) where is_current;

create trigger trg_academic_years_updated_at
before update on public.academic_years
for each row execute function public.set_updated_at();

alter table public.academic_years enable row level security;

create policy academic_years_select on public.academic_years
for select using ( public.same_school(school_id) );

create policy academic_years_insert on public.academic_years
for insert with check ( public.is_admin_of(school_id) );

create policy academic_years_update on public.academic_years
for update using ( public.is_admin_of(school_id) ) with check ( public.is_admin_of(school_id) );

-- The current academic year cannot be deleted; switch to another year first.
create policy academic_years_delete on public.academic_years
for delete using ( public.is_admin_of(school_id) and is_current = false );

-- Atomically switch the current academic year for a school.
create or replace function public.set_current_academic_year(target_year uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_school uuid;
begin
  select school_id into v_school from public.academic_years where id = target_year;
  if v_school is null then
    raise exception 'Academic year not found';
  end if;
  if not public.is_admin_of(v_school) then
    raise exception 'Not allowed';
  end if;
  update public.academic_years set is_current = false where school_id = v_school and is_current;
  update public.academic_years set is_current = true where id = target_year;
end;
$$;

-- ===== supabase/migrations/0004_erp_extensions.sql =====
-- ============================================================================
-- 0004_erp_extensions.sql
-- 1. Security fixes for the RLS rules in 0002
-- 2. Extra columns the ERP screens need (student guardian info, staff email)
-- 3. New modules: school calendar events, homework, leave requests
-- 4. Business-logic triggers and RPCs (fee status, receipts, library stock,
--    fee generation, payroll generation)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. HELPERS
-- ----------------------------------------------------------------------------

-- true if caller is super_admin, or any staff member (not student/parent) of the school
create or replace function public.is_staff_of(target_school uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select public.is_super_admin() or (
    public.auth_school_id() = target_school
    and public.auth_role() not in ('student', 'parent')
  );
$$;

-- true if the caller is a student (with login) in the given section
create or replace function public.is_student_in_section(target_section uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.students s
    where s.section_id = target_section and s.profile_id = auth.uid()
  );
$$;

-- ----------------------------------------------------------------------------
-- 2. EXTRA COLUMNS
-- ----------------------------------------------------------------------------

alter table public.profiles
  add column if not exists email text,
  add column if not exists designation text,
  add column if not exists joining_date date;

alter table public.students
  add column if not exists roll_no text,
  add column if not exists guardian_name text,
  add column if not exists guardian_phone text,
  add column if not exists address text,
  add column if not exists blood_group text;

-- Store the login email on the profile so staff lists can show it.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, school_id, role, full_name, phone, email, designation)
  values (
    new.id,
    nullif(new.raw_user_meta_data->>'school_id', '')::uuid,
    coalesce((new.raw_user_meta_data->>'role')::public.user_role, 'parent'),
    coalesce(new.raw_user_meta_data->>'full_name', 'Unnamed User'),
    new.raw_user_meta_data->>'phone',
    new.email,
    new.raw_user_meta_data->>'designation'
  );
  return new;
end;
$$;

-- Users may edit their own name/phone/avatar, but never their own role,
-- school or active flag. Only a school admin / super admin can change those.
create or replace function public.guard_profile_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    return new; -- service role / SQL editor
  end if;
  if (new.role is distinct from old.role
      or new.school_id is distinct from old.school_id
      or new.is_active is distinct from old.is_active)
     and not (public.is_super_admin() or (public.is_admin_of(old.school_id) and new.role <> 'super_admin' and old.id <> auth.uid()))
  then
    raise exception 'You are not allowed to change role, school or status of this profile';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_profiles_guard on public.profiles;
create trigger trg_profiles_guard
before update on public.profiles
for each row execute function public.guard_profile_update();

-- ----------------------------------------------------------------------------
-- 3. RLS FIXES
-- ----------------------------------------------------------------------------

-- PROFILES: students/parents previously could read every profile in the
-- school (names + phone numbers of all other parents). Now they only see
-- themselves and staff members.
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles
for select using (
  id = auth.uid()
  or public.is_staff_of(school_id)
  or (public.same_school(school_id) and role not in ('student', 'parent'))
);

-- STUDENTS: previously every parent/student could list every student.
drop policy if exists students_select on public.students;
create policy students_select on public.students
for select using (
  public.is_staff_of(school_id)
  or public.is_self_student(id)
  or public.is_parent_of_student(id)
);

drop policy if exists parents_students_select on public.parents_students;
create policy parents_students_select on public.parents_students
for select using (
  parent_profile_id = auth.uid()
  or public.is_super_admin()
  or exists (
    select 1 from public.students s
    where s.id = parents_students.student_id
      and (public.is_staff_of(s.school_id) or s.profile_id = auth.uid())
  )
);

-- EXAM MARKS: previously any student could read every student's marks.
-- Students/parents now only see their own marks, and only once the exam's
-- results have been published by the school.
alter table public.exams add column if not exists results_published boolean not null default false;

drop policy if exists exam_marks_select on public.exam_marks;
create policy exam_marks_select on public.exam_marks
for select using (
  (
    (public.is_self_student(student_id) or public.is_parent_of_student(student_id))
    and exists (
      select 1 from public.exam_schedule es join public.exams e on e.id = es.exam_id
      where es.id = exam_marks.exam_schedule_id and e.results_published
    )
  )
  or exists (
    select 1 from public.exam_schedule es join public.exams e on e.id = es.exam_id
    where es.id = exam_marks.exam_schedule_id and public.is_staff_of(e.school_id)
  )
);

-- Teachers can correct marks entered by someone else while entry is open.
drop policy if exists exam_marks_update on public.exam_marks;
create policy exam_marks_update on public.exam_marks
for update using (
  exists (
    select 1 from public.exam_schedule es join public.exams e on e.id = es.exam_id
    where es.id = exam_marks.exam_schedule_id
      and (public.is_admin_of(e.school_id) or (public.is_teacher_of(e.school_id) and e.marks_entry_open))
  )
);

drop policy if exists board_results_select on public.board_exam_results;
create policy board_results_select on public.board_exam_results
for select using (
  public.is_staff_of(school_id) or public.is_self_student(student_id) or public.is_parent_of_student(student_id)
);

drop policy if exists competitive_results_select on public.competitive_exam_results;
create policy competitive_results_select on public.competitive_exam_results
for select using (
  public.is_staff_of(school_id) or public.is_self_student(student_id) or public.is_parent_of_student(student_id)
);

-- FEE PAYMENTS: previously ANY logged-in user could insert a "payment"
-- (paid_by = self) and mark a fee as paid. Only fee staff may record payments;
-- online payments must go through a verified server-side gateway callback.
drop policy if exists fee_payments_insert on public.fee_payments;
create policy fee_payments_insert on public.fee_payments
for insert with check (
  exists (
    select 1 from public.student_fee_assignments sfa
    where sfa.id = fee_payments.student_fee_assignment_id and public.is_school_management(sfa.school_id)
  )
);

-- ATTENDANCE: teachers can re-mark (upsert) attendance for their school.
drop policy if exists attendance_update on public.attendance;
create policy attendance_update on public.attendance
for update using ( public.is_school_management(school_id) or public.is_teacher_of(school_id) )
with check ( public.is_school_management(school_id) or (public.is_teacher_of(school_id) and marked_by = auth.uid()) );

-- STAFF ATTENDANCE: staff could previously mark themselves present.
drop policy if exists staff_attendance_write on public.staff_attendance;
create policy staff_attendance_write on public.staff_attendance
for all using ( public.is_school_management(school_id) ) with check ( public.is_school_management(school_id) );

-- NOTIFICATIONS: respect the target role / class / section.
drop policy if exists notifications_select on public.notifications;
create policy notifications_select on public.notifications
for select using (
  public.is_super_admin()
  or (school_id is not null and public.is_staff_of(school_id))
  or (
    (school_id is null or public.same_school(school_id))
    and (target_role is null or target_role = public.auth_role())
    and (
      target_class_id is null
      or exists (
        select 1 from public.students s
        left join public.parents_students ps on ps.student_id = s.id
        where s.class_id = notifications.target_class_id
          and (target_section_id is null or s.section_id = notifications.target_section_id)
          and (s.profile_id = auth.uid() or ps.parent_profile_id = auth.uid())
      )
    )
  )
);

drop policy if exists notifications_delete on public.notifications;
create policy notifications_delete on public.notifications
for delete using ( created_by = auth.uid() or public.is_super_admin() or (school_id is not null and public.is_admin_of(school_id)) );

drop policy if exists admission_enquiries_delete on public.admission_enquiries;
create policy admission_enquiries_delete on public.admission_enquiries
for delete using ( public.is_super_admin() or (school_id is not null and public.is_admin_of(school_id)) );

-- Public enquiry form must be able to list schools by name/state (no other data).
drop policy if exists schools_public_select on public.schools;
create policy schools_public_select on public.schools
for select to anon using ( is_active );

-- ----------------------------------------------------------------------------
-- 4. NEW TABLES
-- ----------------------------------------------------------------------------

create table if not exists public.school_events (
  id            uuid primary key default gen_random_uuid(),
  school_id     uuid not null references public.schools(id) on delete cascade,
  title         text not null,
  description   text,
  event_type    text not null default 'event' check (event_type in ('holiday','exam','event','meeting','other')),
  start_date    date not null,
  end_date      date,
  created_by    uuid references public.profiles(id),
  created_at    timestamptz not null default now(),
  check (end_date is null or end_date >= start_date)
);
create index if not exists idx_school_events_school_date on public.school_events (school_id, start_date);

alter table public.school_events enable row level security;
create policy school_events_select on public.school_events for select using ( public.same_school(school_id) );
create policy school_events_write on public.school_events for all
  using ( public.is_school_management(school_id) ) with check ( public.is_school_management(school_id) );

create table if not exists public.homework (
  id                  uuid primary key default gen_random_uuid(),
  school_id           uuid not null references public.schools(id) on delete cascade,
  class_id            uuid not null references public.classes(id) on delete cascade,
  section_id          uuid not null references public.sections(id) on delete cascade,
  subject_id          uuid references public.subjects(id) on delete set null,
  teacher_profile_id  uuid not null references public.profiles(id),
  title               text not null,
  description         text,
  due_date            date,
  created_at          timestamptz not null default now()
);
create index if not exists idx_homework_section on public.homework (section_id, created_at desc);

alter table public.homework enable row level security;
create policy homework_select on public.homework for select using (
  public.is_staff_of(school_id)
  or public.is_student_in_section(section_id)
  or public.is_parent_in_section(section_id)
);
create policy homework_insert on public.homework for insert with check (
  public.is_admin_of(school_id) or (public.is_teacher_of(school_id) and teacher_profile_id = auth.uid())
);
create policy homework_update on public.homework for update using (
  public.is_admin_of(school_id) or teacher_profile_id = auth.uid()
);
create policy homework_delete on public.homework for delete using (
  public.is_admin_of(school_id) or teacher_profile_id = auth.uid()
);

create table if not exists public.leave_requests (
  id                    uuid primary key default gen_random_uuid(),
  school_id             uuid not null references public.schools(id) on delete cascade,
  requester_profile_id  uuid not null references public.profiles(id) on delete cascade,
  student_id            uuid references public.students(id) on delete cascade, -- null = staff leave
  from_date             date not null,
  to_date               date not null,
  reason                text not null,
  status                text not null default 'pending' check (status in ('pending','approved','rejected')),
  reviewed_by           uuid references public.profiles(id),
  reviewed_at           timestamptz,
  created_at            timestamptz not null default now(),
  check (to_date >= from_date)
);
create index if not exists idx_leave_requests_school on public.leave_requests (school_id, status);

alter table public.leave_requests enable row level security;
create policy leave_requests_select on public.leave_requests for select using (
  requester_profile_id = auth.uid()
  or public.is_staff_of(school_id) and (student_id is not null or public.is_school_management(school_id))
  or (student_id is not null and public.is_parent_of_student(student_id))
);
create policy leave_requests_insert on public.leave_requests for insert with check (
  requester_profile_id = auth.uid()
  and public.same_school(school_id)
  and status = 'pending'
  and (
    student_id is null
    or public.is_parent_of_student(student_id)
    or public.is_self_student(student_id)
  )
);
-- Reviewers: management for everything, teachers for student leave.
create policy leave_requests_review on public.leave_requests for update using (
  public.is_school_management(school_id)
  or (student_id is not null and public.is_teacher_of(school_id))
);
create policy leave_requests_delete on public.leave_requests for delete using (
  (requester_profile_id = auth.uid() and status = 'pending') or public.is_admin_of(school_id)
);

-- ----------------------------------------------------------------------------
-- 5. BUSINESS LOGIC
-- ----------------------------------------------------------------------------

-- 5a. Fee assignment status follows payments + waivers automatically.
create or replace function public.recompute_fee_status(p_assignment uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_due numeric;
  v_due_date date;
  v_paid numeric;
  v_waived numeric;
  v_status public.fee_status;
begin
  select amount_due, due_date into v_due, v_due_date from public.student_fee_assignments where id = p_assignment;
  if v_due is null then return; end if;

  select coalesce(sum(amount_paid), 0) into v_paid
    from public.fee_payments where student_fee_assignment_id = p_assignment and status = 'success';
  select coalesce(sum(waived_amount), 0) into v_waived
    from public.fee_waivers where student_fee_assignment_id = p_assignment;

  if v_waived >= v_due then
    v_status := 'waived';
  elsif v_paid + v_waived >= v_due then
    v_status := 'paid';
  elsif v_paid > 0 then
    v_status := 'partial';
  elsif v_due_date < current_date then
    v_status := 'overdue';
  else
    v_status := 'pending';
  end if;

  update public.student_fee_assignments set status = v_status where id = p_assignment and status <> 'refunded';
end;
$$;

create or replace function public.trg_fee_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.recompute_fee_status(coalesce(new.student_fee_assignment_id, old.student_fee_assignment_id));
  return coalesce(new, old);
end;
$$;

drop trigger if exists trg_fee_payments_status on public.fee_payments;
create trigger trg_fee_payments_status
after insert or update or delete on public.fee_payments
for each row execute function public.trg_fee_change();

drop trigger if exists trg_fee_waivers_status on public.fee_waivers;
create trigger trg_fee_waivers_status
after insert or update or delete on public.fee_waivers
for each row execute function public.trg_fee_change();

-- 5b. Auto receipt numbers.
create sequence if not exists public.fee_receipt_seq;

create or replace function public.trg_fee_receipt_no()
returns trigger
language plpgsql
as $$
begin
  if new.receipt_no is null or new.receipt_no = '' then
    new.receipt_no := 'RCP-' || to_char(now(), 'YYYYMM') || '-' || lpad(nextval('public.fee_receipt_seq')::text, 6, '0');
  end if;
  return new;
end;
$$;

drop trigger if exists trg_fee_payments_receipt on public.fee_payments;
create trigger trg_fee_payments_receipt
before insert on public.fee_payments
for each row execute function public.trg_fee_receipt_no();

-- 5c. Library stock follows issues/returns.
create or replace function public.trg_library_stock()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' and new.return_date is null then
    update public.library_books set available_copies = available_copies - 1
      where id = new.book_id and available_copies > 0;
    if not found then
      raise exception 'No copies of this book are available';
    end if;
  elsif tg_op = 'UPDATE' and old.return_date is null and new.return_date is not null then
    update public.library_books set available_copies = least(available_copies + 1, total_copies) where id = new.book_id;
  elsif tg_op = 'DELETE' and old.return_date is null then
    update public.library_books set available_copies = least(available_copies + 1, total_copies) where id = old.book_id;
  end if;
  return coalesce(new, old);
end;
$$;

drop trigger if exists trg_library_issues_stock on public.library_issues;
create trigger trg_library_issues_stock
after insert or update or delete on public.library_issues
for each row execute function public.trg_library_stock();

-- 5d. Generate per-student fee line items from a fee structure.
--     monthly -> 12 instalments, quarterly -> 4, annual/one_time -> 1.
create or replace function public.generate_fee_assignments(p_structure uuid, p_start date default null)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  fs record;
  v_start date;
  v_count int := 0;
  v_n int;
  v_step interval;
  i int;
  st record;
  v_due date;
begin
  select * into fs from public.fee_structures where id = p_structure;
  if fs.id is null then raise exception 'Fee structure not found'; end if;
  if not public.is_school_management(fs.school_id) then raise exception 'Not allowed'; end if;

  v_start := coalesce(
    p_start,
    (select start_date from public.academic_years where school_id = fs.school_id and name = fs.academic_year limit 1),
    (select academic_year_start from public.schools where id = fs.school_id)
  );
  v_start := date_trunc('month', v_start)::date;

  case fs.frequency
    when 'monthly' then v_n := 12; v_step := interval '1 month';
    when 'quarterly' then v_n := 4; v_step := interval '3 months';
    else v_n := 1; v_step := interval '0';
  end case;

  for st in
    select id from public.students where school_id = fs.school_id and class_id = fs.class_id and is_active
  loop
    if exists (select 1 from public.student_fee_assignments where student_id = st.id and fee_structure_id = fs.id) then
      continue;
    end if;
    for i in 0 .. v_n - 1 loop
      v_due := (v_start + (v_step * i))::date + (coalesce(fs.due_day, 10) - 1);
      insert into public.student_fee_assignments (school_id, student_id, fee_structure_id, amount_due, due_date, academic_year)
      values (fs.school_id, st.id, fs.id, fs.amount, v_due, fs.academic_year);
      v_count := v_count + 1;
    end loop;
  end loop;

  return v_count;
end;
$$;

-- 5e. Generate draft payroll runs for a month from salary structures + substitutions.
create or replace function public.generate_payroll(p_school uuid, p_month date)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_month date := date_trunc('month', p_month)::date;
  v_count int := 0;
  s record;
  v_extra numeric;
  v_run uuid;
begin
  if not public.is_admin_of(p_school) then raise exception 'Not allowed'; end if;

  for s in
    select distinct on (staff_profile_id) *
    from public.staff_salary_structures
    where school_id = p_school and effective_from <= (v_month + interval '1 month' - interval '1 day')
    order by staff_profile_id, effective_from desc
  loop
    if exists (select 1 from public.payroll_runs where staff_profile_id = s.staff_profile_id and month = v_month) then
      continue;
    end if;

    select coalesce(sum(extra_pay_amount), 0) into v_extra
    from public.substitutions
    where substitute_teacher_id = s.staff_profile_id
      and payroll_run_id is null
      and date >= v_month and date < v_month + interval '1 month';

    insert into public.payroll_runs (school_id, staff_profile_id, month, base_pay, extra_pay, deductions)
    values (p_school, s.staff_profile_id, v_month, s.base_pay + s.allowances, v_extra, s.deductions)
    returning id into v_run;

    update public.substitutions set payroll_run_id = v_run
    where substitute_teacher_id = s.staff_profile_id
      and payroll_run_id is null
      and date >= v_month and date < v_month + interval '1 month';

    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$$;

-- 5f. Mark overdue fees (can be scheduled with pg_cron, or called from the app).
create or replace function public.refresh_overdue_fees(p_school uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare v_count int;
begin
  if not public.is_school_management(p_school) then raise exception 'Not allowed'; end if;
  update public.student_fee_assignments
     set status = 'overdue'
   where school_id = p_school and status = 'pending' and due_date < current_date;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- ----------------------------------------------------------------------------
-- 6. INDEXES for common screens
-- ----------------------------------------------------------------------------
create index if not exists idx_sfa_student on public.student_fee_assignments (student_id);
create index if not exists idx_sfa_school_status on public.student_fee_assignments (school_id, status);
create index if not exists idx_fee_payments_assignment on public.fee_payments (student_fee_assignment_id);
create index if not exists idx_exam_marks_student on public.exam_marks (student_id);
create index if not exists idx_notifications_school on public.notifications (school_id, created_at desc);
create index if not exists idx_attendance_student on public.attendance (student_id, date);
create index if not exists idx_timetable_teacher on public.timetable_slots (teacher_profile_id);

-- ----------------------------------------------------------------------------
-- 7. FRANCHISE OVERVIEW (super admin dashboard / reports)
-- ----------------------------------------------------------------------------
create or replace function public.franchise_overview()
returns table (
  school_id uuid,
  school_name text,
  state text,
  board_type public.board_type,
  is_active boolean,
  students bigint,
  staff bigint,
  teachers bigint,
  new_enquiries bigint,
  collected_this_month numeric,
  collected_total numeric,
  outstanding numeric,
  attendance_rate_30d numeric
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_super_admin() then
    raise exception 'Not allowed';
  end if;

  return query
  select
    s.id,
    s.name,
    s.state,
    s.board_type,
    s.is_active,
    (select count(*) from public.students st where st.school_id = s.id and st.is_active),
    (select count(*) from public.profiles p where p.school_id = s.id and p.role not in ('student','parent') and p.is_active),
    (select count(*) from public.profiles p where p.school_id = s.id and p.role = 'teacher' and p.is_active),
    (select count(*) from public.admission_enquiries e where e.school_id = s.id and e.status = 'new'),
    coalesce((select sum(fp.amount_paid) from public.fee_payments fp join public.student_fee_assignments a on a.id = fp.student_fee_assignment_id
              where a.school_id = s.id and fp.status = 'success' and fp.paid_at >= date_trunc('month', now())), 0),
    coalesce((select sum(fp.amount_paid) from public.fee_payments fp join public.student_fee_assignments a on a.id = fp.student_fee_assignment_id
              where a.school_id = s.id and fp.status = 'success'), 0),
    coalesce((select sum(greatest(a.amount_due
                 - coalesce((select sum(fp.amount_paid) from public.fee_payments fp where fp.student_fee_assignment_id = a.id and fp.status = 'success'), 0)
                 - coalesce((select sum(w.waived_amount) from public.fee_waivers w where w.student_fee_assignment_id = a.id), 0), 0))
              from public.student_fee_assignments a
              where a.school_id = s.id and a.status in ('pending','partial','overdue') and a.due_date <= current_date), 0),
    (select round(100.0 * count(*) filter (where at.status in ('present','late','half_day')) / nullif(count(*), 0), 1)
       from public.attendance at where at.school_id = s.id and at.period_number is null and at.date >= current_date - 30)
  from public.schools s
  order by s.name;
end;
$$;

-- Creating a school also creates its standard classes and current academic year.
create or replace function public.trg_school_defaults()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.create_default_classes(new.id);
  insert into public.academic_years (school_id, name, start_date, end_date, is_current)
  values (new.id, extract(year from new.academic_year_start)::text || '-' || extract(year from new.academic_year_end)::text,
          new.academic_year_start, new.academic_year_end, true)
  on conflict do nothing;
  return new;
end;
$$;

drop trigger if exists trg_schools_defaults on public.schools;
create trigger trg_schools_defaults
after insert on public.schools
for each row execute function public.trg_school_defaults();

