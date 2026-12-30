-- ============================================================================
-- Admission Schema Repair & Additive Column Patch (Non-Destructive)
-- Safe to run if `profiles`, `applications`, or `application_education`
-- already existed with an older column set before running 20261229000001.
-- ============================================================================

-- Ensure required columns exist on public.profiles
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'profiles'
  ) THEN
    ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS email TEXT;
    ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS full_name TEXT;
    ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS phone TEXT;
    ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS country_code TEXT;
    ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS country TEXT;
    ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS city TEXT;
    ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS full_address TEXT;
    ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS age INTEGER;
    ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS preferred_language TEXT NOT NULL DEFAULT 'en';
    ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'student';
    ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;
    ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS is_approved BOOLEAN NOT NULL DEFAULT FALSE;
    ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS avatar_path TEXT;
    ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
    ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
  END IF;
END $$;

-- Ensure required columns exist on public.applications
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'applications'
  ) THEN
    ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS idempotency_key TEXT;
    ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS country_code TEXT;
    ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS city TEXT;
    ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS full_address TEXT;
    ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS age INTEGER;
    ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS preferred_language TEXT NOT NULL DEFAULT 'en';
    ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS guardian_name TEXT;
    ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS guardian_phone TEXT;
    ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS guardian_relation TEXT;
    ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS course_id UUID;
    ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS course_slug TEXT;
    ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS course_title_snapshot TEXT;
    ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS preferred_timing TEXT;
    ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS qualification TEXT;
    ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS experience_years TEXT;
    ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS specialization TEXT;
    ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS languages_known TEXT[] NOT NULL DEFAULT '{}';
    ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS photo_path TEXT;
    ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS cv_path TEXT;
    ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS certificate_paths TEXT[] NOT NULL DEFAULT '{}';
    ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS message TEXT;
    ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS is_flagged BOOLEAN NOT NULL DEFAULT FALSE;
    ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS submitted_from_ip INET;
  END IF;
END $$;

-- Ensure private storage buckets exist with correct limits
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('admission-photos', 'admission-photos', FALSE, 2097152, ARRAY['image/jpeg', 'image/png']),
  ('admission-documents', 'admission-documents', FALSE, 5242880, ARRAY['application/pdf', 'image/jpeg', 'image/png'])
ON CONFLICT (id) DO UPDATE SET
  public = FALSE,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Refresh PostgREST schema cache so newly added columns/tables are immediately visible
NOTIFY pgrst, 'reload schema';

-- ============================================================================
-- READ-ONLY LIVE VERIFICATION QUERIES (run separately in Supabase SQL Editor)
-- ============================================================================
-- 1) Check required tables exist:
--    SELECT table_name FROM information_schema.tables
--    WHERE table_schema = 'public'
--      AND table_name IN ('profiles', 'applications', 'application_education', 'admission_rate_limits', 'courses');
--
-- 2) Check columns and types on profiles & applications:
--    SELECT table_name, column_name, data_type, is_nullable
--    FROM information_schema.columns
--    WHERE table_schema = 'public'
--      AND table_name IN ('profiles', 'applications', 'application_education')
--    ORDER BY table_name, ordinal_position;
--
-- 3) Check courses.id type (must be uuid to match applications.course_id):
--    SELECT column_name, data_type FROM information_schema.columns
--    WHERE table_schema = 'public' AND table_name = 'courses' AND column_name IN ('id', 'slug', 'title');
--
-- 4) Check private storage buckets exist:
--    SELECT id, public, file_size_limit, allowed_mime_types
--    FROM storage.buckets
--    WHERE id IN ('admission-photos', 'admission-documents', 'admission-files');
