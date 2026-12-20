-- Switching people off, and deleting without losing links half way.
-- Safe to run more than once. No existing row is changed.

BEGIN;

-- 1. A person who is switched off cannot use the app --------------------------------

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true;

-- Only the app's server writes profiles. Without this, somebody who is signed in
-- could try to switch themselves on again by talking to the database directly.
REVOKE INSERT, UPDATE, DELETE ON public.profiles FROM anon, authenticated;

-- 2. Deleting: everything goes, or nothing does -------------------------------------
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
