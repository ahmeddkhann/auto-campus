-- Phase 7: AI features. See docs/phase7_plan.md.
-- Run this once in the Supabase SQL editor.
--
-- It only adds columns, tables and one private storage bucket. Nothing is
-- changed or deleted, and running it twice does no harm.

BEGIN;

-- 1. AI settings -----------------------------------------------------------
-- Existing columns: `enabled` is the main switch, `chatbot_enabled` the parent
-- chat on the website.

ALTER TABLE public.ai_settings
  ADD COLUMN IF NOT EXISTS admin_chat_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS whatsapp_enabled boolean NOT NULL DEFAULT false,
  -- Empty until the admin picks one.
  ADD COLUMN IF NOT EXISTS provider text
    CHECK (provider IN ('claude', 'openai', 'grok', 'deepseek', 'openrouter')),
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
    CHECK (provider IN ('claude', 'openai', 'grok', 'deepseek', 'openrouter')),
  encrypted_key text NOT NULL,
  last_four text NOT NULL,
  updated_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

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

-- 2. Actions the AI proposes -----------------------------------------------
-- Confirm runs `input` exactly as stored, once, before `expires_at`.

CREATE TABLE IF NOT EXISTS public.ai_actions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tool text NOT NULL,
  input jsonb NOT NULL,
  preview jsonb NOT NULL DEFAULT '{}'::jsonb,
  source text NOT NULL
    CHECK (source IN ('admin_chat', 'admission_review', 'webhook')),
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

-- 3. n8n and WhatsApp --------------------------------------------------------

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

-- 4. Parents -----------------------------------------------------------------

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

-- 5. Tests and papers ----------------------------------------------------------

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

-- 6. Admission rules -------------------------------------------------------------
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

-- 7. Only the app's server may use the new tables ----------------------------------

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

COMMIT;
