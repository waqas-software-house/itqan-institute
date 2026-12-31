-- ============================================================================
-- SUPERSEDED MIGRATION — INTENTIONAL NO-OP
-- ============================================================================
-- This migration (`20261229000001_unified_admission_system.sql`) assumed
-- `public.profiles.id = auth.users.id`, which conflicts with the verified live
-- legacy `public.profiles` schema (`user_id NOT NULL REFERENCES public.users(id)`).
--
-- It has been neutralized so it cannot accidentally execute conflicting DDL
-- during `supabase db push` or manual runs.
--
-- Use instead:
--   supabase/migrations/20261231000001_fix_admission_profiles_and_schema.sql
-- ============================================================================

DO $$
BEGIN
  RAISE NOTICE 'SKIPPED superseded migration 20261229000001_unified_admission_system.sql — superseded by 20261231000001_fix_admission_profiles_and_schema.sql';
END $$;
