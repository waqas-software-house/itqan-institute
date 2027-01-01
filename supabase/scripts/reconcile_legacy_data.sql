-- ============================================================================
-- Script: supabase/scripts/reconcile_legacy_data.sql
-- Purpose:
--   READ-ONLY reconciliation and consistency audit report for Al-Itqan
--   Institute. Run this directly in the Supabase SQL Editor (or via psql) to
--   inspect authoritative live counts, identity-link coverage, orphaned foreign
--   keys, duplicate records, and missing admission metadata.
--
-- Safety:
--   - Every active statement below is strictly read-only (`SELECT`).
--   - Does NOT insert, update, delete, merge, or fabricate any record.
--   - Does NOT automatically merge identities by email.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Authoritative Table Row Counts
-- ----------------------------------------------------------------------------
SELECT table_name, row_count
FROM (
  SELECT 'auth.users' AS table_name, (SELECT COUNT(*) FROM auth.users) AS row_count
  UNION ALL SELECT 'public.users', (SELECT COUNT(*) FROM public.users)
  UNION ALL SELECT 'public.profiles', (SELECT COUNT(*) FROM public.profiles)
  UNION ALL SELECT 'public.admission_profiles', (SELECT COUNT(*) FROM public.admission_profiles)
  UNION ALL SELECT 'public.admin_identity_links', (SELECT COUNT(*) FROM public.admin_identity_links)
  UNION ALL SELECT 'public.applications', (SELECT COUNT(*) FROM public.applications)
  UNION ALL SELECT 'public.application_education', (SELECT COUNT(*) FROM public.application_education)
  UNION ALL SELECT 'public.students', (SELECT COUNT(*) FROM public.students)
  UNION ALL SELECT 'public.teachers', (SELECT COUNT(*) FROM public.teachers)
  UNION ALL SELECT 'public.admissions', (SELECT COUNT(*) FROM public.admissions)
  UNION ALL SELECT 'public.courses', (SELECT COUNT(*) FROM public.courses)
  UNION ALL SELECT 'public.enrollments', (SELECT COUNT(*) FROM public.enrollments)
  UNION ALL SELECT 'public.payments', (SELECT COUNT(*) FROM public.payments)
  UNION ALL SELECT 'public.sessions', (SELECT COUNT(*) FROM public.sessions)
  UNION ALL SELECT 'public.recorded_lessons', (SELECT COUNT(*) FROM public.recorded_lessons)
  UNION ALL SELECT 'public.attendance', (SELECT COUNT(*) FROM public.attendance)
  UNION ALL SELECT 'public.certificates', (SELECT COUNT(*) FROM public.certificates)
) counts
ORDER BY table_name;

-- ----------------------------------------------------------------------------
-- 2. Application & Entity Status Breakdowns
-- ----------------------------------------------------------------------------
SELECT 'applications' AS source, status, applicant_type AS sub_type, COUNT(*) AS total
FROM public.applications
GROUP BY status, applicant_type
UNION ALL
SELECT 'students', status, 'student', COUNT(*)
FROM public.students
GROUP BY status
UNION ALL
SELECT 'teachers', status, 'teacher', COUNT(*)
FROM public.teachers
GROUP BY status
UNION ALL
SELECT 'admissions', status, 'legacy_admission', COUNT(*)
FROM public.admissions
GROUP BY status
UNION ALL
SELECT 'enrollments', status, 'enrollment', COUNT(*)
FROM public.enrollments
GROUP BY status
UNION ALL
SELECT 'payments', status, 'payment', COUNT(*)
FROM public.payments
GROUP BY status
ORDER BY source, status, sub_type;

-- ----------------------------------------------------------------------------
-- 3. Legacy Users vs Supabase Auth Identity Audit (NO auto-merging)
-- ----------------------------------------------------------------------------
SELECT
  u.id AS legacy_user_id,
  u.email AS legacy_email,
  u.role AS legacy_role,
  u.is_active AS legacy_active,
  u.is_approved AS legacy_approved,
  CASE
    WHEN au_uuid.id IS NOT NULL THEN 'MATCHED_BY_UUID'
    WHEN admin_link.auth_user_id IS NOT NULL THEN 'LINKED_VIA_ADMIN_IDENTITY_LINKS'
    WHEN au_email.id IS NOT NULL THEN 'EMAIL_ONLY_NEEDS_MANUAL_VERIFICATION'
    ELSE 'UNMATCHED_LEGACY_ONLY'
  END AS auth_link_status,
  COALESCE(au_uuid.id, admin_link.auth_user_id, au_email.id) AS candidate_auth_user_id
FROM public.users u
LEFT JOIN auth.users au_uuid ON au_uuid.id = u.id
LEFT JOIN public.admin_identity_links admin_link ON admin_link.legacy_user_id = u.id
LEFT JOIN auth.users au_email ON LOWER(au_email.email) = LOWER(u.email) AND au_uuid.id IS NULL
ORDER BY auth_link_status, u.role, u.email;

-- ----------------------------------------------------------------------------
-- 4. Students & Teachers Linked vs Unlinked to Applications
-- ----------------------------------------------------------------------------
SELECT
  'students' AS entity,
  COUNT(*) AS total_rows,
  COUNT(*) FILTER (WHERE s.user_id IS NOT NULL) AS with_user_id,
  COUNT(*) FILTER (WHERE ap.id IS NOT NULL) AS with_admission_profile,
  COUNT(*) FILTER (WHERE app.id IS NOT NULL) AS with_linked_application,
  COUNT(*) FILTER (WHERE app.id IS NULL) AS legacy_no_application
FROM public.students s
LEFT JOIN public.admission_profiles ap ON ap.id = s.user_id
LEFT JOIN LATERAL (
  SELECT a.id
  FROM public.applications a
  WHERE a.applicant_type = 'student'
    AND (a.student_record_id = s.id OR (s.user_id IS NOT NULL AND a.user_id = s.user_id))
  ORDER BY a.created_at DESC
  LIMIT 1
) app ON TRUE
UNION ALL
SELECT
  'teachers',
  COUNT(*),
  COUNT(*) FILTER (WHERE t.user_id IS NOT NULL),
  COUNT(*) FILTER (WHERE ap.id IS NOT NULL),
  COUNT(*) FILTER (WHERE app.id IS NOT NULL),
  COUNT(*) FILTER (WHERE app.id IS NULL)
FROM public.teachers t
LEFT JOIN public.admission_profiles ap ON ap.id = t.user_id
LEFT JOIN LATERAL (
  SELECT a.id
  FROM public.applications a
  WHERE a.applicant_type = 'teacher'
    AND (a.teacher_record_id = t.id OR (t.user_id IS NOT NULL AND a.user_id = t.user_id))
  ORDER BY a.created_at DESC
  LIMIT 1
) app ON TRUE;

-- ----------------------------------------------------------------------------
-- 5. Orphaned Foreign Key Checks
-- ----------------------------------------------------------------------------
SELECT 'enrollments.missing_student' AS issue, COUNT(*) AS count
FROM public.enrollments e
LEFT JOIN public.students s ON s.id = e.student_id
WHERE e.student_id IS NOT NULL AND s.id IS NULL
UNION ALL
SELECT 'enrollments.missing_course', COUNT(*)
FROM public.enrollments e
LEFT JOIN public.courses c ON c.id = e.course_id
WHERE e.course_id IS NOT NULL AND c.id IS NULL
UNION ALL
SELECT 'admissions.missing_student', COUNT(*)
FROM public.admissions ad
LEFT JOIN public.students s ON s.id = ad.student_id
WHERE ad.student_id IS NOT NULL AND s.id IS NULL
UNION ALL
SELECT 'admissions.missing_course', COUNT(*)
FROM public.admissions ad
LEFT JOIN public.courses c ON c.id = ad.course_id
WHERE ad.course_id IS NOT NULL AND c.id IS NULL
UNION ALL
SELECT 'application_education.missing_application', COUNT(*)
FROM public.application_education ae
LEFT JOIN public.applications a ON a.id = ae.application_id
WHERE a.id IS NULL
UNION ALL
SELECT 'sessions.missing_course', COUNT(*)
FROM public.sessions se
LEFT JOIN public.courses c ON c.id = se.course_id
WHERE se.course_id IS NOT NULL AND c.id IS NULL
UNION ALL
SELECT 'sessions.missing_teacher', COUNT(*)
FROM public.sessions se
LEFT JOIN public.teachers t ON t.id = se.teacher_id
WHERE se.teacher_id IS NOT NULL AND t.id IS NULL
UNION ALL
SELECT 'payments.missing_student', COUNT(*)
FROM public.payments p
LEFT JOIN public.students s ON s.id = p.student_id
WHERE p.student_id IS NOT NULL AND s.id IS NULL
UNION ALL
SELECT 'recorded_lessons.missing_course', COUNT(*)
FROM public.recorded_lessons rl
LEFT JOIN public.courses c ON c.id = rl.course_id
WHERE rl.course_id IS NOT NULL AND c.id IS NULL
UNION ALL
SELECT 'recorded_lessons.missing_teacher', COUNT(*)
FROM public.recorded_lessons rl
LEFT JOIN public.teachers t ON t.id = rl.teacher_id
WHERE rl.teacher_id IS NOT NULL AND t.id IS NULL;

-- ----------------------------------------------------------------------------
-- 6. Duplicate Checks
-- ----------------------------------------------------------------------------
SELECT 'duplicate_enrollments' AS check_name, COUNT(*) AS duplicate_groups
FROM (
  SELECT student_id, course_id
  FROM public.enrollments
  WHERE student_id IS NOT NULL AND course_id IS NOT NULL
  GROUP BY student_id, course_id
  HAVING COUNT(*) > 1
) d
UNION ALL
SELECT 'duplicate_student_emails', COUNT(*)
FROM (
  SELECT LOWER(email)
  FROM public.students
  WHERE email IS NOT NULL AND BTRIM(email) <> ''
  GROUP BY LOWER(email)
  HAVING COUNT(*) > 1
) d
UNION ALL
SELECT 'duplicate_teacher_emails', COUNT(*)
FROM (
  SELECT LOWER(email)
  FROM public.teachers
  WHERE email IS NOT NULL AND BTRIM(email) <> ''
  GROUP BY LOWER(email)
  HAVING COUNT(*) > 1
) d
UNION ALL
SELECT 'duplicate_application_numbers', COUNT(*)
FROM (
  SELECT application_number
  FROM public.applications
  WHERE application_number IS NOT NULL AND BTRIM(application_number) <> ''
  GROUP BY application_number
  HAVING COUNT(*) > 1
) d
UNION ALL
SELECT 'duplicate_admission_profile_emails', COUNT(*)
FROM (
  SELECT LOWER(email)
  FROM public.admission_profiles
  WHERE email IS NOT NULL AND BTRIM(email) <> ''
  GROUP BY LOWER(email)
  HAVING COUNT(*) > 1
) d;

-- ----------------------------------------------------------------------------
-- 7. Incomplete / Missing Required Fields Audit
-- ----------------------------------------------------------------------------
SELECT 'applications.missing_course_for_student' AS gap, COUNT(*) AS count
FROM public.applications
WHERE applicant_type = 'student' AND course_id IS NULL AND (course_slug IS NULL OR BTRIM(course_slug) = '')
UNION ALL
SELECT 'applications.missing_application_number', COUNT(*)
FROM public.applications
WHERE application_number IS NULL OR BTRIM(application_number) = ''
UNION ALL
SELECT 'applications.approved_without_record_fk', COUNT(*)
FROM public.applications
WHERE status = 'approved'
  AND ((applicant_type = 'student' AND student_record_id IS NULL)
    OR (applicant_type = 'teacher' AND teacher_record_id IS NULL))
UNION ALL
SELECT 'legacy_admissions.missing_applied_at', COUNT(*)
FROM public.admissions
WHERE applied_at IS NULL
UNION ALL
SELECT 'payments.paid_without_paid_at', COUNT(*)
FROM public.payments
WHERE LOWER(COALESCE(status, '')) IN ('paid', 'completed') AND paid_at IS NULL;

-- ----------------------------------------------------------------------------
-- 8. OPTIONAL MANUAL REVIEW TEMPLATE (Commented Out — Never Auto-Execute)
-- ----------------------------------------------------------------------------
-- After manually verifying identity ownership via email/phone/ID documents,
-- you may explicitly link a specific legacy student/teacher record to its
-- verified application UUID:
--
-- BEGIN;
-- UPDATE public.applications
-- SET student_record_id = '<VERIFIED_STUDENT_UUID>'
-- WHERE id = '<VERIFIED_APPLICATION_UUID>'
--   AND applicant_type = 'student'
--   AND student_record_id IS NULL;
-- COMMIT;
