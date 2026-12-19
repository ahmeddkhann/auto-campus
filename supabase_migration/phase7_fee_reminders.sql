-- Phase 7, step 7: remembers when a fee reminder was emailed, so that the same
-- parent is never emailed twice for the same fee within a week.
-- Safe to run more than once. Nothing existing is changed.

alter table public.student_fees
  add column if not exists reminded_at timestamptz;
