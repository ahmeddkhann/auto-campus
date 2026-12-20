-- Phase 9: AI chat for teachers, with their own documents.
-- See docs/phase9_plan.md. Run this once in the Supabase SQL editor, after
-- phase8_documents.sql and before the new version goes live.
--
-- No row is changed or deleted, and running it twice does no harm.

BEGIN;
SET LOCAL search_path = public, extensions;

-- 1. Changes a teacher asked for in the chat ----------------------------------------

ALTER TABLE public.ai_actions DROP CONSTRAINT IF EXISTS ai_actions_source_check;
ALTER TABLE public.ai_actions ADD CONSTRAINT ai_actions_source_check
  CHECK (source IN ('admin_chat', 'admission_review', 'webhook', 'teacher_chat'));

-- 2. Documents of one teacher -----------------------------------------------------
-- They belong to the person in `created_by`, and nobody else gets answers from them.

ALTER TABLE public.school_documents
  DROP CONSTRAINT IF EXISTS school_documents_audience_check;
ALTER TABLE public.school_documents ADD CONSTRAINT school_documents_audience_check
  CHECK (audience IN ('public', 'admin', 'teacher'));

-- 3. Space ----------------------------------------------------------------------
-- One teacher: 20 MB and 500 pieces. All teachers: 100 MB and 2,500 pieces, so
-- half of the room always stays for the school. Also in lib/documents/limits.ts.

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

-- 4. Searching --------------------------------------------------------------------
-- With `p_owner`, also the documents of that one teacher. Without it nothing changes.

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

REVOKE ALL ON FUNCTION public.search_school_documents(text, text[], integer, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.search_school_documents(text, text[], integer, uuid)
  TO service_role;

COMMIT;

-- Lets the app's server see the changes at once.
NOTIFY pgrst, 'reload schema';
