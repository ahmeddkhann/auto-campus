# Auto Campus — Progress Tracker

> Last updated: Dec 20, 2026

---

## Current Status

| Phase | Name                     | Status         | Progress |
| ----- | ------------------------ | -------------- | -------- |
| 1     | Foundation & Database    | ✅ Complete    | 100%     |
| 2     | Authentication           | ✅ Complete    | 100%     |
| 3     | Admin Panel              | ✅ Complete    | 100%     |
| 4     | Teacher Panel            | ✅ Complete    | 100%     |
| 5     | Admission System         | ✅ Complete    | 100%     |
| 6     | Customizable Website     | ✅ Complete    | 100%     |
| 7     | AI Integration           | ✅ Built, to be tried live | 100% |
| 8     | School documents for the AI | ✅ Built, to be tried live | 100% |
| 9     | AI chat for teachers     | ✅ Built, to be tried live | 100% |

**Overall Progress**: ~95% — Phases 1 to 9 built. Remaining: trying the AI features live (provider key, WhatsApp number, n8n, school documents on Vercel).

---

## Changelog

### Dec 21, 2026
- ✅ Groq added as a sixth AI provider; `migrations.sql` must be run again on databases made before this, or its key cannot be saved
- ✅ Switching AI on also ticks the admin and parent chat; the chat button is now on the sign-in pages too, so every screen has it
- ✅ The Filter buttons are gone: filters apply as soon as something is picked or typed (`components/ui/filter-form.tsx`)

### Dec 20, 2026
- ✅ All database files are now one: `supabase_migration/migrations.sql`. It is safe to run again and adds only what is missing. The older names below are part of it
- ✅ Made-up data for trying the app: `supabase_migration/dummy_data.sql` adds it and `remove_dummy_data.sql` takes it out. Both were tested on a local copy of the database, not on the live project.
- ⏳ Checked on the live project: the parts for fee reminders (`student_fees.reminded_at`) and for switching people off and deleting (`profiles.is_active`, `delete_teacher`, `delete_student`) are missing. Running `migrations.sql` once adds them
- ✅ Phase 9: "Ask AI" in the teacher panel, on whenever the school uses AI. It looks things up in the teacher's own classes, prepares changes for Confirm and writes papers ([`phase9_plan.md`](./phase9_plan.md)). Needs `supabase_migration/phase9_teacher_chat.sql`
- ✅ Teacher → My documents: a teacher's own PDFs (20 MB each teacher), used only in that teacher's chat
- ✅ Fixed: marks of a test or exam could be saved for a student of another section, by somebody who knew the student's internal id
- ✅ Students list: tick students and give them subjects, or take them away. Subjects given by hand now stay when the student is edited or the section's subjects are saved; moving to another section replaces them
- ✅ Lists of students, teachers, admins, support staff and admissions are sorted by clicking a column
- ✅ Breadcrumbs above every page, and pop-up messages after saving and deleting
- ✅ Notifications bell: waiting admissions, AI requests and unreadable documents for admins; tests and today's attendance for teachers. Nothing is stored
- ✅ Deleting a teacher or student is one step in the database: when it is refused, no subject or section link is lost
- ✅ Admin dashboard: waiting admissions, recent activity and quick actions
- ✅ Teachers and other admins can be switched off and on again without deleting them. They are stopped at once, also in an open page. Not offered to the AI
- ✅ Admission form: documents go straight from the browser to the storage, up to 10 MB each (was 5 MB, and more than 4.5 MB in total would fail on Vercel). Files of forms never sent are deleted after a day. `supabase_migration/close_admission_folder.sql` removes the old rule that let anyone add files without the form
- ✅ Website images: 4 MB at most (was 5 MB), because Vercel refuses requests above 4.5 MB
- ✅ Phase 8: Admin → AI → Documents. PDFs marked Public or Admin only, read by a free model inside the app, searched by the parent chat, WhatsApp and the admin chat; only changed pieces are processed; retries and a daily check ([`phase8_plan.md`](./phase8_plan.md)). Needs `supabase_migration/phase8_documents.sql` and `CRON_SECRET`
- ✅ Teachers' study material goes straight from the browser to the storage, because Vercel refuses requests above 4.5 MB
- ✅ `/signup` only works while there is no admin; later admins are added under Admin → Admins
- ✅ Website: every home page section can be edited, hidden, moved and added in `/admin/website`, and is saved in `site_settings`; public pages, admission form and parent chat in English and Urdu; a click in the preview opens that part
- ✅ Raw database and form errors replaced by plain messages; simpler wording in all panels; Delete asks first and says why it was refused; forms keep what was typed when a save is refused
- ✅ Changes asked for by n8n wait 24 hours and the admin is emailed

### Dec 19, 2026
- ✅ Phase 7 decisions approved
- ✅ Phase 7 step 1: the work of every admin and teacher action moved from the form handlers into shared functions (`lib/services/`), which the AI tools will also use; no visible change; automated tests for each area
- ✅ `supabase_migration/phase7_ai.sql` run on the live project and checked
- ✅ Phase 7 step 2: Admin → AI with the switches, five providers with three models each, encrypted API keys that are tried before saving, limits and estimated cost; needs `AI_KEYS_SECRET` on the server
- ✅ Phase 7 steps 9 and 10: WhatsApp messages and approved tools through n8n, with a key made in AI settings, a workflow to import and setup notes ([`n8n/setup.md`](./n8n/setup.md)); final checks and docs
- ✅ Phase 7 step 8: "Ask us" chat on the public website: school questions for everyone, a child's results and attendance after a code sent to the confirmed guardian email; read-only, one student per check
- ✅ Phase 7 step 7: "Ask AI" chat in the admin panel with previews and Confirm; fee reminder emails, class filter for fee generation, guardian contacts (needs `supabase_migration/phase7_fee_reminders.sql`)
- ✅ Phase 7 step 6: Admissions → Review with AI compares waiting applications with the admin's rules and suggests a section and roll number; nothing is saved before Confirm; classes have ages and sections have places
- ✅ Phase 7 step 5: Teacher → Papers writes a test for a class, for weak students or from a PDF, picture or text file; the teacher edits it, prints the paper and answer key, and can save it as a test; tests have an optional topic
- ✅ Phase 7 step 4: Admin → Reports with a financial report (tables, charts, optional AI summary) and lists made from a typed request; both can be saved as PDF; lists longer than 1,000 rows are now complete everywhere
- ✅ Phase 7 step 3: one list of tools on top of the shared functions, an MCP server for our chats and n8n, preview and Confirm for every change, an action log, and labels instead of personal details for the AI

### Dec 16, 2026
- ✅ Phase 7 planned in [`phase7_plan.md`](./phase7_plan.md); shared functions for screens and AI tools (MCP), five AI providers chosen in the admin panel, WhatsApp through n8n
- ✅ Phase 6 step 2: the public pages use the saved primary, secondary and accent colours (`lib/utils/site-theme.ts`); only `#rrggbb` is accepted; text and button colours adjust so any palette stays readable in light and dark mode
- ✅ Phase 6 step 3: `/admin/website` replaces `/admin/settings` (old address redirects); logo and main image upload to `school-assets`, replaced images are deleted after saving; editable intro text and social links
- ✅ Phase 6 step 4: up to 10 custom home page sections (add, reorder, remove) and on/off switches for Features, Made for everyone and the Admissions band
- ✅ Phase 6 step 5: live preview beside the form (Edit/Preview tabs on small screens), laptop/phone widths, Home/About pages, unsaved-changes warning
- ✅ Phase 6 step 6: automated tests (`npm test`) for colours, text contrast, saved data and image rules; "page not found" and error pages for the public site, admin and teacher panels; only admins can save or upload (checked as teacher and signed out)
- ✅ Saving, uploading and the public site updating at once tested in a browser against a fake Supabase server
- ⏳ First save and image upload on the live Supabase project still to be tried while signed in
- ✅ Accent colour kept as the saved `#a0240e`
- ✅ Fixed the hidden hero glow and the dark-mode date picker icon on the public pages

### Dec 15, 2026
- ✅ Phase 6 planned in [`phase6_plan.md`](./phase6_plan.md)
- ✅ Phase 6 step 1: home, about and admission moved to `app/(public)/` with a shared navbar and footer; name, logo, tagline, about text, contact details and page titles come from `site_settings` (cached, cleared when an admin saves)
- ✅ Saved site settings reset to "Autocampus", `#1a56db`, `#7e3af2` (were "Auto Campus", `#1d283f`, `#878093`)
- ✅ Docs synced with the code: Phase 3 checklist ticked (all modules were already built), Phase 5 checklist reflects what exists, unbuilt deliverables unticked in `plan.md`
- ✅ Phase 7 now points to `AI_Features.md` (agentic AI scope from Dec 3) instead of the old chatbot + content recommendations plan
- ✅ Fixed lint error in admin sidebar (state was reset inside an effect)
- ✅ Removed unused root `globals.css` (duplicate of `app/globals.css`)
- ✅ Admission document upload: server action checks count, size, type and file content, uploads to `documents/admissions/{admission_id}/`, stores references in `admissions.documents`, and rolls back the application if an upload fails
- ✅ Admin admission detail shows uploaded documents via signed links
- ✅ `serverActions.bodySizeLimit` raised to `16mb` (default 1 MB) for the uploads
- ⏳ End-to-end upload against the live Supabase project still to be tested
- ✅ Verified `changes_schema.sql` is applied on the live project (read-only check)
- ✅ Generated Supabase types (`lib/types/database.ts`, `npm run gen:types`); all three Supabase clients are now typed
- ✅ Fixed: admissions and fee collection pages crashed on an unknown `?status=` value; unknown values are now ignored
- ✅ Local `node_modules` reinstalled (`npm ci`): it still had Next.js 16.4.3 although `package.json`/lockfile pin 16.4.6
- ✅ Avatar upload: photo picker on admin/teacher profile and principal pages, stored in the private `avatars` bucket (path in `avatar_url`, signed URLs for display), shown in the admin and teacher headers (initials fallback)
- ✅ shadcn/ui dropped from the plan; the app keeps its plain Tailwind components

### Nov 24, 2026
- ✅ Vehicle-based transport fees: `vehicles` table, `students.vehicle_id`, vehicle-linked `student_fees`
- ✅ Admin Vehicles CRUD + dashboard Vehicles card; student form vehicle select (replaces transport checkbox)
- ✅ Fee structures are tuition-only; generate bills transport from assigned vehicle monthly fee
- ✅ Docs + `changes_schema.sql` / `migrations.sql` dump updated for the vehicle model

### Nov 7, 2026
- ✅ Teacher panel shell (`/teacher` layout, sidebar, header; emerald theme)
- ✅ Teacher dashboard overview (assigned sections, students, upcoming tests, head badge)
- ✅ My classes + section detail; students list with filters
- ✅ Tests: create + enter/edit marks (scoped to assignments)
- ✅ Exams: create + per-subject marks (scoped to assigned subjects)
- ✅ Student attendance mark/history for active head teachers only (nav Option B)
- ✅ Own attendance history (`/teacher/my-attendance`)
- ✅ Teacher profile update + read-only My salary (`/teacher/salary`)
- ✅ Teacher assignment matrix (`/admin/teachers/assignments`)
- ✅ Global head-teacher overview (`/admin/head-teachers`)
- ✅ Student detail with subjects + marks history; `uses_transport` on student form
- ✅ Teacher attendance mark / history / reports
- ✅ Support staff CRUD + principal upsert
- ✅ Scholarships grant/list/deactivate; fines impose/list/mark paid
- ✅ Fees: structures → generate → collection → reports
- ✅ Salaries overview + monthly process + payment history
- ✅ Maintenance costs CRUD + monthly summary
- ✅ Admission review approve/reject + minimal public `/admission` form
- ✅ Sidebar/nav titles updated for new admin modules
- ✅ `changes_schema.sql`: `uses_transport`, `rejection_reason`, salary unique index
- ✅ Teachers created without section/subject assignment (assign later on section page)
- ✅ Students created without subject picker; auto-enrolled in section subjects
- ✅ Section management page: subjects, teachers, permanent/temporary head teachers
- ✅ Added `section_subjects` to `changes_schema.sql` (apply manually in Supabase)

### Nov 6, 2026
- ✅ Admin layout with left sidebar, header, logout
- ✅ Site settings page (`site_settings`)
- ✅ Admin profile page (own details + optional password)
- ✅ Classes/sections and subjects minimal CRUD
- ✅ Admins: add + read-only list; welcome email with credentials
- ✅ Teachers: full CRUD, class/subject filters, welcome email
- ✅ Students: full CRUD, class/subject filters, enrollment confirmation email (no credentials)
- ✅ Login: OTP required for admins only; teachers skip OTP
- ✅ Removed public signup CTA from landing/navbar
- ✅ Added `supabase_migration/changes_schema.sql` — `students.email` + index (apply manually in Supabase)

### Oct 30, 2026
- ✅ Updated `attendance_status` enum: changed from `(present, absent, late, excused)` to `(present, absent, leave)`
- ✅ Designed financial system: fees, fines, scholarships, salaries, support staff, principal, maintenance
- ✅ Created `migrations/financial_system.sql` — 9 logical migrations:
  - `create_financial_enums` — `fee_type`, `fee_status`
  - `alter_teachers_add_salary` — adds `salary` column to existing `teachers` table
  - `create_staff_tables` — `support_staff`, `principal`
  - `create_fee_tables` — `fee_structures`, `student_fees`, `fee_payments` with 8 indexes
  - `create_fines_and_scholarships` — `student_fines`, `student_scholarships` with 6 indexes
  - `create_salary_payments` — unified salary + bonus table with 3 indexes
  - `create_maintenance_costs` — monthly expenses with 2 indexes
  - `setup_financial_rls` — 10 RLS policies across 9 tables
  - `create_financial_triggers` — `updated_at` triggers for 7 tables
- ✅ Updated all docs: `technical_report.md` (new tables, enums, ER diagram, indexes, RLS, routes, components, features 7.7), `plan.md` (Phase 1 + Phase 3 financial sections), `progress.md`
- ⏳ Pending: Apply `migrations/attendance_system.sql` and `migrations/financial_system.sql`

### Oct 29, 2026
- ✅ Designed attendance system: head teacher assignments + student/teacher attendance
- ✅ Created `migrations/attendance_system.sql` — 6 logical migrations:
  - `create_attendance_enums` — `head_teacher_type`, `attendance_status`
  - `create_section_head_teachers` — table with partial unique indexes + CHECK constraint
  - `create_attendance_tables` — `student_attendance`, `teacher_attendance` with 11 indexes
  - `create_attendance_helper_function` — `is_active_head_teacher()`, `get_teacher_id_for_auth()`
  - `setup_attendance_rls` — 8 RLS policies across 3 new tables
  - `create_attendance_triggers` — `updated_at` auto-update triggers for 3 tables
- ✅ Updated `technical_report.md` — new tables, enums, helper functions, RLS policies, routes, components, indexes, feature section 7.6
- ✅ Updated `plan.md` — attendance tasks added to Phase 1, Phase 3 (admin), Phase 4 (teacher)
- ✅ Updated `progress.md` — attendance tasks added across phases, decision log updated
- ⏳ Pending: Apply `migrations/attendance_system.sql` to Supabase project

### Oct 28, 2026
- ✅ Created Next.js 16.4.3 project with Tailwind CSS 4 and TypeScript
- ✅ Connected Supabase MCP (project: `gtohzjvixvetzivcbzbq`)
- ✅ Confirmed empty database — no tables yet
- ✅ Authored `technical_report.md` — full system design and schema
- ✅ Authored `plan.md` — 7-phase implementation plan
- ✅ Authored `progress.md` — this file
- ✅ Applied 12 database migrations via Supabase MCP:
  - `create_enums` — user_role, admission_status, student_status
  - `create_core_tables` — profiles, classes, sections, subjects
  - `create_user_tables` — students, teachers
  - `create_pivot_tables` — teacher_sections, teacher_subjects, student_subjects
  - `create_assessment_tables` — tests, test_marks, exams, exam_marks
  - `create_application_tables` — admissions, otp_codes
  - `create_settings_tables` — site_settings, ai_settings
  - `create_updated_at_triggers_and_indexes` — auto-update triggers + 28 indexes
  - `setup_rls_policies` — 39 role-based policies across 17 tables
  - `seed_default_data` — 14 classes, default site_settings, default ai_settings
  - `security_hardening` — fixed search_path, scoped policies to authenticated
  - `revoke_public_execute_on_helpers` — locked down SECURITY DEFINER functions
- ✅ Verified: 17 tables, all RLS enabled, seed data confirmed, security advisor clean
- ✅ Created 3 Supabase Storage buckets with RLS policies:
  - `avatars` (private, 5 MB, images) — authenticated users upload to own folder
  - `school-assets` (public, 10 MB, images + SVG/ICO) — admin-only uploads
  - `documents` (private, 10 MB, images + PDF) — public insert under `admissions/`, admin-only read
  - 10 storage RLS policies total across all buckets
- ✅ Added 9 performance indexes (37 custom indexes total):
  - `idx_students_roll_number` — student lookup by roll number
  - `idx_students_section_status` — active students per section (composite)
  - `idx_tests_test_date`, `idx_tests_section_date` — test date queries
  - `idx_exams_academic_year` — exam year filtering
  - `idx_admissions_submitted_at`, `idx_admissions_status_submitted` — admission sorting
  - `idx_classes_sort_order` — ordered class listing
  - `idx_otp_codes_active` — partial index for unused OTP verification
- ✅ Updated `technical_report.md` — storage section (buckets, RLS, upload patterns), full index catalog

---

## Phase 1: Foundation & Database Setup
**Status**: ✅ Complete

- [x] Install core dependencies (Supabase, Zod, etc.)
- [x] ~~Initialize shadcn/ui~~ — dropped Dec 15, 2026; the app uses plain Tailwind components
- [x] Create folder structure (`lib/`, `components/`, route groups)
- [x] Set up Supabase clients (browser, server, admin)
- [x] Create `.env.local` with environment variables
- [x] Write and apply database migration (all tables + enums)
- [x] Set up Row-Level Security (RLS) policies
- [x] Seed default data (classes, site_settings, ai_settings)
- [x] Attendance + financial tables present in live schema dump
- [x] Generate TypeScript types from Supabase schema (`lib/types/database.ts`, regenerate with `npm run gen:types`)
- [x] Apply `supabase_migration/changes_schema.sql` manually (verified Dec 15, 2026: all columns, tables and the `documents` bucket exist)

---

## Phase 2: Authentication
**Status**: ✅ Complete

- [x] Implement session management (JWT encrypt/decrypt via Jose)
- [x] Implement OTP generation, hashing, storage
- [x] Implement Nodemailer SMTP transport
- [x] Build login page (email + password)
- [x] Build OTP verification page (admins only)
- [x] Teachers skip OTP after password login
- [x] Logout functionality
- [x] Set up `proxy.ts` for route protection
- [x] Create Data Access Layer (`verifySession`, `getUser`, `requireAdmin`)
- [x] Public signup CTA removed from landing (`/signup` only makes the first admin)

---

## Phase 3: Admin Panel
**Status**: ✅ Complete

- [x] Build dashboard layout (sidebar + header)
- [x] Admin dashboard page with stats cards
- [x] Class & section management (sections CRUD; classes seeded)
- [x] Subject management (CRUD)
- [x] Admin user management (add + read-only list; own profile update)
- [x] Teacher management (add/edit/delete; assign via section page; class/subject filters)
- [x] Student management (add/edit/delete; auto subjects from section; class/subject filters; status)
- [x] Site settings page
- [x] Profile page (personal details + optional password + photo)
- [x] Section management (subjects + teachers + head teachers)
- [x] Head teacher management (permanent + temporary 1d/3d/7d/15d/30d on section page)
- [x] Student detail page (marks history)
- [x] Teacher assignment matrix (dedicated view)
- [x] Teacher attendance page:
  - [x] Mark daily teacher attendance (bulk)
  - [x] View teacher attendance history
  - [x] Attendance reports/summaries
- [x] Fee management:
  - [x] Fee structures CRUD (per class, tuition-only; transport fees come from vehicles)
  - [x] Vehicles CRUD (transport fee per vehicle)
  - [x] Student fee record generation
  - [x] Fee collection with partial payment support
  - [x] Fee reports (collected vs outstanding)
- [x] Student fines management (impose, view, mark paid)
- [x] Scholarship management (grant, view, deactivate)
- [x] Salary management:
  - [x] View/edit base salaries for all staff types
  - [x] Process monthly salary payments with optional bonuses
  - [x] Salary payment history
- [x] Support staff management (CRUD, non-login)
- [x] Principal management (profile, salary)
- [x] Maintenance costs tracking (record, view history, monthly summary)
- [x] Avatar upload (admin/teacher profile + principal; shown in the panel headers)

---

## Phase 4: Teacher Panel
**Status**: ✅ Complete

- [x] Teacher dashboard with assigned classes overview
- [x] View assigned sections and students
- [x] Create test (select section, subject, enter details)
- [x] Enter/edit test marks for students
- [x] Create exam (select section, enter details)
- [x] Enter/edit exam marks (per subject per student)
- [x] View test/exam history and summaries
- [x] Student attendance (head teachers only):
  - [x] Mark daily attendance for section students (bulk)
  - [x] View section attendance history
  - [x] Access restricted to active head teachers
  - [x] Attendance nav shown only when teacher is an active head
- [x] View own attendance history (all teachers)
- [x] Teacher profile page
- [x] Read-only My salary page (intentional extra beyond original Phase 4 checklist)

---

## Phase 5: Admission System
**Status**: ✅ Complete

- [x] Public admission form with validation
- [x] Document upload to Supabase Storage (up to 3 files, JPG/PNG/WebP/PDF, 10 MB each)
- [x] Admin admission review list (filter by status and class)
- [x] Admission detail view with documents (1-hour signed download links)
- [x] Approve flow (auto-create student record)
- [x] Reject flow (with optional reason)

---

## Phase 6: Customizable Website
**Status**: ✅ Complete — steps in [`phase6_plan.md`](./phase6_plan.md)

- [x] Public pages read the saved settings (step 1)
- [x] Website customization panel (branding, colors, content) (step 3)
- [x] Color theme picker with live preview (step 5)
- [x] Logo and hero image upload (step 3)
- [x] Custom sections builder (add/remove/reorder blocks) (step 4)
- [x] Dynamic public homepage rendering from `site_settings` (steps 1 to 4)
- [x] CSS custom properties injection for theming (step 2)
- [x] Responsive public pages (home, about, admission)
- [x] Automated tests, error and not-found pages (step 6)

---

## Phase 7: AI Integration
**Status**: 🔄 In Progress

Scope replaced on Dec 3, 2026 by [`AI_Features.md`](./AI_Features.md). Planned in 10 steps in [`phase7_plan.md`](./phase7_plan.md); all decisions approved, all steps built. A real provider key, WhatsApp and n8n are still to be tried.

- [x] Shared functions for the screens and the AI tools (step 1)
- [x] AI settings panel: provider, model, key and switches (step 2)
- [x] MCP tools with preview and Confirm (step 3)
- [x] AI financial report (admin) (step 4)
- [x] AI lists and reports (admin) (step 4)
- [x] AI test generator (teacher) (step 5)
- [x] Paper generator from uploaded documents (teacher) (step 5)
- [x] AI admission review (admin) (step 6)
- [x] Admin agent chatbot with confirm-before-act (step 7)
- [x] Public parent chatbot (after parent verification) (step 8)
- [x] WhatsApp and tool webhooks through n8n (step 9)
- [ ] Try it live: provider key, WhatsApp number, n8n

---

## Phase 8: School Documents for the AI

- [x] Database tables, limits, search and the free local model
- [x] Documents page with direct upload
- [x] Reading, vectors, retries and the daily check
- [x] Answers in the chats, by kind of document
- [x] Direct upload for teachers' study material
- [x] Database part run on the live project
- [ ] Run `supabase_migration/migrations.sql` once (switching people off, deleting, fee reminders)
- [ ] Set `CRON_SECRET`
- [ ] Try it on Vercel and with real documents in English and Urdu

---

## Phase 9: AI Chat for Teachers

- [x] Confirm and Cancel for teachers, for their own requests only
- [x] Every id checked before a preview; attendance lookups; writing a paper
- [x] My documents
- [x] The chat in the teacher panel
- [x] Database part run on the live project
- [ ] Try it with a real AI provider

---

## Known Issues / Blockers

| #  | Issue | Status | Notes |
| -- | ----- | ------ | ----- |
| 1  | The admission form sent files through our server, but Vercel accepts 4.5 MB per request | Fixed, not yet tried on Vercel | Files go straight to the storage |

---

## Decisions Log

| Date         | Decision                                              | Reason                                                      |
| ------------ | ----------------------------------------------------- | ----------------------------------------------------------- |
| Oct 28, 2026 | Use `proxy.ts` instead of `middleware.ts`              | Next.js 16 convention for route protection                  |
| Oct 28, 2026 | Custom OTP via Nodemailer instead of Supabase Auth OTP | Requirement specifies Gmail SMTP delivery                   |
| Oct 28, 2026 | Students cannot log in (Phase 1)                       | Explicitly deferred per requirements                        |
| Oct 28, 2026 | ~~Use shadcn/ui for component library~~ (reversed Dec 15, 2026) | Customizable, accessible, pairs well with Tailwind CSS 4    |
| Dec 15, 2026 | Drop shadcn/ui; keep plain Tailwind components           | Whole app was already built without it; adding it now means rework for no new features |
| Dec 15, 2026 | `avatar_url` stores a storage path, not a URL            | `avatars` bucket is private; signed URLs are made at render time |
| Oct 28, 2026 | Site theming via CSS custom properties                 | No rebuild needed — instant theme changes from database      |
| Oct 28, 2026 | `otp_codes` has RLS enabled with no policies           | Intentional — managed exclusively via service-role key       |
| Oct 28, 2026 | SECURITY DEFINER helpers callable by `authenticated`   | Required for RLS policy evaluation; anon access revoked      |
| Oct 28, 2026 | Admin/teacher RLS policies scoped `TO authenticated`   | Prevents anon from triggering SECURITY DEFINER function calls |
| Oct 29, 2026 | Separate `section_head_teachers` table (not a flag on `teacher_sections`) | Head teacher role has distinct semantics: appointment, expiry, permanent/temporary types; a head teacher may not teach in that section |
| Oct 29, 2026 | Temporary head teacher precedence over permanent        | When a temporary head is active (not expired), they are the "active" head; permanent resumes automatically after expiry |
| Oct 29, 2026 | Expired temporary records kept (not auto-deleted)       | Provides audit history; filtered out at query time via `expires_at > now()` |
| Oct 29, 2026 | `is_active_head_teacher()` as SECURITY DEFINER          | Required for RLS policy evaluation; determines which head teacher can mark attendance |
| Oct 29, 2026 | Student attendance marked by head teacher, not any teacher | Ensures accountability — one designated teacher per section owns attendance |
| Oct 29, 2026 | Teacher attendance marked by admin only                 | Admin has full visibility and control over teacher attendance records |
| Oct 30, 2026 | Student attendance statuses: present, absent, leave only | Simplified from 4 statuses; `leave` covers both excused and pre-approved absence |
| Oct 30, 2026 | Two fee types: tuition (required) + transport (optional) | Transport is opt-in per student; tuition applies to all students in a class |
| Nov 24, 2026 | Transport fee owned by vehicle, not class fee structure | Admin defines vehicles with monthly fee; student `vehicle_id` assigns transport; generate copies vehicle fee into `student_fees` |
| Oct 30, 2026 | Scholarships as percentage on tuition fees only          | Percentage-based discount (1-100%) applied when generating monthly fee records |
| Oct 30, 2026 | Unified `salary_payments` table for all staff types      | Single table with `employee_type` discriminator avoids three separate payment tables |
| Oct 30, 2026 | Support staff and principal cannot login                  | Data-only records managed by admin; no auth.users or profiles rows needed |
| Oct 30, 2026 | `salary` column added directly to `teachers` table       | Base salary stored on entity; `salary_payments` records actual monthly disbursements with optional bonus |
| Oct 30, 2026 | Maintenance costs tracked per month with categories      | Provides financial overview; categories allow filtering (Electricity, Water, Repairs, etc.) |
