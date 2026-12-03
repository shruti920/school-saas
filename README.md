# School SaaS — School Administration Platform

A role-oriented school management application built with Next.js and Supabase, designed to organize school operations and academic data.

![Next.js](https://img.shields.io/badge/Next.js-18181B?style=flat-square&logo=nextdotjs&logoColor=white) ![Supabase](https://img.shields.io/badge/Supabase-15803D?style=flat-square&logo=supabase&logoColor=white) ![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=flat-square&logo=postgresql&logoColor=white)

## Scope and development status

The codebase separates authentication, school administration and super-administration. The project's [development progress](PROGRESS.md) documents work on school profiles, academic years, classes, sections, subjects, timetables, library and transport management. This is an evolving project; consult that file for module-level implementation status.

## Architecture

```mermaid
flowchart LR
    A["Next.js application"] --> B["Authentication"]
    B --> C["School admin"]
    B --> D["Super admin"]
    C --> E["Supabase services"]
    D --> E
    E --> F[("PostgreSQL")]
```

## Repository map

| Path | Responsibility |
| --- | --- |
| [src/app](src/app) | Application pages and route groups |
| [src/features/auth](src/features/auth) | Authentication features |
| [src/features/school-admin](src/features/school-admin) | School operations |
| [src/features/super-admin](src/features/super-admin) | Platform administration |
| [src/lib](src/lib) | Supabase and shared utilities |
| [supabase/migrations](supabase/migrations) | Database migrations |
| [PROGRESS.md](PROGRESS.md) | Module implementation notes |

## Local development

```bash
git clone https://github.com/shruti920/school-saas.git
cd school-saas
npm ci
npm run dev
```

Configure a development Supabase project and the environment variables expected by the Supabase clients under `src/lib`. Review the migrations and seed data before applying them to a development database. Never apply unreviewed migrations to a production school database.

Open http://localhost:3000. Run `npm run lint` and `npm run build` for local checks.

## Data privacy

Use synthetic student records for demos and verify role-based authorization and database policies before deploying with real school data.
