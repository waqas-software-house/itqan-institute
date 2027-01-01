-- ============================================================================
-- Migration: 20261231000001_fix_admission_profiles_and_schema.sql
-- Purpose:
--   Production-safe, transactional, idempotent, backward-compatible migration
--   for the Al-Itqan Institute admission system, explicitly verified legacy
--   administrator identity linking, strict RLS hardening, atomic approval RPC,
--   and private storage enforcement.
--
-- Verified live DB findings addressed:
--   1. Legacy `public.profiles` has `user_id NOT NULL REFERENCES public.users(id)`
--      and stays completely untouched; Auth-linked `public.admission_profiles`
--      (`id = auth.users.id`) stores new admission profile metadata with NO
--      password storage.
--   2. 3 legacy administrators (all active & approved) currently have 0 UUID
--      matches in `auth.users`. `public.admin_identity_links` provides an
--      explicit, audited 1:1 mapping (`ON DELETE RESTRICT` on legacy users)
--      with ZERO automatic email matching.
--   3. Admission-specific helper `public.is_admission_admin()` avoids altering
--      any existing global `public.is_admin()` helper or legacy RLS policies.
--   4. Direct client-side updates/inserts/deletes on `public.applications` and
--      `public.application_education` are revoked; all status transitions flow
--      through the server API and atomic `public.process_admission_decision()`.
--   5. Resolves the conflicting `"Everyone can view courses"` (`USING (true)`)
--      policy without breaking published-course browsing or admin access.
--   6. Locks down legacy `public.users` with RLS and column-level SELECT grants
--      (excluding `password_hash`).
--   7. Secures `admission-files`, `admission-photos`, and `admission-documents`
--      as private buckets while leaving the public `assets` bucket untouched.
--
-- Safety guarantees:
--   - Single transaction (`BEGIN; ... COMMIT;`).
--   - Does NOT drop, truncate, reset, or overwrite existing tables or rows.
--   - Does NOT delete or merge existing legacy accounts based on email.
--   - Does NOT modify the `assets` storage bucket or its policies.
--   - Do NOT execute on production until a database backup is confirmed and
--     this migration has been tested on staging.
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
  -- Use Asia/Karachi (PKT) for future application-number year rollover; existing numbers are never modified.
  RETURN 'ITQ-' || TO_CHAR(NOW() AT TIME ZONE 'Asia/Karachi', 'YYYY') || '-' || LPAD(next_val::TEXT, 6, '0');
END;
$$;

REVOKE ALL ON FUNCTION public.generate_application_number() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.generate_application_number() TO service_role;

REVOKE ALL ON SEQUENCE public.application_number_seq FROM PUBLIC, anon, authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.application_number_seq TO service_role;

-- ----------------------------------------------------------------------------
-- 2. Auth-linked `public.admission_profiles` table
--    (Leaves legacy `public.profiles` completely untouched.)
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

-- Enforce strict 1:1 link to any legacy `public.users(id)` when explicitly assigned
DROP INDEX IF EXISTS public.idx_admission_profiles_legacy_user_id;
CREATE UNIQUE INDEX IF NOT EXISTS idx_admission_profiles_legacy_user_id_uniq
  ON public.admission_profiles (legacy_user_id)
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
-- 3. Explicit, audited legacy administrator identity mapping table
--    Preserves all 3 legacy admin accounts and their existing UUIDs.
--    NEVER populated automatically by email matching.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admin_identity_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  legacy_user_id UUID NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE RESTRICT,
  verified_by TEXT NOT NULL,
  verification_notes TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  verified_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_admin_link_active_not_revoked CHECK (
    (is_active = TRUE AND revoked_at IS NULL) OR (is_active = FALSE)
  )
);

CREATE INDEX IF NOT EXISTS idx_admin_identity_links_auth_active
  ON public.admin_identity_links (auth_user_id)
  WHERE is_active = TRUE AND revoked_at IS NULL;

-- ----------------------------------------------------------------------------
-- 4. Admission-specific admin helper `public.is_admission_admin()`
--    Does NOT alter or overwrite any existing global `public.is_admin()`.
--    Revocation-safe invariant (ZERO email matching):
--      * Any revoked/inactive row in `admin_identity_links` for `auth.uid()`
--        IMMEDIATELY DENIES admin access across ALL paths.
--      * Any `admission_profiles` row for `auth.uid()` that is not
--        (role='admin', is_active=TRUE, is_approved=TRUE) IMMEDIATELY DENIES.
--      * If `admission_profiles.legacy_user_id` is set, the link row MUST be
--        active & non-revoked AND the linked `public.users` row MUST still be
--        (role='admin', is_active=TRUE, is_approved=TRUE).
--      * Exact-UUID `public.users` fallback is allowed ONLY when neither an
--        `admission_profiles` row nor an `admin_identity_links` row exists.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_admission_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT
    auth.uid() IS NOT NULL
    -- Global revocation kill-switch: a revoked/inactive link OR a linked legacy
    -- account that is no longer an active, approved admin denies ALL paths
    AND NOT EXISTS (
      SELECT 1
      FROM public.admin_identity_links rev
      LEFT JOIN public.users rev_u ON rev_u.id = rev.legacy_user_id
      WHERE rev.auth_user_id = auth.uid()
        AND (
          rev.is_active = FALSE
          OR rev.revoked_at IS NOT NULL
          OR rev_u.id IS NULL
          OR rev_u.role <> 'admin'
          OR rev_u.is_active <> TRUE
          OR COALESCE((to_jsonb(rev_u)->>'is_approved')::BOOLEAN, TRUE) <> TRUE
        )
    )
    AND (
      -- Path A: Auth-linked `admission_profiles` admin (validates linked legacy admin if present)
      EXISTS (
        SELECT 1
        FROM public.admission_profiles p
        WHERE p.id = auth.uid()
          AND p.role = 'admin'
          AND p.is_active = TRUE
          AND p.is_approved = TRUE
          AND (
            p.legacy_user_id IS NULL
            OR EXISTS (
              SELECT 1
              FROM public.admin_identity_links l
              JOIN public.users u ON u.id = l.legacy_user_id
              WHERE l.auth_user_id = p.id
                AND l.legacy_user_id = p.legacy_user_id
                AND l.is_active = TRUE
                AND l.revoked_at IS NULL
                AND u.role = 'admin'
                AND u.is_active = TRUE
                AND COALESCE((to_jsonb(u)->>'is_approved')::BOOLEAN, TRUE) = TRUE
            )
          )
      )
      -- Path B: Verified active `admin_identity_links` admin (only if no conflicting admission_profiles row exists)
      OR (
        NOT EXISTS (
          SELECT 1
          FROM public.admission_profiles p
          WHERE p.id = auth.uid()
        )
        AND EXISTS (
          SELECT 1
          FROM public.admin_identity_links l
          JOIN public.users u ON u.id = l.legacy_user_id
          WHERE l.auth_user_id = auth.uid()
            AND l.is_active = TRUE
            AND l.revoked_at IS NULL
            AND u.role = 'admin'
            AND u.is_active = TRUE
            AND COALESCE((to_jsonb(u)->>'is_approved')::BOOLEAN, TRUE) = TRUE
        )
      )
      -- Path C: Exact-UUID legacy `public.users` admin (only when no admission_profiles or link row exists)
      OR (
        NOT EXISTS (
          SELECT 1
          FROM public.admission_profiles p
          WHERE p.id = auth.uid()
        )
        AND NOT EXISTS (
          SELECT 1
          FROM public.admin_identity_links l
          WHERE l.auth_user_id = auth.uid()
        )
        AND EXISTS (
          SELECT 1
          FROM public.users u
          WHERE u.id = auth.uid()
            AND u.role = 'admin'
            AND u.is_active = TRUE
            AND COALESCE((to_jsonb(u)->>'is_approved')::BOOLEAN, TRUE) = TRUE
        )
      )
    );
$$;

REVOKE ALL ON FUNCTION public.is_admission_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_admission_admin() TO authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 5. Additive columns on existing `public.courses` (non-destructive)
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
-- 6. Unified `public.applications` table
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

-- Defense-in-depth trigger: block ALL non-service_role updates to applications
-- so direct client calls can NEVER bypass the server-side approval workflow.
CREATE OR REPLACE FUNCTION public.applications_before_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF current_user NOT IN ('postgres', 'supabase_admin', 'service_role') THEN
    RAISE EXCEPTION 'Application status and records can only be updated via the server approval workflow';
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
-- 7. Optional `public.application_education` table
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
-- 8. Server-side `public.admission_rate_limits` table (service_role only)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admission_rate_limits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bucket_key TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_admission_rate_limits_key_time
  ON public.admission_rate_limits (bucket_key, created_at DESC);

-- ----------------------------------------------------------------------------
-- 9. Atomic server-only approval/review RPC (`service_role` ONLY)
--    Guarantees an application can NEVER be left in status='approved' unless
--    the required student or teacher record is created or linked by exact
--    `user_id`. Email conflicts block approval BEFORE any mutation and NEVER
--    auto-merge existing records.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.process_admission_decision(
  p_application_id UUID,
  p_status TEXT,
  p_admin_notes TEXT,
  p_reviewer_auth_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_app public.applications%ROWTYPE;
  v_updated public.applications%ROWTYPE;
  v_now TIMESTAMPTZ := NOW();
  v_is_approved BOOLEAN := (p_status = 'approved');
  v_is_active BOOLEAN := (p_status <> 'rejected');
  v_student_id UUID;
  v_teacher_id UUID;
  v_conflict_exists BOOLEAN := FALSE;
  v_phone20 TEXT;
  v_guardian_phone20 TEXT;
  v_has_users_is_approved BOOLEAN := FALSE;
BEGIN
  IF p_status NOT IN ('pending', 'under_review', 'approved', 'rejected', 'deferred') THEN
    RAISE EXCEPTION 'INVALID_STATUS' USING ERRCODE = '22P02';
  END IF;

  -- Lock the application row to prevent concurrent double-approval races
  SELECT * INTO v_app
  FROM public.applications
  WHERE id = p_application_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('found', FALSE);
  END IF;

  -- Pre-flight check when approving: NEVER mutate status/profile/users if an
  -- unlinked or different-ID student/teacher row already owns this email.
  IF v_is_approved THEN
    IF v_app.applicant_type = 'student' THEN
      SELECT s.id INTO v_student_id
      FROM public.students s
      WHERE s.user_id = v_app.user_id
      LIMIT 1;

      IF v_student_id IS NULL THEN
        SELECT EXISTS (
          SELECT 1 FROM public.students s WHERE LOWER(s.email) = LOWER(v_app.email)
        ) INTO v_conflict_exists;

        IF v_conflict_exists THEN
          RETURN jsonb_build_object(
            'found', TRUE,
            'conflict', TRUE,
            'accountConflict', TRUE,
            'conflictCode', 'STUDENT_EMAIL_CONFLICT',
            'application', to_jsonb(v_app),
            'warnings', jsonb_build_array(
              'Approval blocked: an existing student record already uses this email with a different or unlinked ID. No changes were applied and no automatic merge was performed.'
            )
          );
        END IF;
      END IF;

    ELSIF v_app.applicant_type = 'teacher' THEN
      SELECT t.id INTO v_teacher_id
      FROM public.teachers t
      WHERE t.user_id = v_app.user_id
      LIMIT 1;

      IF v_teacher_id IS NULL THEN
        SELECT EXISTS (
          SELECT 1 FROM public.teachers t WHERE LOWER(t.email) = LOWER(v_app.email)
        ) INTO v_conflict_exists;

        IF v_conflict_exists THEN
          RETURN jsonb_build_object(
            'found', TRUE,
            'conflict', TRUE,
            'accountConflict', TRUE,
            'conflictCode', 'TEACHER_EMAIL_CONFLICT',
            'application', to_jsonb(v_app),
            'warnings', jsonb_build_array(
              'Approval blocked: an existing teacher record already uses this email with a different or unlinked ID. No changes were applied and no automatic merge was performed.'
            )
          );
        END IF;
      END IF;
    END IF;
  END IF;

  v_phone20 := LEFT(COALESCE(v_app.phone, ''), 20);
  v_guardian_phone20 := NULLIF(LEFT(COALESCE(v_app.guardian_phone, ''), 20), '');

  -- Create or activate linked student/teacher record FIRST inside the transaction
  IF v_is_approved THEN
    BEGIN
      IF v_app.applicant_type = 'student' THEN
        IF v_student_id IS NULL THEN
          INSERT INTO public.students (
            user_id,
            full_name,
            email,
            phone,
            country,
            age,
            language,
            guardian_name,
            guardian_phone,
            status
          ) VALUES (
            v_app.user_id,
            v_app.full_name,
            v_app.email,
            v_phone20,
            v_app.country,
            COALESCE(v_app.age, 18),
            COALESCE(v_app.preferred_language, 'en'),
            v_app.guardian_name,
            v_guardian_phone20,
            'active'
          )
          RETURNING id INTO v_student_id;
        ELSE
          UPDATE public.students
          SET status = 'active', updated_at = v_now
          WHERE id = v_student_id;
        END IF;

        IF v_student_id IS NULL THEN
          RAISE EXCEPTION 'APPROVAL_RECORD_LINK_FAILED';
        END IF;

        IF v_app.course_id IS NOT NULL THEN
          INSERT INTO public.enrollments (student_id, course_id, status, enrolled_at, updated_at)
          VALUES (v_student_id, v_app.course_id, 'active', v_now, v_now)
          ON CONFLICT (student_id, course_id)
          DO UPDATE SET status = 'active', updated_at = v_now;
        END IF;

      ELSIF v_app.applicant_type = 'teacher' THEN
        IF v_teacher_id IS NULL THEN
          INSERT INTO public.teachers (
            user_id,
            full_name,
            email,
            phone,
            country,
            specialization,
            credentials,
            status
          ) VALUES (
            v_app.user_id,
            v_app.full_name,
            v_app.email,
            v_phone20,
            v_app.country,
            COALESCE(NULLIF(v_app.specialization, ''), 'General Islamic Studies'),
            v_app.qualification,
            'active'
          )
          RETURNING id INTO v_teacher_id;
        ELSE
          UPDATE public.teachers
          SET status = 'active', updated_at = v_now
          WHERE id = v_teacher_id;
        END IF;

        IF v_teacher_id IS NULL THEN
          RAISE EXCEPTION 'APPROVAL_RECORD_LINK_FAILED';
        END IF;
      END IF;
    EXCEPTION
      WHEN unique_violation THEN
        -- Concurrent race inserted the same email; roll back subtransaction and report conflict safely
        RETURN jsonb_build_object(
          'found', TRUE,
          'conflict', TRUE,
          'accountConflict', TRUE,
          'conflictCode', 'ACCOUNT_EMAIL_CONFLICT',
          'application', to_jsonb(v_app),
          'warnings', jsonb_build_array(
            'Approval blocked: a concurrent record already claimed this email. No changes were applied and no automatic merge was performed.'
          )
        );
    END;
  END IF;

  -- Now commit application status, profile activation, and exact-UUID legacy sync atomically
  UPDATE public.applications
  SET
    status = p_status,
    admin_notes = NULLIF(BTRIM(COALESCE(p_admin_notes, '')), ''),
    reviewed_by = p_reviewer_auth_id,
    reviewed_at = v_now,
    student_record_id = CASE WHEN v_is_approved AND v_app.applicant_type = 'student' THEN v_student_id ELSE student_record_id END,
    teacher_record_id = CASE WHEN v_is_approved AND v_app.applicant_type = 'teacher' THEN v_teacher_id ELSE teacher_record_id END,
    updated_at = v_now
  WHERE id = p_application_id
  RETURNING * INTO v_updated;

  -- Keep Auth-linked admission profile synchronized
  UPDATE public.admission_profiles
  SET
    is_approved = v_is_approved,
    is_active = v_is_active,
    updated_at = v_now
  WHERE id = v_app.user_id;

  -- Sync legacy `public.users` ONLY on exact UUID match (never by email)
  SELECT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'is_approved'
  ) INTO v_has_users_is_approved;

  IF v_has_users_is_approved THEN
    UPDATE public.users
    SET
      is_approved = v_is_approved,
      is_active = v_is_active,
      updated_at = v_now
    WHERE id = v_app.user_id;
  ELSE
    UPDATE public.users
    SET
      is_active = v_is_active,
      updated_at = v_now
    WHERE id = v_app.user_id;
  END IF;

  RETURN jsonb_build_object(
    'found', TRUE,
    'conflict', FALSE,
    'accountConflict', FALSE,
    'application', to_jsonb(v_updated),
    'warnings', '[]'::jsonb
  );
END;
$$;

REVOKE ALL ON FUNCTION public.process_admission_decision(UUID, TEXT, TEXT, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.process_admission_decision(UUID, TEXT, TEXT, UUID) TO service_role;

-- ----------------------------------------------------------------------------
-- 10. Row Level Security & explicit least-privilege grants
-- ----------------------------------------------------------------------------
ALTER TABLE public.admission_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_identity_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.application_education ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admission_rate_limits ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.admission_profiles FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.admin_identity_links FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.applications FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.application_education FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.admission_rate_limits FROM PUBLIC, anon, authenticated;

-- Admission profiles: authenticated users may read own (or admin reads all)
-- and update ONLY non-privileged personal fields.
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

-- Applications & education: SELECT ONLY for authenticated clients.
-- ALL INSERT/UPDATE/DELETE MUST flow through server-side routes using service_role.
GRANT SELECT ON public.applications TO authenticated;
GRANT SELECT ON public.application_education TO authenticated;

GRANT ALL ON
  public.admission_profiles,
  public.admin_identity_links,
  public.applications,
  public.application_education,
  public.admission_rate_limits
TO service_role;

-- Admission profiles RLS
DROP POLICY IF EXISTS "Users can view own admission profile" ON public.admission_profiles;
CREATE POLICY "Users can view own admission profile" ON public.admission_profiles
  FOR SELECT TO authenticated
  USING (auth.uid() = id OR public.is_admission_admin());

DROP POLICY IF EXISTS "Users can update own admission profile" ON public.admission_profiles;
CREATE POLICY "Users can update own admission profile" ON public.admission_profiles
  FOR UPDATE TO authenticated
  USING (auth.uid() = id OR public.is_admission_admin())
  WITH CHECK (auth.uid() = id OR public.is_admission_admin());

-- Applications RLS (read-only to authenticated clients; server handles all writes)
DROP POLICY IF EXISTS "Users view own applications or admin views all" ON public.applications;
CREATE POLICY "Users view own applications or admin views all" ON public.applications
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.is_admission_admin());

DROP POLICY IF EXISTS "Admins can update applications" ON public.applications;

-- Application education RLS (read-only to authenticated clients; server handles all writes)
DROP POLICY IF EXISTS "Users view own education or admin views all" ON public.application_education;
CREATE POLICY "Users view own education or admin views all" ON public.application_education
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.is_admission_admin());

DROP POLICY IF EXISTS "Admins manage application education" ON public.application_education;

-- Note: `admin_identity_links` and `admission_rate_limits` intentionally have NO
-- policies for anon/authenticated (service_role only).

-- ----------------------------------------------------------------------------
-- 11. Lock down legacy `public.users` against accidental disclosure
--     (Prevents reading `password_hash`, emails, or admin metadata via anon key.
--      All server routes use `service_role` and continue working untouched.)
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  has_is_approved BOOLEAN;
  has_last_login BOOLEAN;
  pol RECORD;
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'users'
  ) THEN
    ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

    -- Drop any pre-existing permissive, anon/public, or client-write policies on `public.users`
    FOR pol IN
      SELECT policyname
      FROM pg_policies
      WHERE schemaname = 'public'
        AND tablename = 'users'
        AND (
          'anon' = ANY(roles)
          OR 'public' = ANY(roles)
          OR BTRIM(COALESCE(qual, '')) IN ('true', '(true)')
          OR BTRIM(COALESCE(with_check, '')) IN ('true', '(true)')
          OR cmd IN ('INSERT', 'UPDATE', 'DELETE', 'ALL')
        )
    LOOP
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.users', pol.policyname);
    END LOOP;

    REVOKE ALL ON public.users FROM PUBLIC, anon, authenticated;

    -- Grant column-level SELECT ONLY on non-secret fields required by AuthContext
    SELECT EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'is_approved'
    ) INTO has_is_approved;

    SELECT EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'last_login'
    ) INTO has_last_login;

    GRANT SELECT (id, email, full_name, role, is_active, created_at, updated_at)
      ON public.users TO authenticated;

    IF has_is_approved THEN
      GRANT SELECT (is_approved) ON public.users TO authenticated;
    END IF;

    IF has_last_login THEN
      GRANT SELECT (last_login) ON public.users TO authenticated;
    END IF;

    GRANT ALL ON public.users TO service_role;

    DROP POLICY IF EXISTS "Users can view own legacy record or admission admin" ON public.users;
    CREATE POLICY "Users can view own legacy record or admission admin" ON public.users
      FOR SELECT TO authenticated
      USING (auth.uid() = id OR public.is_admission_admin());
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 12. Resolve `public.courses` SELECT policy conflict
--     Drops unrestricted `"Everyone can view courses"` (`USING (true)`), keeps
--     public browsing strictly to published courses, and grants verified
--     admission admins full SELECT without granting `anon` execute on helper.
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'courses'
  ) THEN
    ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;
    GRANT SELECT ON public.courses TO anon, authenticated;

    DROP POLICY IF EXISTS "Everyone can view courses" ON public.courses;
    DROP POLICY IF EXISTS "Published courses are viewable by all" ON public.courses;
    DROP POLICY IF EXISTS "Admission admins can view all courses" ON public.courses;

    CREATE POLICY "Published courses are viewable by all" ON public.courses
      FOR SELECT TO anon, authenticated
      USING (status = 'published');

    CREATE POLICY "Admission admins can view all courses" ON public.courses
      FOR SELECT TO authenticated
      USING (public.is_admission_admin());
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 13. Tighten legacy overly-permissive INSERT policies (preserve all rows)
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
-- 14. Private storage buckets & strict policies
--     Preserves ALL existing files and leaves the public `assets` bucket
--     and its policies completely untouched.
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

-- Remove legacy policies scoped to `admission-files` (does NOT touch `assets`)
DROP POLICY IF EXISTS "Allow public read" ON storage.objects;
DROP POLICY IF EXISTS "Allow authenticated uploads" ON storage.objects;
DROP POLICY IF EXISTS "Allow authenticated delete" ON storage.objects;

-- Private SELECT policies only: verified admission admins read all;
-- authenticated owners read only `<auth.uid()>/...`.
-- Files under `pending/<draftId>/...` are accessible ONLY to verified admins
-- or server-side `service_role` signed URLs.
DROP POLICY IF EXISTS "Admins and owners read admission photos" ON storage.objects;
CREATE POLICY "Admins and owners read admission photos" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'admission-photos'
    AND (public.is_admission_admin() OR (storage.foldername(name))[1] = auth.uid()::TEXT)
  );

DROP POLICY IF EXISTS "Admins and owners read admission documents" ON storage.objects;
CREATE POLICY "Admins and owners read admission documents" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'admission-documents'
    AND (public.is_admission_admin() OR (storage.foldername(name))[1] = auth.uid()::TEXT)
  );

DROP POLICY IF EXISTS "Admins read legacy admission files" ON storage.objects;
CREATE POLICY "Admins read legacy admission files" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'admission-files'
    AND public.is_admission_admin()
  );

COMMENT ON TABLE public.admission_profiles IS 'Supabase Auth-linked profile metadata (id = auth.users.id). Legacy public.profiles is preserved untouched.';
COMMENT ON TABLE public.admin_identity_links IS 'Explicit, audited 1:1 mapping from verified Supabase Auth UUIDs to preserved legacy admin UUIDs in public.users. Never auto-populated by email.';
COMMENT ON TABLE public.applications IS 'Unified student and teacher admission applications. All status updates must execute via server route + process_admission_decision().';
COMMENT ON TABLE public.application_education IS 'Optional education records attached to an admission application.';
COMMENT ON TABLE public.admission_rate_limits IS 'Server-side admission rate-limiting log (service_role only).';

-- ----------------------------------------------------------------------------
-- 15. Refresh PostgREST schema cache (delivered on COMMIT)
-- ----------------------------------------------------------------------------
NOTIFY pgrst, 'reload schema';

COMMIT;
