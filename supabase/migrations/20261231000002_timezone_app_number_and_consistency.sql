-- ============================================================================
-- Migration: 20261231000002_timezone_app_number_and_consistency.sql
-- Purpose:
--   Safe, idempotent, additive consistency migration for environments that
--   already applied 20261231000001:
--     1. Updates `public.generate_application_number()` so future application
--        numbers use the configured `Asia/Karachi` (PKT) year boundary while
--        preserving every existing application number untouched.
--     2. Adds a unique index on `public.enrollments (student_id, course_id)`
--        ONLY if the table exists and currently contains zero duplicates.
--        If duplicates exist, it raises a NOTICE and skips index creation so
--        no existing record is deleted or modified automatically.
--     3. Adds helpful read-only indexes for dashboard stats and sync queries.
--
-- Safety:
--   - Single transaction (`BEGIN; ... COMMIT;`).
--   - Zero deletions, zero truncation, zero automatic email-based merges.
-- ============================================================================

BEGIN;

-- 1. Ensure future ITQ-YYYY-XXXXXX application numbers use Asia/Karachi year
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relname = 'application_number_seq'
  ) THEN
    CREATE OR REPLACE FUNCTION public.generate_application_number()
    RETURNS TEXT
    LANGUAGE plpgsql
    SECURITY DEFINER
    SET search_path = public, pg_temp
    AS $fn$
    DECLARE
      next_val BIGINT;
    BEGIN
      next_val := nextval('public.application_number_seq');
      RETURN 'ITQ-' || TO_CHAR(NOW() AT TIME ZONE 'Asia/Karachi', 'YYYY') || '-' || LPAD(next_val::TEXT, 6, '0');
    END;
    $fn$;

    REVOKE ALL ON FUNCTION public.generate_application_number() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.generate_application_number() TO service_role;
  ELSE
    RAISE NOTICE 'Skipping generate_application_number(): application_number_seq not found.';
  END IF;
END $$;

-- 2. Guard against duplicate enrollments (non-destructive)
DO $$
DECLARE
  dup_count BIGINT;
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'enrollments'
  ) THEN
    SELECT COUNT(*) INTO dup_count
    FROM (
      SELECT student_id, course_id
      FROM public.enrollments
      WHERE student_id IS NOT NULL AND course_id IS NOT NULL
      GROUP BY student_id, course_id
      HAVING COUNT(*) > 1
    ) d;

    IF dup_count = 0 THEN
      CREATE UNIQUE INDEX IF NOT EXISTS idx_enrollments_student_course_unique
        ON public.enrollments (student_id, course_id)
        WHERE student_id IS NOT NULL AND course_id IS NOT NULL;
    ELSE
      RAISE NOTICE 'Found % duplicate (student_id, course_id) pair(s) in public.enrollments. Run supabase/scripts/reconcile_legacy_data.sql to review before adding unique index.', dup_count;
    END IF;
  END IF;
END $$;

-- 3. Optional performance indexes for global status & payment summary queries
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'applications'
  ) THEN
    CREATE INDEX IF NOT EXISTS idx_applications_status_type
      ON public.applications (status, applicant_type);
    CREATE INDEX IF NOT EXISTS idx_applications_created_at_desc
      ON public.applications (created_at DESC);
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'payments'
  ) THEN
    CREATE INDEX IF NOT EXISTS idx_payments_status_paid_at
      ON public.payments (status, paid_at DESC);
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'sessions'
  ) THEN
    CREATE INDEX IF NOT EXISTS idx_sessions_scheduled_date_time
      ON public.sessions (scheduled_date, scheduled_time);
  END IF;
END $$;

COMMIT;
