-- Phase 8: school documents for the AI. See docs/phase8_plan.md.
-- Run this once in the Supabase SQL editor.
--
-- It only adds one column, two tables, some functions and one private storage
-- bucket. Nothing is changed or deleted, and running it twice does no harm.

BEGIN;

-- Searching by meaning. Supabase keeps extensions in their own schema.
CREATE SCHEMA IF NOT EXISTS extensions;
CREATE EXTENSION IF NOT EXISTS vector WITH SCHEMA extensions;
SET LOCAL search_path = public, extensions;

-- 1. The switch --------------------------------------------------------------

ALTER TABLE public.ai_settings
  ADD COLUMN IF NOT EXISTS documents_enabled boolean NOT NULL DEFAULT false;

-- 2. Documents and their pieces of text ----------------------------------------

CREATE TABLE IF NOT EXISTS public.school_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  -- public: anyone may get answers from it. admin: only the admin chat.
  audience text NOT NULL DEFAULT 'admin' CHECK (audience IN ('public', 'admin')),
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

-- 3. Space: 200 MB of files and 5,000 pieces -------------------------------------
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

-- 4. Processing --------------------------------------------------------------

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
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('school_documents'));
  PERFORM 1 FROM school_documents
    WHERE id = p_document AND run_id = p_run AND deleted_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'not_yours';
  END IF;

  DELETE FROM document_pieces WHERE document_id = p_document;
  IF (SELECT count(*) FROM document_pieces) + jsonb_array_length(p_pieces) > 5000 THEN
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
    pieces_total = jsonb_array_length(p_pieces),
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

-- 5. Searching ---------------------------------------------------------------
-- The app's server says which kinds of document the person may use. With at most
-- 5,000 pieces a plain search is fast and always finds the closest ones.

CREATE OR REPLACE FUNCTION public.search_school_documents(
  p_question text,
  p_audiences text[],
  p_limit integer DEFAULT 6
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
    AND doc.audience = ANY (p_audiences)
    AND piece.embedding IS NOT NULL
  ORDER BY piece.embedding <=> p_question::vector(384)
  LIMIT p_limit;
$$;

-- 6. Files ---------------------------------------------------------------------
-- Private: files are only reached through the app.

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('school-documents', 'school-documents', false, 20971520, ARRAY['application/pdf'])
ON CONFLICT (id) DO NOTHING;

-- 7. Only the app's server may use all this --------------------------------------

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
    'search_school_documents(text, text[], integer)'
  ] LOOP
    EXECUTE 'REVOKE ALL ON FUNCTION public.' || item || ' FROM PUBLIC, anon, authenticated';
    EXECUTE 'GRANT EXECUTE ON FUNCTION public.' || item || ' TO service_role';
  END LOOP;
END $$;

COMMIT;

-- Lets the app's server see the new functions at once.
NOTIFY pgrst, 'reload schema';
