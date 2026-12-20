-- Auto Campus: made-up data for trying the app.
--
-- Run migrations.sql first. Then run this whole file in the Supabase SQL editor.
-- To take it all out again, run remove_dummy_data.sql.
--
-- * It never creates or changes an admin, and does not touch any setting.
-- * It changes nothing that is already there. Sections, subjects and fees that
--   exist are used as they are.
-- * Either everything is added or nothing is. Running it again adds only what is
--   missing, such as attendance for newer days.
-- * Every id starts with "dddddddd-", and every email address ends with
--   "@demo.example.com". Nobody can receive mail there.
--
-- Signing in as a teacher: the app emails a code, so one teacher needs a real
-- address. Put an address of yours between the quotes below that no account uses
-- yet (with Gmail, yourname+teacher@gmail.com arrives in your own inbox). Then set
-- a password for "Ayesha Khan" under Admin > Teachers. Left empty, no teacher can
-- sign in.

DO $demo$
DECLARE
  teacher_email text := '';

  -- 11 subjects. Each has two teachers, and is taught from one class to another
  -- (1 = Nursery, 2 = Prep, 3 = Class 1 ... 14 = Class 12).
  subject_codes text[] := ARRAY['ART','ENG','URDU','MATHS','GSCI','ISL','SST','COMP','PHY','CHEM','BIO'];
  subject_names text[] := ARRAY['Art','English','Urdu','Mathematics','General Science','Islamiyat',
    'Social Studies','Computer Science','Physics','Chemistry','Biology'];
  first_class int[] := ARRAY[1, 1, 1, 1, 3, 3, 3, 6, 9, 9, 9];
  last_class  int[] := ARRAY[2, 14, 14, 14, 8, 14, 8, 14, 14, 14, 14];
  degrees text[] := ARRAY['B.Ed Early Years','M.A English','M.A Urdu','M.Ed Mathematics','M.Sc General Science',
    'M.A Islamiyat','M.A History','M.Sc Computer Science','M.Sc Physics','M.Sc Chemistry','M.Sc Biology'];

  -- Two for each subject, in the same order. Each is the head of one section.
  teacher_names text[] := ARRAY[
    'Ayesha Khan','Bilal Ahmed', 'Fatima Malik','Hassan Noor', 'Iqra Hussain','Junaid Qureshi',
    'Komal Ansari','Usman Javed', 'Saba Farooq','Nadeem Shah', 'Zeeshan Akhtar','Rabia Chaudhry',
    'Adnan Gill','Saima Yousaf', 'Faisal Raza','Hina Aslam', 'Kamran Siddiqui','Mehwish Tariq',
    'Owais Butt','Sadia Iqbal', 'Rizwan Mehmood','Uzma Sheikh'];

  class_names text[] := ARRAY['Nursery','Prep','Class 1','Class 2','Class 3','Class 4','Class 5',
    'Class 6','Class 7','Class 8','Class 9','Class 10','Class 11','Class 12'];

  boys text[] := ARRAY['Ahmed','Ali','Hamza','Omar','Saad','Zain','Rayyan','Arham','Daniyal','Fahad','Taha',
    'Yousuf','Sami','Ayaan','Ibrahim','Haris','Moiz','Talha','Umair','Shayan','Rehan','Asad','Waleed'];
  girls text[] := ARRAY['Zainab','Maryam','Hira','Areeba','Esha','Laiba','Minahil','Sana','Noor','Nimra',
    'Mahnoor','Hafsa','Aiman','Rida','Sundas','Amna','Alina','Dua','Kinza','Maham','Sidra','Anaya','Bisma'];
  families text[] := ARRAY['Malik','Iqbal','Qureshi','Mehmood','Javed','Rashid','Shah','Butt','Siddiqui',
    'Rehman','Noor','Khan','Raza','Hussain','Sheikh','Ansari','Farooq','Tariq','Aslam'];
  fathers text[] := ARRAY['Muhammad','Imran','Asif','Naveed','Shahid','Iqbal','Abdul','Tariq','Saeed','Khalid',
    'Waseem','Kashif','Salman'];
  mothers text[] := ARRAY['Nadia','Rabia','Farah','Shazia','Lubna','Yasmin','Rubina','Samina','Uzma','Saima','Amina'];
  areas text[] := ARRAY['Gulshan-e-Iqbal','Clifton','North Nazimabad','Saddar','Korangi','Malir','PECHS'];

  routes text[] := ARRAY['Van 1 (Gulshan-e-Iqbal)','Van 2 (Clifton)','Bus 3 (North Nazimabad)',
    'Van 4 (Saddar)','Bus 5 (Korangi)','Van 6 (Malir, not running)'];
  route_seats int[] := ARRAY[18, 18, 40, 18, 40, 18];
  route_fees  int[] := ARRAY[3000, 4500, 3500, 2500, 4000, 3500];

  staff_names text[] := ARRAY['Ghulam Abbas','Parveen Bibi','Imran Shah','Naila Riaz','Shabbir Hussain',
    'Asma Bibi','Rashid Ali','Sajid Hussain'];
  staff_jobs  text[] := ARRAY['Security Guard','Cleaner','Peon','Lab Assistant','Clerk','Accountant','Librarian','Van Driver'];

  -- The school year starts in April.
  school_year text := CASE WHEN extract(month FROM current_date) >= 4
    THEN to_char(current_date, 'YYYY') || '-' || to_char(current_date + interval '1 year', 'YY')
    ELSE to_char(current_date - interval '1 year', 'YYYY') || '-' || to_char(current_date, 'YY') END;

  admin_id uuid;
  class_ids uuid[] := '{}';
  subject_ids uuid[] := '{}';
  teacher_ids uuid[] := '{}';
  vehicle_ids uuid[] := '{}';
  structure_ids uuid[] := '{}';
  structure_fees numeric[] := '{}';

  found_id uuid;
  found_fee numeric;
  login_id uuid;
  head_id uuid;
  v_section uuid;
  v_student uuid;
  v_vehicle uuid;
  v_test uuid;
  v_exam uuid;
  fee record;
  pay numeric;
  percent int;
  section_no int := 0;
  student_no int := 0;
  slot int;
  ability int;
  girl boolean;
  letter text;
  family text;
  key text;
  day date;
  month_start date;
  roll int;
  route int;
BEGIN
  -- A made-up id that is the same each time for the same words.
  CREATE OR REPLACE FUNCTION pg_temp.demo_id(words text) RETURNS uuid LANGUAGE sql IMMUTABLE AS $f$
    SELECT ('dddddddd-' || substr(md5(words), 1, 4) || '-4' || substr(md5(words), 5, 3)
      || '-8' || substr(md5(words), 8, 3) || '-' || substr(md5(words), 11, 12))::uuid
  $f$;
  -- A number from 0 to size - 1 that is the same each time for the same words.
  CREATE OR REPLACE FUNCTION pg_temp.demo_pick(words text, size int) RETURNS int LANGUAGE sql IMMUTABLE AS $f$
    SELECT ('x' || substr(md5(words), 23, 7))::bit(28)::int % size
  $f$;

  -- Payments, fines and the like need somebody who did them.
  SELECT id INTO admin_id FROM public.profiles WHERE role = 'admin' ORDER BY created_at, id LIMIT 1;
  IF admin_id IS NULL THEN
    RAISE EXCEPTION 'There is no admin yet. Create your admin account in the app first, then run this file again.';
  END IF;

  FOR i IN 1..14 LOOP
    SELECT id INTO found_id FROM public.classes WHERE name = class_names[i];
    IF found_id IS NULL THEN
      RAISE EXCEPTION 'The class "%" is missing. Run migrations.sql first, or add this class.', class_names[i];
    END IF;
    class_ids := class_ids || found_id;

    INSERT INTO public.fee_structures (id, class_id, fee_type, amount, academic_year)
    VALUES (pg_temp.demo_id('tuition' || i || school_year), found_id, 'tuition', 3500 + i * 500, school_year)
    ON CONFLICT DO NOTHING;
    SELECT id, amount INTO found_id, found_fee FROM public.fee_structures
    WHERE class_id = class_ids[i] AND fee_type = 'tuition' AND academic_year = school_year;
    structure_ids := structure_ids || found_id;
    structure_fees := structure_fees || found_fee;
  END LOOP;

  FOR i IN 1..cardinality(subject_codes) LOOP
    INSERT INTO public.subjects (id, name, code)
    VALUES (pg_temp.demo_id('subject' || i), subject_names[i], subject_codes[i])
    ON CONFLICT DO NOTHING;
    SELECT id INTO found_id FROM public.subjects WHERE code = subject_codes[i];
    subject_ids := subject_ids || found_id;
  END LOOP;

  -- Transport. The last one is switched off.
  FOR i IN 1..cardinality(routes) LOOP
    vehicle_ids := vehicle_ids || pg_temp.demo_id('vehicle' || i);
    INSERT INTO public.vehicles (id, name, registration_number, capacity, monthly_fee, is_active)
    VALUES (vehicle_ids[i], routes[i], 'DEMO-' || (1100 + i), route_seats[i], route_fees[i], i < 6)
    ON CONFLICT DO NOTHING;
  END LOOP;

  -- Teachers, each with a login. The password is random, so nobody knows it.
  FOR i IN 1..cardinality(teacher_names) LOOP
    login_id := pg_temp.demo_id('login' || i);
    teacher_ids := teacher_ids || pg_temp.demo_id('teacher' || i);
    key := lower(replace(teacher_names[i], ' ', '.')) || '@demo.example.com';

    IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = login_id) THEN
      INSERT INTO auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
        raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
        confirmation_token, recovery_token, email_change_token_new, email_change)
      VALUES ('00000000-0000-0000-0000-000000000000', login_id, 'authenticated', 'authenticated', key,
        extensions.crypt(gen_random_uuid()::text, extensions.gen_salt('bf')), now(),
        '{"provider": "email", "providers": ["email"]}', jsonb_build_object('full_name', teacher_names[i]),
        now(), now(), '', '', '', '');
      INSERT INTO auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
      VALUES (gen_random_uuid(), login_id, login_id::text, 'email',
        jsonb_build_object('sub', login_id, 'email', key, 'email_verified', true), now(), now(), now());
    END IF;

    INSERT INTO public.profiles (id, full_name, email, role, phone)
    VALUES (login_id, teacher_names[i], key, 'teacher', '0311-' || (1001000 + i))
    ON CONFLICT DO NOTHING;
    INSERT INTO public.teachers (id, profile_id, employee_id, qualification, salary)
    VALUES (teacher_ids[i], login_id, 'DEMO-T' || lpad(i::text, 2, '0'), degrees[(i + 1) / 2], 45000 + (i % 8) * 2500)
    ON CONFLICT DO NOTHING;
  END LOOP;

  teacher_email := lower(trim(teacher_email));
  login_id := pg_temp.demo_id('login1');
  IF teacher_email <> '' THEN
    IF EXISTS (SELECT 1 FROM auth.users WHERE lower(email) = teacher_email AND id <> login_id)
      OR EXISTS (SELECT 1 FROM public.profiles WHERE lower(email) = teacher_email AND id <> login_id) THEN
      RAISE EXCEPTION 'An account already uses %. Please put in another address.', teacher_email;
    END IF;
    UPDATE auth.users SET email = teacher_email, updated_at = now() WHERE id = login_id;
    UPDATE auth.identities SET identity_data = identity_data || jsonb_build_object('email', teacher_email)
    WHERE user_id = login_id AND provider = 'email';
    UPDATE public.profiles SET email = teacher_email WHERE id = login_id;
  END IF;

  -- Sections: A for every class, and B from Nursery to Class 6. 6 students in each.
  FOR c IN 1..14 LOOP
    FOREACH letter IN ARRAY CASE WHEN c <= 8 THEN ARRAY['A','B'] ELSE ARRAY['A'] END LOOP
      section_no := section_no + 1;
      slot := CASE WHEN section_no % 2 = 1 THEN 1 ELSE 0 END;
      head_id := teacher_ids[section_no];

      INSERT INTO public.sections (id, class_id, name)
      VALUES (pg_temp.demo_id('section' || c || letter), class_ids[c], letter)
      ON CONFLICT DO NOTHING;
      SELECT id INTO v_section FROM public.sections WHERE class_id = class_ids[c] AND name = letter;

      INSERT INTO public.teacher_sections (id, teacher_id, section_id)
      VALUES (pg_temp.demo_id('in' || section_no || v_section), head_id, v_section)
      ON CONFLICT DO NOTHING;
      INSERT INTO public.section_head_teachers (id, section_id, teacher_id, type, appointed_by)
      VALUES (pg_temp.demo_id('head' || v_section), v_section, head_id, 'permanent', admin_id)
      ON CONFLICT DO NOTHING;

      FOR s IN 1..cardinality(subject_ids) LOOP
        CONTINUE WHEN c NOT BETWEEN first_class[s] AND last_class[s];
        found_id := teacher_ids[s * 2 - slot];
        INSERT INTO public.section_subjects (id, section_id, subject_id)
        VALUES (pg_temp.demo_id('teaches' || v_section || s), v_section, subject_ids[s])
        ON CONFLICT DO NOTHING;
        INSERT INTO public.teacher_sections (id, teacher_id, section_id)
        VALUES (pg_temp.demo_id('in' || (s * 2 - slot) || v_section), found_id, v_section)
        ON CONFLICT DO NOTHING;
        INSERT INTO public.teacher_subjects (id, teacher_id, subject_id, section_id)
        VALUES (pg_temp.demo_id('gives' || v_section || s), found_id, subject_ids[s], v_section)
        ON CONFLICT DO NOTHING;
        -- A test two weeks ago in English and Mathematics.
        IF subject_codes[s] IN ('ENG', 'MATHS') THEN
          INSERT INTO public.tests (id, title, subject_id, section_id, teacher_id, total_marks, test_date)
          VALUES (pg_temp.demo_id('test' || v_section || s), subject_names[s] || ' monthly test', subject_ids[s],
            v_section, found_id, 25, current_date - 14)
          ON CONFLICT DO NOTHING;
        END IF;
      END LOOP;

      v_exam := pg_temp.demo_id('exam' || v_section);
      INSERT INTO public.exams (id, title, section_id, teacher_id, academic_year)
      VALUES (v_exam, 'Mid-term exam', v_section, head_id, school_year)
      ON CONFLICT DO NOTHING;

      FOR n IN 1..6 LOOP
        student_no := student_no + 1;
        v_student := pg_temp.demo_id('student' || student_no);
        girl := (student_no + section_no) % 2 = 0;
        family := families[1 + student_no % 19];
        -- About half of them come by van or bus.
        route := 1 + pg_temp.demo_pick('bus' || student_no, 10);
        v_vehicle := CASE WHEN route <= 5 THEN vehicle_ids[route] END;

        INSERT INTO public.students (id, roll_number, full_name, email, father_name, mother_name, date_of_birth,
          gender, address, phone, section_id, vehicle_id, uses_transport, status, admitted_at)
        VALUES (v_student,
          CASE c WHEN 1 THEN 'N' WHEN 2 THEN 'P' ELSE (c - 2)::text END || letter || '-' || lpad(n::text, 2, '0'),
          (CASE WHEN girl THEN girls ELSE boys END)[1 + student_no % 23] || ' ' || family,
          'student' || lpad(student_no::text, 3, '0') || '@demo.example.com',
          fathers[1 + student_no % 13] || ' ' || family,
          mothers[1 + student_no % 11] || ' ' || family,
          make_date(extract(year FROM current_date)::int - 3 - c, 1 + student_no % 12, 1 + student_no % 28),
          CASE WHEN girl THEN 'Female' ELSE 'Male' END,
          'House ' || (10 + student_no) || ', Street ' || (1 + student_no % 15) || ', ' || areas[1 + student_no % 7] || ', Karachi',
          '0321-' || (7001000 + student_no),
          v_section, v_vehicle, v_vehicle IS NOT NULL, 'active',
          make_date(left(school_year, 4)::int, 4, 1))
        ON CONFLICT DO NOTHING;

        -- A few get money off. This comes before the fees, which use it.
        percent := CASE WHEN student_no % 15 = 0 THEN 50 WHEN student_no % 15 = 7 THEN 25 ELSE 0 END;
        IF percent > 0 THEN
          INSERT INTO public.student_scholarships (id, student_id, scholarship_percent, reason, granted_by, academic_year)
          VALUES (pg_temp.demo_id('scholarship' || student_no || school_year), v_student, percent,
            CASE percent WHEN 50 THEN 'Top of the class' ELSE 'Brother or sister at the school' END, admin_id, school_year)
          ON CONFLICT DO NOTHING;
        END IF;

        -- Some students are strong and some are weak, in everything.
        ability := 40 + pg_temp.demo_pick('ability' || student_no, 50);
        FOR s IN 1..cardinality(subject_ids) LOOP
          CONTINUE WHEN c NOT BETWEEN first_class[s] AND last_class[s];
          INSERT INTO public.student_subjects (id, student_id, subject_id)
          VALUES (pg_temp.demo_id('learns' || student_no || '-' || s), v_student, subject_ids[s])
          ON CONFLICT DO NOTHING;
          INSERT INTO public.exam_marks (id, exam_id, student_id, subject_id, total_marks, obtained_marks)
          VALUES (pg_temp.demo_id('exam mark' || student_no || '-' || s), v_exam, v_student, subject_ids[s], 100,
            ability - 10 + pg_temp.demo_pick('exam mark' || student_no || '-' || s, 21))
          ON CONFLICT DO NOTHING;
          IF subject_codes[s] IN ('ENG', 'MATHS') THEN
            v_test := pg_temp.demo_id('test' || v_section || s);
            INSERT INTO public.test_marks (id, test_id, student_id, obtained_marks)
            VALUES (pg_temp.demo_id('test mark' || student_no || '-' || s), v_test, v_student,
              round((ability - 10 + pg_temp.demo_pick('test mark' || student_no || '-' || s, 21)) / 4.0))
            ON CONFLICT DO NOTHING;
          END IF;
        END LOOP;

        -- Attendance: the weekdays of the last three weeks, without today.
        FOR day IN SELECT d::date FROM generate_series(current_date - 21, current_date - 1, interval '1 day') d
          WHERE extract(isodow FROM d) < 6
        LOOP
          -- One in eleven is often away.
          roll := pg_temp.demo_pick('day' || student_no || day, 100) - CASE WHEN student_no % 11 = 0 THEN 30 ELSE 0 END;
          INSERT INTO public.student_attendance (id, student_id, section_id, date, status, marked_by)
          VALUES (pg_temp.demo_id('day' || student_no || day), v_student, v_section, day,
            (CASE WHEN roll < 5 THEN 'absent' WHEN roll < 8 THEN 'leave' ELSE 'present' END)::public.attendance_status,
            head_id)
          ON CONFLICT DO NOTHING;
        END LOOP;

        -- Fees of this month and the two before it: tuition, and transport.
        FOR back IN 0..2 LOOP
          month_start := (date_trunc('month', current_date) - make_interval(months => back))::date;
          pay := structure_fees[c] * percent / 100;
          INSERT INTO public.student_fees (id, student_id, fee_structure_id, month, year, gross_amount,
            scholarship_discount, net_amount, due_date)
          VALUES (pg_temp.demo_id('tuition fee' || student_no || month_start), v_student, structure_ids[c],
            extract(month FROM month_start)::int, extract(year FROM month_start)::int,
            structure_fees[c], pay, structure_fees[c] - pay, month_start + 9)
          ON CONFLICT DO NOTHING;
          IF v_vehicle IS NOT NULL THEN
            INSERT INTO public.student_fees (id, student_id, vehicle_id, month, year, gross_amount, net_amount, due_date)
            VALUES (pg_temp.demo_id('van fee' || student_no || month_start), v_student, v_vehicle,
              extract(month FROM month_start)::int, extract(year FROM month_start)::int,
              route_fees[route], route_fees[route], month_start + 9)
            ON CONFLICT DO NOTHING;
          END IF;
        END LOOP;
      END LOOP;
    END LOOP;
  END LOOP;

  -- Payments: most older fees are paid, and about half of this month's.
  FOR fee IN
    SELECT f.id, f.net_amount, f.due_date,
      pg_temp.demo_pick('payment' || f.id, 10)
        + CASE WHEN f.due_date >= date_trunc('month', current_date) THEN 3 ELSE 0 END AS luck
    FROM public.student_fees f
    WHERE f.id::text LIKE 'dddddddd-%' AND f.status = 'pending' AND f.net_amount > 0
      AND NOT EXISTS (SELECT 1 FROM public.fee_payments p WHERE p.student_fee_id = f.id)
  LOOP
    CONTINUE WHEN fee.luck >= 9;
    pay := CASE WHEN fee.luck < 7 THEN fee.net_amount ELSE round(fee.net_amount / 2) END;
    INSERT INTO public.fee_payments (id, student_fee_id, amount_paid, payment_date, received_by)
    VALUES (pg_temp.demo_id('payment' || fee.id), fee.id, pay, least(fee.due_date - fee.luck, current_date), admin_id);
    UPDATE public.student_fees
    SET status = (CASE WHEN fee.luck < 7 THEN 'paid' ELSE 'partial' END)::public.fee_status
    WHERE id = fee.id;
  END LOOP;

  -- Fines. Every second one is paid.
  FOR i IN 1..8 LOOP
    INSERT INTO public.student_fines (id, student_id, amount, reason, imposed_by, is_paid, paid_at)
    VALUES (pg_temp.demo_id('fine' || i), pg_temp.demo_id('student' || i * 13), 100 * (1 + i % 4),
      (ARRAY['Late library book','Broken window','Came late three times','Lost ID card'])[1 + i % 4],
      admin_id, i % 2 = 0, CASE WHEN i % 2 = 0 THEN now() END)
    ON CONFLICT DO NOTHING;
  END LOOP;

  -- Teacher attendance.
  FOR day IN SELECT d::date FROM generate_series(current_date - 21, current_date - 1, interval '1 day') d
    WHERE extract(isodow FROM d) < 6
  LOOP
    FOR i IN 1..cardinality(teacher_ids) LOOP
      roll := pg_temp.demo_pick('teacher day' || i || day, 100);
      INSERT INTO public.teacher_attendance (id, teacher_id, date, status, marked_by)
      VALUES (pg_temp.demo_id('teacher day' || i || day), teacher_ids[i], day,
        (CASE WHEN roll < 3 THEN 'absent' WHEN roll < 7 THEN 'leave' ELSE 'present' END)::public.attendance_status,
        admin_id)
      ON CONFLICT DO NOTHING;
    END LOOP;
  END LOOP;

  -- Other staff, and a principal if there is none yet.
  FOR i IN 1..cardinality(staff_names) LOOP
    INSERT INTO public.support_staff (id, full_name, phone, designation, salary)
    VALUES (pg_temp.demo_id('staff' || i), staff_names[i], '0300-' || (1112200 + i), staff_jobs[i], 24000 + i * 1500)
    ON CONFLICT DO NOTHING;
  END LOOP;
  INSERT INTO public.principal (id, full_name, phone, email, qualification, salary)
  SELECT pg_temp.demo_id('principal'), 'Dr. Saima Qureshi', '0305-6667788', 'principal@demo.example.com', 'PhD Education', 120000
  WHERE NOT EXISTS (SELECT 1 FROM public.principal);

  -- The last two months: salaries and running costs. This month is left open.
  FOR back IN 1..2 LOOP
    month_start := (date_trunc('month', current_date) - make_interval(months => back))::date;
    INSERT INTO public.salary_payments (id, employee_type, employee_id, month, year, base_salary, bonus, total_amount, paid_at)
    SELECT pg_temp.demo_id('salary' || who.id || month_start), who.type, who.id,
      extract(month FROM month_start)::int, extract(year FROM month_start)::int,
      who.salary, 0, who.salary, month_start + interval '1 month'
    FROM (
      SELECT 'teacher' AS type, id, salary FROM public.teachers
      UNION ALL SELECT 'support_staff', id, salary FROM public.support_staff
      UNION ALL SELECT 'principal', id, salary FROM public.principal
    ) who
    WHERE who.id::text LIKE 'dddddddd-%'
    ON CONFLICT DO NOTHING;

    FOR i IN 1..4 LOOP
      INSERT INTO public.maintenance_costs (id, title, amount, month, year, category)
      VALUES (pg_temp.demo_id('cost' || i || month_start),
        (ARRAY['Electricity bill','Van repairs','Classroom paint','Cleaning supplies'])[i],
        (ARRAY[38000, 14500, 22000, 6500])[i] + 500 * back,
        extract(month FROM month_start)::int, extract(year FROM month_start)::int,
        (ARRAY['Utilities','Transport','Repairs','Supplies'])[i])
      ON CONFLICT DO NOTHING;
    END LOOP;
  END LOOP;

  -- Applications: four waiting and one refused.
  FOR i IN 1..5 LOOP
    INSERT INTO public.admissions (id, student_name, father_name, mother_name, date_of_birth, gender, phone, email,
      address, class_id, previous_school, status, submitted_at, reviewed_at, reviewed_by, rejection_reason)
    VALUES (pg_temp.demo_id('application' || i),
      (ARRAY['Musa Khalid','Anam Saleem','Rohaan Aziz','Fariha Zaman','Daud Nawaz'])[i],
      (ARRAY['Khalid Mahmood','Saleem Akhtar','Aziz Rahman','Zaman Ali','Nawaz Khan'])[i],
      (ARRAY['Nazia Khalid','Shaista Saleem','Humaira Aziz','Tahira Zaman','Fozia Nawaz'])[i],
      make_date(extract(year FROM current_date)::int - 3 - i, 2 * i, 10 + i),
      CASE WHEN i % 2 = 0 THEN 'Female' ELSE 'Male' END,
      '0333-' || (5551000 + i), 'applicant' || i || '@demo.example.com', 'Street ' || i || ', ' || areas[i] || ', Karachi',
      class_ids[i], CASE WHEN i > 2 THEN 'Little Stars School' END,
      (CASE WHEN i = 5 THEN 'rejected' ELSE 'pending' END)::public.admission_status,
      now() - make_interval(days => i * 2),
      CASE WHEN i = 5 THEN now() END, CASE WHEN i = 5 THEN admin_id END, CASE WHEN i = 5 THEN 'No free places in this class.' END)
    ON CONFLICT DO NOTHING;
  END LOOP;
END $demo$;
