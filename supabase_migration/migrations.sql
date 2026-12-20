-- The whole database of Autocampus, in one file.
--
-- It is safe to run again: what exists stays as it is, and only what is missing is
-- added. No row is changed or deleted. Run it in the Supabase SQL editor after an
-- update of the app, or on a new project.
--
-- Not in this file, because it was made in Supabase itself and cannot be read from
-- outside: the rules (policies) of the first tables and buckets, the functions
-- those rules use (get_user_role, get_teacher_id, get_teacher_id_for_auth,
-- is_admin, is_active_head_teacher), the `updated_at` triggers and some indexes.
-- On a new project those tables are closed to everyone except the app's server,
-- which is all that the app needs.

BEGIN;

CREATE SCHEMA IF NOT EXISTS extensions;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS vector WITH SCHEMA extensions;
SET LOCAL search_path = public, extensions;

-- 1. Types --------------------------------------------------------------------

DO $$
DECLARE
  item record;
BEGIN
  FOR item IN SELECT * FROM (VALUES
    ('user_role', ARRAY['admin', 'teacher', 'student']),
    ('admission_status', ARRAY['pending', 'approved', 'rejected']),
    ('student_status', ARRAY['active', 'inactive', 'graduated']),
    ('head_teacher_type', ARRAY['permanent', 'temporary']),
    ('attendance_status', ARRAY['present', 'absent', 'leave']),
    ('fee_type', ARRAY['tuition', 'transport']),
    ('fee_status', ARRAY['pending', 'paid', 'partial', 'overdue'])
  ) AS types(name, options) LOOP
    IF to_regtype('public.' || item.name) IS NULL THEN
      EXECUTE format('CREATE TYPE public.%I AS ENUM (%s)', item.name,
        (SELECT string_agg(quote_literal(option), ', ' ORDER BY place)
         FROM unnest(item.options) WITH ORDINALITY AS list(option, place)));
    END IF;
  END LOOP;
END $$;

-- 2. First tables -------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid NOT NULL,
  full_name text NOT NULL,
  email text NOT NULL UNIQUE,
  role public.user_role NOT NULL,
  avatar_url text,
  phone text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT profiles_pkey PRIMARY KEY (id),
  CONSTRAINT profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id)
);

CREATE TABLE IF NOT EXISTS public.classes (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  sort_order integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT classes_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.sections (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  class_id uuid NOT NULL,
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT sections_pkey PRIMARY KEY (id),
  CONSTRAINT sections_class_id_fkey FOREIGN KEY (class_id) REFERENCES public.classes(id),
  UNIQUE (class_id, name)
);

CREATE TABLE IF NOT EXISTS public.subjects (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL,
  code text UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT subjects_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.vehicles (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL,
  registration_number text UNIQUE,
  capacity integer CHECK (capacity IS NULL OR capacity > 0),
  monthly_fee numeric NOT NULL DEFAULT 0 CHECK (monthly_fee >= 0::numeric),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT vehicles_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.students (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  profile_id uuid,
  roll_number text NOT NULL,
  full_name text NOT NULL,
  email text,
  father_name text,
  mother_name text,
  date_of_birth date,
  gender text,
  address text,
  phone text,
  avatar_url text,
  section_id uuid NOT NULL,
  vehicle_id uuid,
  uses_transport boolean NOT NULL DEFAULT false,
  status public.student_status NOT NULL DEFAULT 'active'::public.student_status,
  admitted_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT students_pkey PRIMARY KEY (id),
  CONSTRAINT students_profile_id_fkey FOREIGN KEY (profile_id) REFERENCES public.profiles(id),
  CONSTRAINT students_section_id_fkey FOREIGN KEY (section_id) REFERENCES public.sections(id),
  CONSTRAINT students_vehicle_id_fkey FOREIGN KEY (vehicle_id) REFERENCES public.vehicles(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS public.teachers (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  profile_id uuid NOT NULL UNIQUE,
  employee_id text UNIQUE,
  qualification text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  salary numeric NOT NULL DEFAULT 0,
  CONSTRAINT teachers_pkey PRIMARY KEY (id),
  CONSTRAINT teachers_profile_id_fkey FOREIGN KEY (profile_id) REFERENCES public.profiles(id)
);

CREATE TABLE IF NOT EXISTS public.teacher_sections (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  teacher_id uuid NOT NULL,
  section_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT teacher_sections_pkey PRIMARY KEY (id),
  CONSTRAINT teacher_sections_teacher_id_fkey FOREIGN KEY (teacher_id) REFERENCES public.teachers(id),
  CONSTRAINT teacher_sections_section_id_fkey FOREIGN KEY (section_id) REFERENCES public.sections(id),
  UNIQUE (teacher_id, section_id)
);

CREATE TABLE IF NOT EXISTS public.teacher_subjects (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  teacher_id uuid NOT NULL,
  subject_id uuid NOT NULL,
  section_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT teacher_subjects_pkey PRIMARY KEY (id),
  CONSTRAINT teacher_subjects_teacher_id_fkey FOREIGN KEY (teacher_id) REFERENCES public.teachers(id),
  CONSTRAINT teacher_subjects_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES public.subjects(id),
  CONSTRAINT teacher_subjects_section_id_fkey FOREIGN KEY (section_id) REFERENCES public.sections(id),
  UNIQUE (teacher_id, subject_id, section_id)
);

CREATE TABLE IF NOT EXISTS public.student_subjects (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL,
  subject_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT student_subjects_pkey PRIMARY KEY (id),
  CONSTRAINT student_subjects_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id),
  CONSTRAINT student_subjects_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES public.subjects(id),
  UNIQUE (student_id, subject_id)
);

CREATE TABLE IF NOT EXISTS public.section_subjects (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  section_id uuid NOT NULL,
  subject_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT section_subjects_pkey PRIMARY KEY (id),
  CONSTRAINT section_subjects_section_id_fkey FOREIGN KEY (section_id) REFERENCES public.sections(id) ON DELETE CASCADE,
  CONSTRAINT section_subjects_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES public.subjects(id) ON DELETE CASCADE,
  UNIQUE (section_id, subject_id)
);

CREATE TABLE IF NOT EXISTS public.tests (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  title text NOT NULL,
  subject_id uuid NOT NULL,
  section_id uuid NOT NULL,
  teacher_id uuid NOT NULL,
  total_marks numeric NOT NULL,
  test_date date,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tests_pkey PRIMARY KEY (id),
  CONSTRAINT tests_section_id_fkey FOREIGN KEY (section_id) REFERENCES public.sections(id),
  CONSTRAINT tests_teacher_id_fkey FOREIGN KEY (teacher_id) REFERENCES public.teachers(id),
  CONSTRAINT tests_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES public.subjects(id)
);

CREATE TABLE IF NOT EXISTS public.test_marks (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  test_id uuid NOT NULL,
  student_id uuid NOT NULL,
  obtained_marks numeric NOT NULL,
  remarks text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT test_marks_pkey PRIMARY KEY (id),
  CONSTRAINT test_marks_test_id_fkey FOREIGN KEY (test_id) REFERENCES public.tests(id),
  CONSTRAINT test_marks_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id),
  UNIQUE (test_id, student_id)
);

CREATE TABLE IF NOT EXISTS public.exams (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  title text NOT NULL,
  section_id uuid NOT NULL,
  teacher_id uuid NOT NULL,
  academic_year text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT exams_pkey PRIMARY KEY (id),
  CONSTRAINT exams_section_id_fkey FOREIGN KEY (section_id) REFERENCES public.sections(id),
  CONSTRAINT exams_teacher_id_fkey FOREIGN KEY (teacher_id) REFERENCES public.teachers(id)
);

CREATE TABLE IF NOT EXISTS public.exam_marks (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  exam_id uuid NOT NULL,
  student_id uuid NOT NULL,
  subject_id uuid NOT NULL,
  total_marks numeric NOT NULL,
  obtained_marks numeric NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT exam_marks_pkey PRIMARY KEY (id),
  CONSTRAINT exam_marks_exam_id_fkey FOREIGN KEY (exam_id) REFERENCES public.exams(id),
  CONSTRAINT exam_marks_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id),
  CONSTRAINT exam_marks_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES public.subjects(id),
  UNIQUE (exam_id, student_id, subject_id)
);

CREATE TABLE IF NOT EXISTS public.admissions (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  student_name text NOT NULL,
  father_name text,
  mother_name text,
  date_of_birth date,
  gender text,
  phone text,
  email text,
  address text,
  class_id uuid NOT NULL,
  previous_school text,
  status public.admission_status NOT NULL DEFAULT 'pending'::public.admission_status,
  documents jsonb DEFAULT '[]'::jsonb,
  submitted_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz,
  reviewed_by uuid,
  rejection_reason text,
  CONSTRAINT admissions_pkey PRIMARY KEY (id),
  CONSTRAINT admissions_class_id_fkey FOREIGN KEY (class_id) REFERENCES public.classes(id),
  CONSTRAINT admissions_reviewed_by_fkey FOREIGN KEY (reviewed_by) REFERENCES public.profiles(id)
);

CREATE TABLE IF NOT EXISTS public.otp_codes (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  email text NOT NULL,
  code text NOT NULL,
  expires_at timestamptz NOT NULL,
  used boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT otp_codes_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.site_settings (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  school_name text NOT NULL DEFAULT 'Auto Campus'::text,
  tagline text,
  logo_url text,
  hero_image_url text,
  primary_color text NOT NULL DEFAULT '#1a56db'::text,
  secondary_color text NOT NULL DEFAULT '#7e3af2'::text,
  accent_color text NOT NULL DEFAULT '#0e9f6e'::text,
  about_text text,
  contact_email text,
  contact_phone text,
  address text,
  social_links jsonb NOT NULL DEFAULT '{}'::jsonb,
  custom_sections jsonb NOT NULL DEFAULT '[]'::jsonb,
  meta_data jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT site_settings_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.ai_settings (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  enabled boolean NOT NULL DEFAULT false,
  chatbot_enabled boolean NOT NULL DEFAULT false,
  recommendations_enabled boolean NOT NULL DEFAULT false,
  n8n_webhook_url text,
  chatbot_webhook text,
  recommendations_webhook text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ai_settings_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.section_head_teachers (
  id uuid NOT NULL DEFAULT extensions.uuid_generate_v4(),
  section_id uuid NOT NULL,
  teacher_id uuid NOT NULL,
  type public.head_teacher_type NOT NULL DEFAULT 'permanent'::public.head_teacher_type,
  expires_at timestamptz,
  duration text CHECK (duration = ANY (ARRAY['1d'::text, '3d'::text, '7d'::text, '15d'::text, '30d'::text])),
  appointed_by uuid NOT NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  CONSTRAINT section_head_teachers_pkey PRIMARY KEY (id),
  CONSTRAINT section_head_teachers_section_id_fkey FOREIGN KEY (section_id) REFERENCES public.sections(id),
  CONSTRAINT section_head_teachers_teacher_id_fkey FOREIGN KEY (teacher_id) REFERENCES public.teachers(id),
  CONSTRAINT section_head_teachers_appointed_by_fkey FOREIGN KEY (appointed_by) REFERENCES public.profiles(id)
);

CREATE TABLE IF NOT EXISTS public.student_attendance (
  id uuid NOT NULL DEFAULT extensions.uuid_generate_v4(),
  student_id uuid NOT NULL,
  section_id uuid NOT NULL,
  date date NOT NULL,
  status public.attendance_status NOT NULL,
  marked_by uuid NOT NULL,
  remarks text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  CONSTRAINT student_attendance_pkey PRIMARY KEY (id),
  CONSTRAINT student_attendance_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id),
  CONSTRAINT student_attendance_section_id_fkey FOREIGN KEY (section_id) REFERENCES public.sections(id),
  CONSTRAINT student_attendance_marked_by_fkey FOREIGN KEY (marked_by) REFERENCES public.teachers(id),
  UNIQUE (student_id, date)
);

CREATE TABLE IF NOT EXISTS public.teacher_attendance (
  id uuid NOT NULL DEFAULT extensions.uuid_generate_v4(),
  teacher_id uuid NOT NULL,
  date date NOT NULL,
  status public.attendance_status NOT NULL,
  marked_by uuid NOT NULL,
  remarks text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  CONSTRAINT teacher_attendance_pkey PRIMARY KEY (id),
  CONSTRAINT teacher_attendance_teacher_id_fkey FOREIGN KEY (teacher_id) REFERENCES public.teachers(id),
  CONSTRAINT teacher_attendance_marked_by_fkey FOREIGN KEY (marked_by) REFERENCES public.profiles(id),
  UNIQUE (teacher_id, date)
);

CREATE TABLE IF NOT EXISTS public.support_staff (
  id uuid NOT NULL DEFAULT extensions.uuid_generate_v4(),
  full_name text NOT NULL,
  phone text,
  designation text,
  salary numeric NOT NULL DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  CONSTRAINT support_staff_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.principal (
  id uuid NOT NULL DEFAULT extensions.uuid_generate_v4(),
  full_name text NOT NULL,
  phone text,
  email text,
  qualification text,
  salary numeric NOT NULL DEFAULT 0,
  avatar_url text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  CONSTRAINT principal_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.fee_structures (
  id uuid NOT NULL DEFAULT extensions.uuid_generate_v4(),
  class_id uuid NOT NULL,
  fee_type public.fee_type NOT NULL,
  amount numeric NOT NULL CHECK (amount >= 0::numeric),
  academic_year text NOT NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  CONSTRAINT fee_structures_pkey PRIMARY KEY (id),
  CONSTRAINT fee_structures_class_id_fkey FOREIGN KEY (class_id) REFERENCES public.classes(id),
  UNIQUE (class_id, fee_type, academic_year)
);

CREATE TABLE IF NOT EXISTS public.student_fees (
  id uuid NOT NULL DEFAULT extensions.uuid_generate_v4(),
  student_id uuid NOT NULL,
  fee_structure_id uuid,
  vehicle_id uuid,
  month integer NOT NULL CHECK (month >= 1 AND month <= 12),
  year integer NOT NULL,
  gross_amount numeric NOT NULL CHECK (gross_amount >= 0::numeric),
  scholarship_discount numeric NOT NULL DEFAULT 0 CHECK (scholarship_discount >= 0::numeric),
  fine_amount numeric NOT NULL DEFAULT 0 CHECK (fine_amount >= 0::numeric),
  net_amount numeric NOT NULL CHECK (net_amount >= 0::numeric),
  status public.fee_status NOT NULL DEFAULT 'pending'::public.fee_status,
  due_date date NOT NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  CONSTRAINT student_fees_pkey PRIMARY KEY (id),
  CONSTRAINT student_fees_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id),
  CONSTRAINT student_fees_fee_structure_id_fkey FOREIGN KEY (fee_structure_id) REFERENCES public.fee_structures(id),
  CONSTRAINT student_fees_vehicle_id_fkey FOREIGN KEY (vehicle_id) REFERENCES public.vehicles(id) ON DELETE SET NULL,
  CONSTRAINT student_fees_source_check CHECK (
    (fee_structure_id IS NOT NULL AND vehicle_id IS NULL)
    OR (fee_structure_id IS NULL AND vehicle_id IS NOT NULL)
  )
);

CREATE TABLE IF NOT EXISTS public.fee_payments (
  id uuid NOT NULL DEFAULT extensions.uuid_generate_v4(),
  student_fee_id uuid NOT NULL,
  amount_paid numeric NOT NULL CHECK (amount_paid > 0::numeric),
  payment_date date NOT NULL DEFAULT CURRENT_DATE,
  received_by uuid NOT NULL,
  remarks text,
  created_at timestamptz DEFAULT now(),
  CONSTRAINT fee_payments_pkey PRIMARY KEY (id),
  CONSTRAINT fee_payments_student_fee_id_fkey FOREIGN KEY (student_fee_id) REFERENCES public.student_fees(id),
  CONSTRAINT fee_payments_received_by_fkey FOREIGN KEY (received_by) REFERENCES public.profiles(id)
);

CREATE TABLE IF NOT EXISTS public.student_fines (
  id uuid NOT NULL DEFAULT extensions.uuid_generate_v4(),
  student_id uuid NOT NULL,
  amount numeric NOT NULL CHECK (amount > 0::numeric),
  reason text NOT NULL,
  imposed_by uuid NOT NULL,
  is_paid boolean DEFAULT false,
  paid_at timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  CONSTRAINT student_fines_pkey PRIMARY KEY (id),
  CONSTRAINT student_fines_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id),
  CONSTRAINT student_fines_imposed_by_fkey FOREIGN KEY (imposed_by) REFERENCES public.profiles(id)
);

CREATE TABLE IF NOT EXISTS public.student_scholarships (
  id uuid NOT NULL DEFAULT extensions.uuid_generate_v4(),
  student_id uuid NOT NULL,
  scholarship_percent numeric NOT NULL CHECK (scholarship_percent > 0::numeric AND scholarship_percent <= 100::numeric),
  reason text,
  granted_by uuid NOT NULL,
  academic_year text NOT NULL,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  CONSTRAINT student_scholarships_pkey PRIMARY KEY (id),
  CONSTRAINT student_scholarships_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id),
  CONSTRAINT student_scholarships_granted_by_fkey FOREIGN KEY (granted_by) REFERENCES public.profiles(id),
  UNIQUE (student_id, academic_year)
);

CREATE TABLE IF NOT EXISTS public.salary_payments (
  id uuid NOT NULL DEFAULT extensions.uuid_generate_v4(),
  employee_type text NOT NULL CHECK (employee_type = ANY (ARRAY['teacher'::text, 'support_staff'::text, 'principal'::text])),
  employee_id uuid NOT NULL,
  month integer NOT NULL CHECK (month >= 1 AND month <= 12),
  year integer NOT NULL,
  base_salary numeric NOT NULL CHECK (base_salary >= 0::numeric),
  bonus numeric NOT NULL DEFAULT 0 CHECK (bonus >= 0::numeric),
  total_amount numeric NOT NULL CHECK (total_amount >= 0::numeric),
  paid_at timestamptz,
  created_at timestamptz DEFAULT now(),
  CONSTRAINT salary_payments_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.maintenance_costs (
  id uuid NOT NULL DEFAULT extensions.uuid_generate_v4(),
  title text NOT NULL,
  description text,
  amount numeric NOT NULL CHECK (amount > 0::numeric),
  month integer NOT NULL CHECK (month >= 1 AND month <= 12),
  year integer NOT NULL,
  category text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  CONSTRAINT maintenance_costs_pkey PRIMARY KEY (id)
);

CREATE INDEX IF NOT EXISTS idx_students_email ON public.students (email);
CREATE INDEX IF NOT EXISTS idx_section_subjects_section_id
  ON public.section_subjects (section_id);
CREATE INDEX IF NOT EXISTS idx_section_subjects_subject_id
  ON public.section_subjects (subject_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_salary_payments_employee_period
  ON public.salary_payments (employee_type, employee_id, month, year);
CREATE INDEX IF NOT EXISTS idx_vehicles_is_active ON public.vehicles (is_active);
CREATE INDEX IF NOT EXISTS idx_students_vehicle_id ON public.students (vehicle_id);
CREATE INDEX IF NOT EXISTS idx_student_fees_vehicle_id ON public.student_fees (vehicle_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_student_fees_structure_period
  ON public.student_fees (student_id, fee_structure_id, month, year)
  WHERE fee_structure_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_student_fees_vehicle_period
  ON public.student_fees (student_id, vehicle_id, month, year)
  WHERE vehicle_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_section_permanent_head
  ON public.section_head_teachers (section_id) WHERE type = 'permanent';
CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_section_temporary_head
  ON public.section_head_teachers (section_id) WHERE type = 'temporary';

-- The classes of a new project. The app has no page to add one.
INSERT INTO public.classes (name, sort_order)
SELECT name, place FROM unnest(ARRAY['Nursery', 'Prep', 'Class 1', 'Class 2', 'Class 3', 'Class 4',
  'Class 5', 'Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10', 'Class 11', 'Class 12']) WITH ORDINALITY AS list(name, place)
WHERE NOT EXISTS (SELECT 1 FROM public.classes);

-- Closed to everyone except the app's server, unless a rule opens something.
DO $$
DECLARE
  item text;
BEGIN
  FOREACH item IN ARRAY ARRAY[
    'profiles',
    'classes',
    'sections',
    'subjects',
    'vehicles',
    'students',
    'teachers',
    'teacher_sections',
    'teacher_subjects',
    'student_subjects',
    'section_subjects',
    'tests',
    'test_marks',
    'exams',
    'exam_marks',
    'admissions',
    'otp_codes',
    'site_settings',
    'ai_settings',
    'section_head_teachers',
    'student_attendance',
    'teacher_attendance',
    'support_staff',
    'principal',
    'fee_structures',
    'student_fees',
    'fee_payments',
    'student_fines',
    'student_scholarships',
    'salary_payments',
    'maintenance_costs'
  ] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', item);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', item);
  END LOOP;
END $$;

DROP POLICY IF EXISTS admin_all_section_subjects ON public.section_subjects;
CREATE POLICY admin_all_section_subjects
  ON public.section_subjects
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'admin'
    )
  );

DROP POLICY IF EXISTS teacher_select_section_subjects ON public.section_subjects;
CREATE POLICY teacher_select_section_subjects
  ON public.section_subjects
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'teacher'
    )
  );

DROP POLICY IF EXISTS admin_all_vehicles ON public.vehicles;
CREATE POLICY admin_all_vehicles
  ON public.vehicles
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'admin'
    )
  );

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('avatars', 'avatars', false, 5242880,
    ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']),
  ('school-assets', 'school-assets', true, 10485760,
    ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml', 'image/x-icon']),
  ('documents', 'documents', false, 10485760,
    ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
ON CONFLICT (id) DO NOTHING;

-- Parents' documents use one-time upload addresses made by the app's server. This
-- removes an old rule that let anyone put files into the `documents` bucket.
DO $$
DECLARE
  rule record;
BEGIN
  FOR rule IN
    SELECT policyname FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects' AND cmd = 'INSERT'
      AND with_check LIKE '%''documents''%'
  LOOP
    EXECUTE format('DROP POLICY %I ON storage.objects', rule.policyname);
  END LOOP;
END $$;

-- 3. AI, parents and papers ---------------------------------------------------

ALTER TABLE public.ai_settings
  ADD COLUMN IF NOT EXISTS admin_chat_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS whatsapp_enabled boolean NOT NULL DEFAULT false,
  -- Empty until the admin picks one.
  ADD COLUMN IF NOT EXISTS provider text
    CHECK (provider IN ('claude', 'openai', 'grok', 'deepseek', 'openrouter', 'groq')),
  ADD COLUMN IF NOT EXISTS model_level text NOT NULL DEFAULT 'medium'
    CHECK (model_level IN ('basic', 'medium', 'good')),
  -- Requests per day: for one staff member, one parent or visitor, and everyone.
  ADD COLUMN IF NOT EXISTS daily_limit_staff integer NOT NULL DEFAULT 200
    CHECK (daily_limit_staff >= 0),
  ADD COLUMN IF NOT EXISTS daily_limit_visitor integer NOT NULL DEFAULT 30
    CHECK (daily_limit_visitor >= 0),
  ADD COLUMN IF NOT EXISTS daily_limit_total integer NOT NULL DEFAULT 1000
    CHECK (daily_limit_total >= 0);

-- One API key per provider, encrypted by the app with AI_KEYS_SECRET.
CREATE TABLE IF NOT EXISTS public.ai_provider_keys (
  provider text PRIMARY KEY
    CHECK (provider IN ('claude', 'openai', 'grok', 'deepseek', 'openrouter', 'groq')),
  encrypted_key text NOT NULL,
  last_four text NOT NULL,
  updated_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Databases made before Groq was added only accept the first five providers.
ALTER TABLE public.ai_settings
  DROP CONSTRAINT IF EXISTS ai_settings_provider_check,
  ADD CONSTRAINT ai_settings_provider_check
    CHECK (provider IN ('claude', 'openai', 'grok', 'deepseek', 'openrouter', 'groq'));
ALTER TABLE public.ai_provider_keys
  DROP CONSTRAINT IF EXISTS ai_provider_keys_provider_check,
  ADD CONSTRAINT ai_provider_keys_provider_check
    CHECK (provider IN ('claude', 'openai', 'grok', 'deepseek', 'openrouter', 'groq'));

-- What each AI request used. Never the text of a message.
CREATE TABLE IF NOT EXISTS public.ai_usage (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  feature text NOT NULL,
  -- Staff have a user_id. Parents and visitors have a hash of their phone or IP.
  user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  visitor_hash text,
  provider text NOT NULL,
  model text NOT NULL,
  input_tokens integer NOT NULL DEFAULT 0,
  output_tokens integer NOT NULL DEFAULT 0,
  cost_usd numeric(12, 6) NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ai_usage_created_at
  ON public.ai_usage (created_at);
CREATE INDEX IF NOT EXISTS idx_ai_usage_user
  ON public.ai_usage (user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_ai_usage_visitor
  ON public.ai_usage (visitor_hash, created_at);

-- Actions the AI proposes
-- Confirm runs `input` exactly as stored, once, before `expires_at`.

CREATE TABLE IF NOT EXISTS public.ai_actions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tool text NOT NULL,
  input jsonb NOT NULL,
  preview jsonb NOT NULL DEFAULT '{}'::jsonb,
  source text NOT NULL
    CHECK (source IN ('admin_chat', 'admission_review', 'webhook', 'teacher_chat')),
  status text NOT NULL DEFAULT 'proposed'
    CHECK (status IN ('proposed', 'running', 'done', 'failed', 'cancelled')),
  requested_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  confirmed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  result jsonb,
  error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  confirmed_at timestamptz,
  finished_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_ai_actions_created_at
  ON public.ai_actions (created_at);

-- n8n and WhatsApp

-- The secret key n8n sends with every request. Only its hash is kept.
CREATE TABLE IF NOT EXISTS public.integration_keys (
  name text PRIMARY KEY,
  key_hash text NOT NULL UNIQUE,
  last_four text NOT NULL,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_used_at timestamptz
);

-- Kept for 24 hours so the agent can follow a conversation. `message_id` comes
-- from WhatsApp and stops a repeated message from running twice.
CREATE TABLE IF NOT EXISTS public.whatsapp_messages (
  message_id text PRIMARY KEY,
  phone text NOT NULL,
  message text NOT NULL,
  answer text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_whatsapp_messages_phone
  ON public.whatsapp_messages (phone, created_at);

-- Parents

-- Only contacts with a confirmed date may be used to share a child's data.
ALTER TABLE public.students
  ADD COLUMN IF NOT EXISTS guardian_email text,
  ADD COLUMN IF NOT EXISTS guardian_email_confirmed_at timestamptz,
  -- International format, such as +923001234567.
  ADD COLUMN IF NOT EXISTS guardian_phone text
    CHECK (guardian_phone ~ '^\+[1-9][0-9]{7,14}$'),
  ADD COLUMN IF NOT EXISTS guardian_phone_confirmed_at timestamptz;

CREATE INDEX IF NOT EXISTS idx_students_guardian_phone
  ON public.students (guardian_phone);

-- Codes for the website chat, separate from staff login codes. `student_id` is
-- empty when the roll number does not exist, so those attempts count as well.
CREATE TABLE IF NOT EXISTS public.parent_verifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid REFERENCES public.students(id) ON DELETE CASCADE,
  visitor_hash text NOT NULL,
  code_hash text,
  attempts integer NOT NULL DEFAULT 0,
  expires_at timestamptz NOT NULL,
  locked_until timestamptz,
  verified_at timestamptz,
  session_hash text UNIQUE,
  session_expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_parent_verifications_student
  ON public.parent_verifications (student_id, created_at);
CREATE INDEX IF NOT EXISTS idx_parent_verifications_visitor
  ON public.parent_verifications (visitor_hash, created_at);

-- Tests and papers

ALTER TABLE public.tests
  ADD COLUMN IF NOT EXISTS topic text;

CREATE TABLE IF NOT EXISTS public.generated_papers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id uuid NOT NULL REFERENCES public.teachers(id) ON DELETE CASCADE,
  section_id uuid REFERENCES public.sections(id) ON DELETE SET NULL,
  subject_id uuid REFERENCES public.subjects(id) ON DELETE SET NULL,
  -- Set when the teacher saves the paper as a normal test.
  test_id uuid REFERENCES public.tests(id) ON DELETE SET NULL,
  title text NOT NULL,
  topic text,
  total_marks numeric NOT NULL CHECK (total_marks > 0),
  source text NOT NULL
    CHECK (source IN ('topic', 'weak_students', 'document')),
  source_path text,
  questions jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_generated_papers_teacher
  ON public.generated_papers (teacher_id, created_at);

-- Private: files are only reached through the app.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'study-material',
  'study-material',
  false,
  10485760,
  ARRAY['application/pdf', 'image/jpeg', 'image/png', 'text/plain']
)
ON CONFLICT (id) DO NOTHING;

-- Admission rules
-- All optional. Empty means "no rule".

ALTER TABLE public.classes
  ADD COLUMN IF NOT EXISTS min_age integer CHECK (min_age BETWEEN 1 AND 30),
  ADD COLUMN IF NOT EXISTS max_age integer CHECK (max_age BETWEEN 1 AND 30);

ALTER TABLE public.classes
  DROP CONSTRAINT IF EXISTS classes_age_range_check;
ALTER TABLE public.classes
  ADD CONSTRAINT classes_age_range_check CHECK (min_age <= max_age);

ALTER TABLE public.sections
  ADD COLUMN IF NOT EXISTS capacity integer CHECK (capacity > 0);

-- Only the app's server may use the new tables

DO $$
DECLARE
  new_table text;
BEGIN
  FOREACH new_table IN ARRAY ARRAY[
    'ai_provider_keys',
    'ai_usage',
    'ai_actions',
    'integration_keys',
    'whatsapp_messages',
    'parent_verifications',
    'generated_papers'
  ]
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', new_table);
    EXECUTE format('REVOKE ALL ON public.%I FROM anon, authenticated', new_table);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', new_table);
  END LOOP;
END $$;

-- 4. Fee reminders ------------------------------------------------------------

-- When a reminder was emailed, so that nobody gets the same one twice in a week.
ALTER TABLE public.student_fees
  ADD COLUMN IF NOT EXISTS reminded_at timestamptz;

-- 5. Documents for the AI -----------------------------------------------------

-- The switch

ALTER TABLE public.ai_settings
  ADD COLUMN IF NOT EXISTS documents_enabled boolean NOT NULL DEFAULT false;

-- Documents and their pieces of text

CREATE TABLE IF NOT EXISTS public.school_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  -- public: anyone may get answers from it. admin: only the admin chat.
  -- teacher: only the teacher in `created_by`.
  audience text NOT NULL DEFAULT 'admin' CHECK (audience IN ('public', 'admin', 'teacher')),
  status text NOT NULL DEFAULT 'uploading'
    CHECK (status IN ('uploading', 'waiting', 'reading', 'ready', 'failed')),
  file_name text NOT NULL,
  size_bytes bigint NOT NULL CHECK (size_bytes > 0),
  -- The fingerprint of the file. Empty until it has arrived.
  file_hash text,
  pieces_total integer NOT NULL DEFAULT 0,
  pieces_done integer NOT NULL DEFAULT 0,
  -- Something the admin should know, such as pages without text.
  note text,
  error text,
  -- Tries since the last progress, and when the next one may start.
  attempts integer NOT NULL DEFAULT 0,
  next_try_at timestamptz NOT NULL DEFAULT now(),
  -- The run that works on it now, and until when nobody else may.
  run_id uuid,
  locked_until timestamptz,
  -- A new version. The old one answers until this one is ready.
  replaces uuid REFERENCES public.school_documents(id) ON DELETE SET NULL,
  -- Set first when removing: the AI stops using it before the file is gone.
  deleted_at timestamptz,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  ready_at timestamptz
);

CREATE TABLE IF NOT EXISTS public.document_pieces (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  document_id uuid NOT NULL REFERENCES public.school_documents(id) ON DELETE CASCADE,
  position integer NOT NULL,
  content text NOT NULL,
  -- The fingerprint of the text. The same text never needs a second vector.
  content_hash text NOT NULL,
  embedding vector(384),
  UNIQUE (document_id, position)
);

CREATE INDEX IF NOT EXISTS idx_document_pieces_hash
  ON public.document_pieces (content_hash);

-- Space: 200 MB of files and 5,000 pieces. One teacher: 20 MB and 500 pieces. All
-- teachers: 100 MB and 2,500 pieces, so half always stays for the school.
-- The same numbers are in lib/documents/limits.ts. One upload at a time is
-- checked, so two at the same moment cannot go over a limit together.

CREATE OR REPLACE FUNCTION public.reserve_school_document(
  p_title text,
  p_audience text,
  p_file_name text,
  p_size bigint,
  p_created_by uuid,
  p_replaces uuid DEFAULT NULL
) RETURNS uuid
LANGUAGE plpgsql SET search_path = public, extensions AS $$
DECLARE
  new_id uuid;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('school_documents'));
  IF p_audience = 'teacher' THEN
    IF (SELECT COALESCE(sum(size_bytes), 0) FROM school_documents
        WHERE audience = 'teacher' AND created_by = p_created_by) + p_size
       > 20 * 1024 * 1024 THEN
      RAISE EXCEPTION 'no_own_space';
    END IF;
    IF (SELECT COALESCE(sum(size_bytes), 0) FROM school_documents
        WHERE audience = 'teacher') + p_size
       > 100 * 1024 * 1024 THEN
      RAISE EXCEPTION 'no_space';
    END IF;
  END IF;
  IF (SELECT COALESCE(sum(size_bytes), 0) FROM school_documents) + p_size
     > 200 * 1024 * 1024 THEN
    RAISE EXCEPTION 'no_space';
  END IF;
  IF p_replaces IS NOT NULL THEN
    -- An upload that broke off must not block the next one.
    UPDATE school_documents SET deleted_at = now()
    WHERE replaces = p_replaces AND status = 'uploading' AND deleted_at IS NULL;
    IF EXISTS (
      SELECT 1 FROM school_documents
      WHERE replaces = p_replaces AND deleted_at IS NULL
    ) THEN
      RAISE EXCEPTION 'already_replacing';
    END IF;
  END IF;
  INSERT INTO school_documents (title, audience, file_name, size_bytes, created_by, replaces)
  VALUES (p_title, p_audience, p_file_name, p_size, p_created_by, p_replaces)
  RETURNING id INTO new_id;
  RETURN new_id;
END $$;

-- Processing

-- Gives one waiting document to a run. A run that stopped half way loses its
-- document after three minutes, and the next run goes on from there.
CREATE OR REPLACE FUNCTION public.claim_school_document(p_run uuid)
RETURNS SETOF public.school_documents
LANGUAGE sql SET search_path = public, extensions AS $$
  UPDATE school_documents SET
    status = 'reading',
    run_id = p_run,
    locked_until = now() + interval '3 minutes',
    attempts = attempts + 1
  WHERE id = (
    SELECT id FROM school_documents
    WHERE status IN ('waiting', 'reading')
      AND deleted_at IS NULL
      AND next_try_at <= now()
      AND (locked_until IS NULL OR locked_until < now())
    ORDER BY created_at
    LIMIT 1
    FOR UPDATE SKIP LOCKED
  )
  RETURNING *;
$$;

-- Saves the text of a document. A piece whose text already has a vector, in an
-- older version or another document, takes that one over.
CREATE OR REPLACE FUNCTION public.save_document_pieces(
  p_document uuid,
  p_run uuid,
  p_pieces jsonb,
  p_note text
) RETURNS void
LANGUAGE plpgsql SET search_path = public, extensions AS $$
DECLARE
  doc school_documents;
  added integer := jsonb_array_length(p_pieces);
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('school_documents'));
  SELECT * INTO doc FROM school_documents
    WHERE id = p_document AND run_id = p_run AND deleted_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'not_yours';
  END IF;

  DELETE FROM document_pieces WHERE document_id = p_document;
  IF doc.audience = 'teacher' THEN
    IF added + (SELECT count(*) FROM document_pieces piece
                JOIN school_documents other ON other.id = piece.document_id
                WHERE other.audience = 'teacher' AND other.created_by = doc.created_by) > 500
       OR added + (SELECT count(*) FROM document_pieces piece
                   JOIN school_documents other ON other.id = piece.document_id
                   WHERE other.audience = 'teacher') > 2500 THEN
      RAISE EXCEPTION 'too_many_pieces';
    END IF;
  END IF;
  IF (SELECT count(*) FROM document_pieces) + added > 5000 THEN
    RAISE EXCEPTION 'too_many_pieces';
  END IF;
  INSERT INTO document_pieces (document_id, position, content, content_hash, embedding)
  SELECT p_document, piece.position, piece.content, piece.hash,
    (SELECT known.embedding FROM document_pieces known
     WHERE known.content_hash = piece.hash AND known.embedding IS NOT NULL LIMIT 1)
  FROM jsonb_to_recordset(p_pieces) AS piece(position integer, content text, hash text);

  UPDATE school_documents SET
    note = p_note,
    attempts = 0,
    locked_until = now() + interval '3 minutes',
    pieces_total = added,
    pieces_done = (
      SELECT count(*) FROM document_pieces
      WHERE document_id = p_document AND embedding IS NOT NULL
    )
  WHERE id = p_document;
END $$;

-- Saves finished vectors, so that a later failure never repeats them.
CREATE OR REPLACE FUNCTION public.save_piece_vectors(
  p_document uuid,
  p_run uuid,
  p_vectors jsonb
) RETURNS void
LANGUAGE plpgsql SET search_path = public, extensions AS $$
BEGIN
  PERFORM 1 FROM school_documents
    WHERE id = p_document AND run_id = p_run AND deleted_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'not_yours';
  END IF;
  UPDATE document_pieces piece SET embedding = new.embedding::vector(384)
  FROM jsonb_to_recordset(p_vectors) AS new(id bigint, embedding text)
  WHERE piece.id = new.id AND piece.document_id = p_document;
  UPDATE school_documents SET
    attempts = 0,
    locked_until = now() + interval '3 minutes',
    pieces_done = (
      SELECT count(*) FROM document_pieces
      WHERE document_id = p_document AND embedding IS NOT NULL
    )
  WHERE id = p_document;
END $$;

-- The document can be used from now on, and the version it replaces no longer.
CREATE OR REPLACE FUNCTION public.finish_school_document(p_document uuid, p_run uuid)
RETURNS void
LANGUAGE plpgsql SET search_path = public, extensions AS $$
DECLARE
  old_id uuid;
BEGIN
  IF EXISTS (
    SELECT 1 FROM document_pieces
    WHERE document_id = p_document AND embedding IS NULL
  ) THEN
    RAISE EXCEPTION 'not_finished';
  END IF;
  SELECT replaces INTO old_id FROM school_documents
    WHERE id = p_document AND run_id = p_run AND deleted_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'not_yours';
  END IF;
  UPDATE school_documents SET
    status = 'ready', ready_at = now(), error = NULL, attempts = 0,
    run_id = NULL, locked_until = NULL, replaces = NULL
  WHERE id = p_document;
  UPDATE school_documents SET deleted_at = now()
  WHERE id = old_id AND deleted_at IS NULL;
END $$;

-- Searching
-- The app's server says which kinds of document the person may use. With at most
-- 5,000 pieces a plain search is fast and always finds the closest ones.

-- An older version without `p_owner`.
DROP FUNCTION IF EXISTS public.search_school_documents(text, text[], integer);
CREATE OR REPLACE FUNCTION public.search_school_documents(
  p_question text,
  p_audiences text[],
  p_limit integer DEFAULT 6,
  p_owner uuid DEFAULT NULL
) RETURNS TABLE (
  piece_id bigint,
  document_id uuid,
  title text,
  ready_at timestamptz,
  content text,
  similarity double precision
)
LANGUAGE sql STABLE SET search_path = public, extensions AS $$
  SELECT piece.id, doc.id, doc.title, doc.ready_at, piece.content,
    1 - (piece.embedding <=> p_question::vector(384))
  FROM document_pieces piece
  JOIN school_documents doc ON doc.id = piece.document_id
  WHERE doc.status = 'ready'
    AND doc.deleted_at IS NULL
    AND (
      (doc.audience <> 'teacher' AND doc.audience = ANY (p_audiences))
      OR (doc.audience = 'teacher' AND doc.created_by = p_owner)
    )
    AND piece.embedding IS NOT NULL
  ORDER BY piece.embedding <=> p_question::vector(384)
  LIMIT p_limit;
$$;

-- Files
-- Private: files are only reached through the app.

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('school-documents', 'school-documents', false, 20971520, ARRAY['application/pdf'])
ON CONFLICT (id) DO NOTHING;

-- Only the app's server may use all this

DO $$
DECLARE
  item text;
BEGIN
  FOREACH item IN ARRAY ARRAY['school_documents', 'document_pieces'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', item);
    EXECUTE format('REVOKE ALL ON public.%I FROM anon, authenticated', item);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', item);
  END LOOP;
  FOREACH item IN ARRAY ARRAY[
    'reserve_school_document(text, text, text, bigint, uuid, uuid)',
    'claim_school_document(uuid)',
    'save_document_pieces(uuid, uuid, jsonb, text)',
    'save_piece_vectors(uuid, uuid, jsonb)',
    'finish_school_document(uuid, uuid)',
    'search_school_documents(text, text[], integer, uuid)'
  ] LOOP
    EXECUTE 'REVOKE ALL ON FUNCTION public.' || item || ' FROM PUBLIC, anon, authenticated';
    EXECUTE 'GRANT EXECUTE ON FUNCTION public.' || item || ' TO service_role';
  END LOOP;
END $$;

-- 6. Switching people off, and deleting ---------------------------------------

-- A person who is switched off cannot use the app

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true;

-- Only the app's server writes profiles. Without this, somebody who is signed in
-- could try to switch themselves on again by talking to the database directly.
REVOKE INSERT, UPDATE, DELETE ON public.profiles FROM anon, authenticated;

-- Deleting: everything goes, or nothing does
-- When other records still point at the person, such as marks or payments, the
-- last step is refused and the steps before it are undone.

-- Returns the login to remove, or null when there is no such teacher.
CREATE OR REPLACE FUNCTION public.delete_teacher(p_teacher uuid)
RETURNS uuid
LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  login uuid;
BEGIN
  SELECT profile_id INTO login FROM teachers WHERE id = p_teacher FOR UPDATE;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;
  DELETE FROM section_head_teachers WHERE teacher_id = p_teacher;
  DELETE FROM teacher_subjects WHERE teacher_id = p_teacher;
  DELETE FROM teacher_sections WHERE teacher_id = p_teacher;
  DELETE FROM teachers WHERE id = p_teacher;
  DELETE FROM profiles WHERE id = login;
  RETURN login;
END $$;

CREATE OR REPLACE FUNCTION public.delete_student(p_student uuid)
RETURNS void
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  DELETE FROM student_subjects WHERE student_id = p_student;
  DELETE FROM students WHERE id = p_student;
END $$;

REVOKE ALL ON FUNCTION public.delete_teacher(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.delete_student(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.delete_teacher(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.delete_student(uuid) TO service_role;

COMMIT;

-- Lets the app's server see the changes at once.
NOTIFY pgrst, 'reload schema';
