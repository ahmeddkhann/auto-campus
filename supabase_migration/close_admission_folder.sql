-- Parents' documents now use one-time upload addresses made by our server.
-- This removes the old rule that let anyone put files into the `documents`
-- bucket without the form. Safe to run more than once. Deletes no files.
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
