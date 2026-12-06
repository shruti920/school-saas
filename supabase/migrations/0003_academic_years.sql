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
