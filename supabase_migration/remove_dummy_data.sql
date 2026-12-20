-- Auto Campus: takes out everything dummy_data.sql added.
--
-- Run this whole file in the Supabase SQL editor. Supabase warns that it deletes
-- things, which is the point. Your admins, settings and own records stay.
--
-- It also removes what was added to the made-up people and sections later, in the
-- app: marks, attendance, fees, payments, tests and so on.
--
-- If something of yours still needs the made-up data, such as a real student in a
-- made-up section, it stops with an error and removes nothing. Move or delete that
-- record first, then run this file again.

DO $demo$
DECLARE
  people uuid[];
  staff uuid[];
  places uuid[];
BEGIN
  -- A student made from a made-up application has an id of its own, but its email.
  SELECT coalesce(array_agg(id), '{}') INTO people FROM public.students
  WHERE id::text LIKE 'dddddddd-%' OR email LIKE '%@demo.example.com';
  SELECT coalesce(array_agg(id), '{}') INTO staff FROM public.teachers WHERE id::text LIKE 'dddddddd-%';
  SELECT coalesce(array_agg(id), '{}') INTO places FROM public.sections WHERE id::text LIKE 'dddddddd-%';

  -- These two would otherwise be emptied without a word.
  IF EXISTS (SELECT 1 FROM public.students WHERE vehicle_id::text LIKE 'dddddddd-%' AND id <> ALL (people)) THEN
    RAISE EXCEPTION 'A student of yours uses a made-up van or bus. Change that student''s transport first. Nothing was removed.';
  END IF;
  IF EXISTS (SELECT 1 FROM public.section_subjects WHERE subject_id::text LIKE 'dddddddd-%'
    AND id::text NOT LIKE 'dddddddd-%' AND section_id <> ALL (places)) THEN
    RAISE EXCEPTION 'A section of yours uses a made-up subject. Take that subject off the section first. Nothing was removed.';
  END IF;

  -- Everything about the made-up students.
  DELETE FROM public.fee_payments WHERE student_fee_id IN (SELECT id FROM public.student_fees WHERE student_id = ANY (people));
  DELETE FROM public.student_fees WHERE student_id = ANY (people);
  DELETE FROM public.student_fines WHERE student_id = ANY (people);
  DELETE FROM public.student_scholarships WHERE student_id = ANY (people);
  DELETE FROM public.student_attendance WHERE student_id = ANY (people);
  DELETE FROM public.test_marks WHERE student_id = ANY (people);
  DELETE FROM public.exam_marks WHERE student_id = ANY (people);
  DELETE FROM public.student_subjects WHERE student_id = ANY (people);
  DELETE FROM public.students WHERE id = ANY (people);

  -- Everything about the made-up teachers and sections.
  DELETE FROM public.tests WHERE teacher_id = ANY (staff) OR section_id = ANY (places);
  DELETE FROM public.exams WHERE teacher_id = ANY (staff) OR section_id = ANY (places);
  DELETE FROM public.section_head_teachers WHERE teacher_id = ANY (staff) OR section_id = ANY (places);
  DELETE FROM public.teacher_subjects WHERE teacher_id = ANY (staff) OR section_id = ANY (places);
  DELETE FROM public.teacher_sections WHERE teacher_id = ANY (staff) OR section_id = ANY (places);
  DELETE FROM public.teacher_attendance WHERE teacher_id = ANY (staff);
  DELETE FROM public.salary_payments WHERE employee_id::text LIKE 'dddddddd-%';
  DELETE FROM public.teachers WHERE id = ANY (staff);
  DELETE FROM public.profiles WHERE id::text LIKE 'dddddddd-%' AND role = 'teacher';
  DELETE FROM auth.users WHERE id::text LIKE 'dddddddd-%';

  -- The rest.
  DELETE FROM public.section_subjects WHERE id::text LIKE 'dddddddd-%' OR section_id = ANY (places);
  DELETE FROM public.sections WHERE id = ANY (places);
  DELETE FROM public.fee_structures WHERE id::text LIKE 'dddddddd-%';
  DELETE FROM public.subjects WHERE id::text LIKE 'dddddddd-%';
  DELETE FROM public.vehicles WHERE id::text LIKE 'dddddddd-%';
  DELETE FROM public.support_staff WHERE id::text LIKE 'dddddddd-%';
  DELETE FROM public.principal WHERE id::text LIKE 'dddddddd-%';
  DELETE FROM public.maintenance_costs WHERE id::text LIKE 'dddddddd-%';
  DELETE FROM public.admissions WHERE id::text LIKE 'dddddddd-%';
END $demo$;
