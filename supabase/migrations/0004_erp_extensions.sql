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
