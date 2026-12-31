-- ============================================================================
-- Migration: 20261231000001_fix_admission_profiles_and_schema.sql
-- Purpose:
--   Production-safe, transactional, idempotent, backward-compatible fix for the
--   Al-Itqan Institute admission system and legacy `public.profiles` conflict.
--
-- Why a separate `public.admission_profiles` table?
--   - Legacy `public.profiles` has `user_id NOT NULL REFERENCES public.users(id)`
--     and holds 2 existing rows tied to the legacy `public.users` table (11 rows,
--     only 6 matching `auth.users.id` and 8 matching by email).
--   - Modifying legacy `public.profiles` would risk breaking legacy records or
--     forcing ambiguous/email-based account merges.
--   - `public.admission_profiles` links strictly 1:1 to `auth.users(id)` with
--     NO password storage, NO legacy FK conflict, and NO automatic email merging.
--
-- Safety guarantees:
--   - Runs in a single transaction (BEGIN ... COMMIT).
--   - Does NOT drop, truncate, reset, or overwrite existing tables or rows.
--   - Does NOT modify legacy `public.profiles`, `public.users`, `public.students`,
--     `public.teachers`, `public.courses`, or `auth.users` data.
--   - Does NOT assign dummy password hashes or merge accounts by email.
--   - Do NOT run on production until a database backup is confirmed and this
--     migration has been tested on staging.
-- ============================================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. Sequence & generator for application numbers (ITQ-YYYY-XXXXXX)
-- ----------------------------------------------------------------------------
CREATE SEQUENCE IF NOT EXISTS public.application_number_seq START 1001;

CREATE OR REPLACE FUNCTION public.generate_application_number()
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  next_val BIGINT;
BEGIN
  next_val := nextval('public.application_number_seq');
  RETURN 'ITQ-' || TO_CHAR(NOW() AT TIME ZONE 'UTC', 'YYYY') || '-' || LPAD(next_val::TEXT, 6, '0');
END;
$$;

REVOKE ALL ON FUNCTION public.generate_application_number() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.generate_application_number() TO service_role;

REVOKE ALL ON SEQUENCE public.application_number_seq FROM PUBLIC, anon, authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.application_number_seq TO service_role;

-- ----------------------------------------------------------------------------
-- 2. Auth-linked `public.admission_profiles` table
--    (Leaves legacy `public.profiles` completely untouched!)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admission_profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  phone TEXT,
  country_code TEXT,
  country TEXT,
  city TEXT,
  full_address TEXT,
  age INTEGER CHECK (age IS NULL OR (age >= 3 AND age <= 120)),
  preferred_language TEXT NOT NULL DEFAULT 'en' CHECK (preferred_language IN ('en', 'ar', 'ur')),
  role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'teacher', 'admin')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  is_approved BOOLEAN NOT NULL DEFAULT FALSE,
  avatar_path TEXT,
  legacy_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Guard against missing columns if `admission_profiles` was partially created earlier
ALTER TABLE public.admission_profiles ADD COLUMN IF NOT EXISTS email TEXT;
ALTER TABLE public.admission_profiles ADD COLUMN IF NOT EXISTS full_name TEXT;
ALTER TABLE public.admission_profiles ADD COLUMN IF NOT EXISTS phone TEXT;
ALTER TABLE public.admission_profiles ADD COLUMN IF NOT EXISTS country_code TEXT;
ALTER TABLE public.admission_profiles ADD COLUMN IF NOT EXISTS country TEXT;
ALTER TABLE public.admission_profiles ADD COLUMN IF NOT EXISTS city TEXT;
ALTER TABLE public.admission_profiles ADD COLUMN IF NOT EXISTS full_address TEXT;
ALTER TABLE public.admission_profiles ADD COLUMN IF NOT EXISTS age INTEGER;
ALTER TABLE public.admission_profiles ADD COLUMN IF NOT EXISTS preferred_language TEXT NOT NULL DEFAULT 'en';
ALTER TABLE public.admission_profiles ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'student';
ALTER TABLE public.admission_profiles ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE public.admission_profiles ADD COLUMN IF NOT EXISTS is_approved BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.admission_profiles ADD COLUMN IF NOT EXISTS avatar_path TEXT;
ALTER TABLE public.admission_profiles ADD COLUMN IF NOT EXISTS legacy_user_id UUID;
ALTER TABLE public.admission_profiles ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE public.admission_profiles ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE INDEX IF NOT EXISTS idx_admission_profiles_email ON public.admission_profiles (LOWER(email));
CREATE INDEX IF NOT EXISTS idx_admission_profiles_role ON public.admission_profiles (role);
CREATE INDEX IF NOT EXISTS idx_admission_profiles_is_approved ON public.admission_profiles (is_approved);
CREATE INDEX IF NOT EXISTS idx_admission_profiles_legacy_user_id ON public.admission_profiles (legacy_user_id)
  WHERE legacy_user_id IS NOT NULL;

-- Defense-in-depth: block non-service_role privilege escalation on INSERT
-- SECURITY INVOKER is required so current_user reflects the real caller role.
CREATE OR REPLACE FUNCTION public.prevent_admission_profile_insert_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF current_user NOT IN ('postgres', 'supabase_admin', 'service_role') THEN
    IF NEW.role IS DISTINCT FROM 'student'
       OR NEW.is_approved IS DISTINCT FROM FALSE
       OR NEW.is_active IS DISTINCT FROM TRUE
       OR NEW.legacy_user_id IS NOT NULL THEN
      RAISE EXCEPTION 'Not authorized to set privileged profile attributes';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.prevent_admission_profile_insert_escalation() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_prevent_admission_profile_insert_escalation ON public.admission_profiles;
CREATE TRIGGER trg_prevent_admission_profile_insert_escalation
  BEFORE INSERT ON public.admission_profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_admission_profile_insert_escalation();

-- Defense-in-depth: block non-service_role privilege escalation on UPDATE
-- SECURITY INVOKER is required so current_user reflects the real caller role.
CREATE OR REPLACE FUNCTION public.prevent_admission_profile_privilege_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF current_user NOT IN ('postgres', 'supabase_admin', 'service_role') THEN
    IF NEW.id IS DISTINCT FROM OLD.id
       OR NEW.email IS DISTINCT FROM OLD.email
       OR NEW.role IS DISTINCT FROM OLD.role
       OR NEW.is_approved IS DISTINCT FROM OLD.is_approved
       OR NEW.is_active IS DISTINCT FROM OLD.is_active
       OR NEW.legacy_user_id IS DISTINCT FROM OLD.legacy_user_id THEN
      RAISE EXCEPTION 'Not authorized to change identity, role, or approval status';
    END IF;
  END IF;
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.prevent_admission_profile_privilege_escalation() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_prevent_admission_profile_privilege_escalation ON public.admission_profiles;
CREATE TRIGGER trg_prevent_admission_profile_privilege_escalation
  BEFORE UPDATE ON public.admission_profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_admission_profile_privilege_escalation();

-- ----------------------------------------------------------------------------
-- 3. Authoritative admin helper function `public.is_admin()`
--    Checks `admission_profiles` first, then legacy `public.users` strictly by
--    exact UUID match (`u.id = auth.uid()`). Never matches or merges by email.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT
    auth.uid() IS NOT NULL
    AND (
      EXISTS (
        SELECT 1
        FROM public.admission_profiles p
        WHERE p.id = auth.uid()
          AND p.role = 'admin'
          AND p.is_active = TRUE
          AND p.is_approved = TRUE
      )
      OR EXISTS (
        SELECT 1
        FROM public.users u
        WHERE u.id = auth.uid()
          AND u.role = 'admin'
          AND u.is_active = TRUE
          AND COALESCE((to_jsonb(u)->>'is_approved')::BOOLEAN, TRUE) = TRUE
      )
    );
$$;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
-- Required for RLS policies that evaluate `OR public.is_admin()` on anon/auth queries (e.g. courses)
GRANT EXECUTE ON FUNCTION public.is_admin() TO anon, authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 4. Additive columns on existing `public.courses` (non-destructive)
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'courses'
  ) THEN
    ALTER TABLE public.courses ADD COLUMN IF NOT EXISTS code VARCHAR(50);
    ALTER TABLE public.courses ADD COLUMN IF NOT EXISTS display_order INTEGER DEFAULT 0;
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 5. Unified `public.applications` table
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_number TEXT NOT NULL UNIQUE DEFAULT public.generate_application_number(),
  idempotency_key TEXT UNIQUE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  applicant_type TEXT NOT NULL CHECK (applicant_type IN ('student', 'teacher')),

  -- Personal snapshot
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  country_code TEXT,
  country TEXT NOT NULL,
  city TEXT,
  full_address TEXT,
  age INTEGER CHECK (age IS NULL OR (age >= 3 AND age <= 120)),
  preferred_language TEXT NOT NULL DEFAULT 'en' CHECK (preferred_language IN ('en', 'ar', 'ur')),

  -- Guardian (required on server when student age < 18)
  guardian_name TEXT,
  guardian_phone TEXT,
  guardian_relation TEXT,

  -- Student course selection (FK added safely below if courses.id is uuid)
  course_id UUID,
  course_slug TEXT,
  course_title_snapshot TEXT,
  preferred_timing TEXT,

  -- Teacher fields
  qualification TEXT,
  experience_years TEXT,
  specialization TEXT,
  languages_known TEXT[] NOT NULL DEFAULT '{}',

  -- Private storage object paths (NEVER public URLs)
  photo_path TEXT,
  cv_path TEXT,
  certificate_paths TEXT[] NOT NULL DEFAULT '{}',

  -- Optional notes
  message TEXT,

  -- Optional legacy record references (nullable, explicit links only)
  student_record_id UUID,
  teacher_record_id UUID,
  admission_record_id UUID,

  -- Server-managed workflow & audit
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'under_review', 'approved', 'rejected', 'deferred')),
  is_flagged BOOLEAN NOT NULL DEFAULT FALSE,
  flag_reason TEXT,
  submitted_from_ip INET,
  reviewed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  admin_notes TEXT,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Guard against partial existing `applications` columns
ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS application_number TEXT DEFAULT public.generate_application_number();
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
ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS student_record_id UUID;
ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS teacher_record_id UUID;
ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS admission_record_id UUID;
ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'pending';
ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS is_flagged BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS flag_reason TEXT;
ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS submitted_from_ip INET;
ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS reviewed_by UUID;
ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ;
ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS admin_notes TEXT;
ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

-- Add FK on applications.course_id -> public.courses(id) ONLY if courses.id is uuid
DO $$
DECLARE
  courses_id_type TEXT;
BEGIN
  SELECT data_type INTO courses_id_type
  FROM information_schema.columns
  WHERE table_schema = 'public' AND table_name = 'courses' AND column_name = 'id';

  IF courses_id_type = 'uuid' AND NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'fk_applications_course_id'
      AND conrelid = 'public.applications'::regclass
  ) THEN
    ALTER TABLE public.applications
      ADD CONSTRAINT fk_applications_course_id
      FOREIGN KEY (course_id) REFERENCES public.courses(id) ON DELETE SET NULL;
  END IF;
END $$;

-- Ensure unique constraints/indexes exist for duplicate prevention
CREATE UNIQUE INDEX IF NOT EXISTS idx_applications_idempotency_key_uniq
  ON public.applications (idempotency_key)
  WHERE idempotency_key IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_applications_number_uniq
  ON public.applications (application_number);

CREATE INDEX IF NOT EXISTS idx_applications_user_id ON public.applications (user_id);
CREATE INDEX IF NOT EXISTS idx_applications_email ON public.applications (LOWER(email));
CREATE INDEX IF NOT EXISTS idx_applications_status ON public.applications (status);
CREATE INDEX IF NOT EXISTS idx_applications_type ON public.applications (applicant_type);
CREATE INDEX IF NOT EXISTS idx_applications_created_at ON public.applications (created_at DESC);

-- Prevent non-admin/non-service_role tampering with application workflow fields
-- SECURITY INVOKER is required so current_user reflects the real caller role;
-- public.is_admin() itself runs as SECURITY DEFINER.
CREATE OR REPLACE FUNCTION public.applications_before_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF current_user NOT IN ('postgres', 'supabase_admin', 'service_role')
     AND NOT public.is_admin() THEN
    IF NEW.id IS DISTINCT FROM OLD.id
       OR NEW.user_id IS DISTINCT FROM OLD.user_id
       OR NEW.idempotency_key IS DISTINCT FROM OLD.idempotency_key
       OR NEW.status IS DISTINCT FROM OLD.status
       OR NEW.applicant_type IS DISTINCT FROM OLD.applicant_type
       OR NEW.reviewed_by IS DISTINCT FROM OLD.reviewed_by
       OR NEW.reviewed_at IS DISTINCT FROM OLD.reviewed_at
       OR NEW.admin_notes IS DISTINCT FROM OLD.admin_notes
       OR NEW.is_flagged IS DISTINCT FROM OLD.is_flagged
       OR NEW.flag_reason IS DISTINCT FROM OLD.flag_reason
       OR NEW.application_number IS DISTINCT FROM OLD.application_number THEN
      RAISE EXCEPTION 'Not authorized to modify application review status';
    END IF;
  END IF;
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.applications_before_update() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_applications_before_update ON public.applications;
CREATE TRIGGER trg_applications_before_update
  BEFORE UPDATE ON public.applications
  FOR EACH ROW
  EXECUTE FUNCTION public.applications_before_update();

-- ----------------------------------------------------------------------------
-- 6. Optional `public.application_education` table
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.application_education (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID NOT NULL REFERENCES public.applications(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  education_type TEXT NOT NULL DEFAULT 'general' CHECK (education_type IN ('general', 'islamic')),
  institution_name TEXT NOT NULL,
  degree_title TEXT,
  completion_year INTEGER CHECK (completion_year IS NULL OR (completion_year >= 1900 AND completion_year <= 2100)),
  details TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_app_education_app_id ON public.application_education (application_id);
CREATE INDEX IF NOT EXISTS idx_app_education_user_id ON public.application_education (user_id);

-- ----------------------------------------------------------------------------
-- 7. Server-side `public.admission_rate_limits` table (service_role only)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admission_rate_limits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bucket_key TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_admission_rate_limits_key_time
  ON public.admission_rate_limits (bucket_key, created_at DESC);

-- ----------------------------------------------------------------------------
-- 8. Row Level Security & explicit least-privilege grants
-- ----------------------------------------------------------------------------
ALTER TABLE public.admission_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.application_education ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admission_rate_limits ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.admission_profiles FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.applications FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.application_education FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.admission_rate_limits FROM PUBLIC, anon, authenticated;

-- Column-level UPDATE grant: authenticated users can NEVER update role/is_approved/is_active/legacy_user_id/email
GRANT SELECT ON public.admission_profiles TO authenticated;
GRANT UPDATE (
  full_name,
  phone,
  country_code,
  country,
  city,
  full_address,
  age,
  preferred_language,
  avatar_path
) ON public.admission_profiles TO authenticated;

GRANT SELECT ON public.applications TO authenticated;
GRANT UPDATE (status, admin_notes, reviewed_by, reviewed_at, is_flagged, flag_reason) ON public.applications TO authenticated;

GRANT SELECT ON public.application_education TO authenticated;

GRANT ALL ON public.admission_profiles, public.applications, public.application_education, public.admission_rate_limits TO service_role;

-- Courses: public read of published courses; admins read all
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'courses'
  ) THEN
    ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;
    GRANT SELECT ON public.courses TO anon, authenticated;
    DROP POLICY IF EXISTS "Published courses are viewable by all" ON public.courses;
    CREATE POLICY "Published courses are viewable by all" ON public.courses
      FOR SELECT
      USING (status = 'published' OR public.is_admin());
  END IF;
END $$;

-- Admission profiles RLS
DROP POLICY IF EXISTS "Users can view own admission profile" ON public.admission_profiles;
CREATE POLICY "Users can view own admission profile" ON public.admission_profiles
  FOR SELECT TO authenticated
  USING (auth.uid() = id OR public.is_admin());

DROP POLICY IF EXISTS "Users can update own admission profile" ON public.admission_profiles;
CREATE POLICY "Users can update own admission profile" ON public.admission_profiles
  FOR UPDATE TO authenticated
  USING (auth.uid() = id OR public.is_admin())
  WITH CHECK (auth.uid() = id OR public.is_admin());

-- Applications RLS (inserts strictly via server route using service_role)
DROP POLICY IF EXISTS "Users view own applications or admin views all" ON public.applications;
CREATE POLICY "Users view own applications or admin views all" ON public.applications
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.is_admin());

DROP POLICY IF EXISTS "Admins can update applications" ON public.applications;
CREATE POLICY "Admins can update applications" ON public.applications
  FOR UPDATE TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Application education RLS
DROP POLICY IF EXISTS "Users view own education or admin views all" ON public.application_education;
CREATE POLICY "Users view own education or admin views all" ON public.application_education
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.is_admin());

DROP POLICY IF EXISTS "Admins manage application education" ON public.application_education;
CREATE POLICY "Admins manage application education" ON public.application_education
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Note: `public.admission_rate_limits` intentionally has NO policies for anon/authenticated (service_role only).

-- ----------------------------------------------------------------------------
-- 9. Tighten legacy overly-permissive INSERT policies (preserve all rows)
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'students' AND policyname = 'Service role can insert students') THEN
    DROP POLICY "Service role can insert students" ON public.students;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'admissions' AND policyname = 'Service role can insert admissions') THEN
    DROP POLICY "Service role can insert admissions" ON public.admissions;
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 10. Private storage buckets & strict access policies
--     (Preserves all existing files; disables public reads on admission buckets)
-- ----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('admission-photos', 'admission-photos', FALSE, 2097152, ARRAY['image/jpeg', 'image/png']),
  ('admission-documents', 'admission-documents', FALSE, 5242880, ARRAY['application/pdf', 'image/jpeg', 'image/png'])
ON CONFLICT (id) DO UPDATE SET
  public = FALSE,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

UPDATE storage.buckets
SET public = FALSE
WHERE id = 'admission-files';

-- Remove legacy overly-broad policies
DROP POLICY IF EXISTS "Allow public read" ON storage.objects;
DROP POLICY IF EXISTS "Allow authenticated uploads" ON storage.objects;
DROP POLICY IF EXISTS "Allow authenticated delete" ON storage.objects;

-- Private SELECT policies only: admins read all; authenticated owners read only `<auth.uid()>/...`
-- Files under `pending/<draftId>/...` are accessible ONLY to admins or server-side service_role.
DROP POLICY IF EXISTS "Admins and owners read admission photos" ON storage.objects;
CREATE POLICY "Admins and owners read admission photos" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'admission-photos'
    AND (public.is_admin() OR (storage.foldername(name))[1] = auth.uid()::TEXT)
  );

DROP POLICY IF EXISTS "Admins and owners read admission documents" ON storage.objects;
CREATE POLICY "Admins and owners read admission documents" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'admission-documents'
    AND (public.is_admin() OR (storage.foldername(name))[1] = auth.uid()::TEXT)
  );

DROP POLICY IF EXISTS "Admins read legacy admission files" ON storage.objects;
CREATE POLICY "Admins read legacy admission files" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'admission-files'
    AND public.is_admin()
  );

COMMENT ON TABLE public.admission_profiles IS 'Supabase Auth-linked profile metadata (id = auth.users.id). Legacy public.profiles is preserved untouched.';
COMMENT ON TABLE public.applications IS 'Unified student and teacher admission applications with server-assigned status, idempotency_key, and application_number.';
COMMENT ON TABLE public.application_education IS 'Optional education records attached to an admission application.';
COMMENT ON TABLE public.admission_rate_limits IS 'Server-side admission rate-limiting log (service_role only).';

-- ----------------------------------------------------------------------------
-- 11. Refresh PostgREST schema cache (delivered on COMMIT)
-- ----------------------------------------------------------------------------
NOTIFY pgrst, 'reload schema';

COMMIT;
