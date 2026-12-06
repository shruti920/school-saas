# SchoolSaaS — multi-school ERP

A school ERP for a franchise of schools (one campus per state), built on **Next.js 16** and **Supabase**.
It has a public website plus five portals that all sign in at `/login`:

| Portal | Path | Who | What they can do |
| --- | --- | --- | --- |
| Super admin | `/super-admin` | Franchise owner | Add schools, create school admins, see enquiries from every campus, franchise-wide notices and reports |
| School admin | `/school-admin` | Principal / admin and office staff | Students, admissions, staff and logins, classes and subjects, timetable, attendance, exams and report cards, fees and receipts, payroll, library, transport, hostel, notices, calendar, homework, leave, settings |
| Teacher | `/teacher` | Teachers | Their timetable, mark attendance, enter marks, homework, notes to parents, student lists, leave approvals |
| Student | `/student` | Students | Timetable, attendance, homework, results, fees and receipts, library, calendar, notices |
| Parent | `/parent` | Parents | Everything the student sees, for each of their children, plus teacher notes and leave requests |

Office staff roles (accountant, front office, librarian, transport manager) use the school admin portal and only see the sections for their job.

## Setup

### 1. Create a Supabase project

Create a new project at [supabase.com](https://supabase.com). From **Project Settings → API** copy the project URL, the `anon` key and the `service_role` key.

### 2. Environment variables

Create `.env` in the project root (it is gitignored):

```
NEXT_PUBLIC_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
```

The service role key is only used on the server (`/api/admin/users`, which creates logins) and by the seed script. Never expose it in client code.

### 3. Run the database migrations

In the Supabase **SQL editor**, run these files **in order**:

1. `supabase/migrations/0001_initial_schema.sql`
2. `supabase/migrations/0002_rls_policies.sql`
3. `supabase/migrations/0003_academic_years.sql`
4. `supabase/migrations/0004_erp_extensions.sql`

(Or with the Supabase CLI: `supabase link` then `supabase db push`.)

### 4. Load demo data (optional, recommended)

```
npm install
node scripts/seed-demo.mjs
```

This creates a demo school with classes, ~130 students, a timetable, attendance, fees and payments, exams and marks, library, transport, hostel, notices, homework and payroll, plus a login for every role.
All demo logins use the password `Demo@12345`:

| Role | Email |
| --- | --- |
| Super admin | `superadmin@demo.schoolsaas.test` |
| School admin | `admin@demo.schoolsaas.test` |
| Teacher | `teacher1@demo.schoolsaas.test` (up to `teacher6`) |
| Accountant | `accountant@demo.schoolsaas.test` |
| Front office | `frontoffice@demo.schoolsaas.test` |
| Librarian | `librarian@demo.schoolsaas.test` |
| Transport | `transport@demo.schoolsaas.test` |
| Student | `student@demo.schoolsaas.test` |
| Parent (2 children) | `parent@demo.schoolsaas.test` |

Change or delete these accounts before going live.

To start without demo data, create your first super admin in **Supabase → Authentication → Users**, then in the SQL editor set its role:

```sql
update public.profiles set role = 'super_admin' where email = 'you@example.com';
```

Sign in, add a school and create its admin from the super admin portal; the admin then creates staff, student and parent logins.

### 5. Run

```
npm run dev      # http://localhost:3000
npm run build    # production build
npm run lint
```

## Notes

- Security is enforced in the database with row-level security, so each school only sees its own data, parents only see their own children, and results are visible to families only after the school publishes them.
- Fees are recorded by the school office (cash, UPI, cheque, bank transfer, card) and receipts are numbered automatically. Online payment by parents is not built in yet.
- Next.js 16 uses `src/proxy.js` instead of `middleware.js` to protect portal routes.
