-- ============================================================================
-- Unified Admission System Migration (Additive & Non-Destructive)
-- Safe to run on staging/production after taking a database backup.
-- Does NOT drop any tables or delete/overwrite existing rows.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. Sequence & generator for human-readable application numbers
--    Format: ITQ-YYYY-XXXXXX (e.g. ITQ-2026-000142)
-- ----------------------------------------------------------------------------
CREATE SEQUENCE IF NOT EXISTS public.application_number_seq START 1001;

CREATE OR REPLACE FUNCTION public.generate_application_number()
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  next_val BIGINT;
BEGIN
  next_val := nextval('public.application_number_seq');
  RETURN 'ITQ-' || TO_CHAR(NOW() AT TIME ZONE 'UTC', 'YYYY') || '-' || LPAD(next_val::TEXT, 6, '0');
END;
$$;

-- ----------------------------------------------------------------------------
-- 2. Profiles table (linked to Supabase Auth; NEVER stores passwords)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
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
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_profiles_email ON public.profiles(LOWER(email));
CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_profiles_is_approved ON public.profiles(is_approved);

-- Ensure users cannot self-escalate privileged columns on profiles
CREATE OR REPLACE FUNCTION public.prevent_profile_privilege_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Allow service_role / postgres superuser migrations
  IF current_setting('request.jwt.claim.role', true) IS DISTINCT FROM 'service_role'
     AND current_user NOT IN ('postgres', 'supabase_admin') THEN
    IF NEW.role IS DISTINCT FROM OLD.role
       OR NEW.is_approved IS DISTINCT FROM OLD.is_approved
       OR NEW.is_active IS DISTINCT FROM OLD.is_active THEN
      RAISE EXCEPTION 'Not authorized to change role or approval status';
    END IF;
  END IF;
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_profile_privilege_escalation ON public.profiles;
CREATE TRIGGER trg_prevent_profile_privilege_escalation
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_profile_privilege_escalation();

-- ----------------------------------------------------------------------------
-- 3. Non-destructive helper function for admin RLS checks
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid()
      AND p.role = 'admin'
      AND p.is_active = TRUE
      AND p.is_approved = TRUE
  )
  OR EXISTS (
    SELECT 1 FROM public.users u
    WHERE u.id = auth.uid()
      AND u.role = 'admin'
      AND u.is_active = TRUE
  );
$$;

-- ----------------------------------------------------------------------------
-- 4. Courses table additive columns (reuse existing table)
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'courses') THEN
    ALTER TABLE public.courses ADD COLUMN IF NOT EXISTS code VARCHAR(50);
    ALTER TABLE public.courses ADD COLUMN IF NOT EXISTS display_order INTEGER DEFAULT 0;
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 5. Unified Applications table (reuses existing courses/students/teachers)
--    Server ALWAYS sets status = 'pending', created_at = NOW(), role.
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

  -- Guardian (required when age < 18, validated on server)
  guardian_name TEXT,
  guardian_phone TEXT,
  guardian_relation TEXT,

  -- Student course selection
  course_id UUID REFERENCES public.courses(id) ON DELETE SET NULL,
  course_slug TEXT,
  course_title_snapshot TEXT,
  preferred_timing TEXT,

  -- Teacher fields
  qualification TEXT,
  experience_years TEXT,
  specialization TEXT,
  languages_known TEXT[] NOT NULL DEFAULT '{}',

  -- Private storage object paths (NOT public URLs)
  photo_path TEXT,
  cv_path TEXT,
  certificate_paths TEXT[] NOT NULL DEFAULT '{}',

  -- Applicant notes
  message TEXT,

  -- Legacy record references (nullable, for compatibility with existing dashboards)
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

CREATE INDEX IF NOT EXISTS idx_applications_user_id ON public.applications(user_id);
CREATE INDEX IF NOT EXISTS idx_applications_email ON public.applications(LOWER(email));
CREATE INDEX IF NOT EXISTS idx_applications_status ON public.applications(status);
CREATE INDEX IF NOT EXISTS idx_applications_type ON public.applications(applicant_type);
CREATE INDEX IF NOT EXISTS idx_applications_created_at ON public.applications(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_applications_number ON public.applications(application_number);

-- Update timestamp trigger & block non-admin status/role tampering
CREATE OR REPLACE FUNCTION public.applications_before_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF current_setting('request.jwt.claim.role', true) IS DISTINCT FROM 'service_role'
     AND current_user NOT IN ('postgres', 'supabase_admin')
     AND NOT public.is_admin() THEN
    IF NEW.status IS DISTINCT FROM OLD.status
       OR NEW.applicant_type IS DISTINCT FROM OLD.applicant_type
       OR NEW.reviewed_by IS DISTINCT FROM OLD.reviewed_by
       OR NEW.reviewed_at IS DISTINCT FROM OLD.reviewed_at
       OR NEW.admin_notes IS DISTINCT FROM OLD.admin_notes
       OR NEW.application_number IS DISTINCT FROM OLD.application_number THEN
      RAISE EXCEPTION 'Not authorized to modify application review status';
    END IF;
  END IF;
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_applications_before_update ON public.applications;
CREATE TRIGGER trg_applications_before_update
  BEFORE UPDATE ON public.applications
  FOR EACH ROW
  EXECUTE FUNCTION public.applications_before_update();

-- ----------------------------------------------------------------------------
-- 6. Application Education table (optional rows)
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

CREATE INDEX IF NOT EXISTS idx_app_education_app_id ON public.application_education(application_id);
CREATE INDEX IF NOT EXISTS idx_app_education_user_id ON public.application_education(user_id);

-- ----------------------------------------------------------------------------
-- 7. Server-side rate limiting log (service_role only)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admission_rate_limits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bucket_key TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_admission_rate_limits_key_time
  ON public.admission_rate_limits(bucket_key, created_at DESC);

-- ----------------------------------------------------------------------------
-- 8. Tighten legacy overly permissive INSERT policies without dropping tables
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
-- 9. Enable Row Level Security & explicit grants/policies
-- ----------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.application_education ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admission_rate_limits ENABLE ROW LEVEL SECURITY;

-- Explicit minimal grants
REVOKE ALL ON public.profiles FROM anon, authenticated;
REVOKE ALL ON public.applications FROM anon, authenticated;
REVOKE ALL ON public.application_education FROM anon, authenticated;
REVOKE ALL ON public.admission_rate_limits FROM anon, authenticated;

GRANT SELECT, UPDATE ON public.profiles TO authenticated;
GRANT SELECT ON public.applications TO authenticated;
GRANT SELECT ON public.application_education TO authenticated;
GRANT ALL ON public.profiles, public.applications, public.application_education, public.admission_rate_limits TO service_role;

-- Courses: readable by everyone when published
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'courses') THEN
    ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;
    GRANT SELECT ON public.courses TO anon, authenticated;
    DROP POLICY IF EXISTS "Published courses are viewable by all" ON public.courses;
    CREATE POLICY "Published courses are viewable by all" ON public.courses
      FOR SELECT USING (status = 'published' OR public.is_admin());
  END IF;
END $$;

-- Profiles RLS
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
CREATE POLICY "Users can view own profile" ON public.profiles
  FOR SELECT TO authenticated
  USING (auth.uid() = id OR public.is_admin());

DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile" ON public.profiles
  FOR UPDATE TO authenticated
  USING (auth.uid() = id OR public.is_admin())
  WITH CHECK (auth.uid() = id OR public.is_admin());

-- Applications RLS (inserts performed by validated server route via service_role)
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

-- ----------------------------------------------------------------------------
-- 10. Private Storage Buckets & Policies
--     - admission-photos: JPG/PNG up to 2MB (private)
--     - admission-documents: PDF/JPG/PNG up to 5MB (private)
--     - Existing admission-files bucket switched to private without deleting files
-- ----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'admission-photos',
  'admission-photos',
  FALSE,
  2097152,
  ARRAY['image/jpeg', 'image/png']
)
ON CONFLICT (id) DO UPDATE SET
  public = FALSE,
  file_size_limit = 2097152,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png'];

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'admission-documents',
  'admission-documents',
  FALSE,
  5242880,
  ARRAY['application/pdf', 'image/jpeg', 'image/png']
)
ON CONFLICT (id) DO UPDATE SET
  public = FALSE,
  file_size_limit = 5242880,
  allowed_mime_types = ARRAY['application/pdf', 'image/jpeg', 'image/png'];

UPDATE storage.buckets
SET public = FALSE
WHERE id = 'admission-files';

-- Remove insecure public read policy on legacy bucket (files remain safe)
DROP POLICY IF EXISTS "Allow public read" ON storage.objects;
DROP POLICY IF EXISTS "Allow authenticated uploads" ON storage.objects;
DROP POLICY IF EXISTS "Allow authenticated delete" ON storage.objects;

-- Private read policies: admins or file owner (folder prefix = auth.uid())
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

COMMENT ON TABLE public.profiles IS 'User profile metadata linked to Supabase Auth (no passwords stored).';
COMMENT ON TABLE public.applications IS 'Unified student and teacher admission applications with server-assigned status and application_number.';
COMMENT ON TABLE public.application_education IS 'Optional education records attached to an admission application.';
