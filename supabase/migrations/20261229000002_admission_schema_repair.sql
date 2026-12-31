-- ============================================================================
-- SUPERSEDED MIGRATION — INTENTIONAL NO-OP
-- ============================================================================
-- This migration (`20261229000002_admission_schema_repair.sql`) targeted the
-- legacy `public.profiles` table and has been superseded by:
--   supabase/migrations/20261231000001_fix_admission_profiles_and_schema.sql
--
-- It has been neutralized so it cannot accidentally execute conflicting DDL
-- during `supabase db push` or manual runs.
-- ============================================================================

DO $$
BEGIN
  RAISE NOTICE 'SKIPPED superseded migration 20261229000002_admission_schema_repair.sql — superseded by 20261231000001_fix_admission_profiles_and_schema.sql';
END $$;
