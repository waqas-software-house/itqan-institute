-- ============================================================================
-- OPERATOR SCRIPT: Explicit Legacy Administrator Identity Verification & Link
-- Location: supabase/scripts/bootstrap_admin_identity_links.sql
-- (Intentionally outside supabase/migrations/ so it NEVER runs automatically!)
--
-- Rules:
--   - NEVER match or grant admin privileges solely by email.
--   - NEVER delete or overwrite legacy `public.users` rows or UUIDs.
--   - NEVER set dummy passwords. If an admin lacks a Supabase Auth user,
--     invite or create them in Supabase Dashboard -> Authentication -> Users
--     with a verified email and trigger a password reset link.
--   - Run Step 1 first (read-only), verify every UUID pair out-of-band with
--     the administrator owner, then run Step 2 once per verified admin.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- STEP 1: Read-only audit of legacy admins and current Supabase Auth users
-- ----------------------------------------------------------------------------
SELECT
  id AS legacy_user_id,
  email,
  full_name,
  role,
  is_active,
  COALESCE((to_jsonb(u)->>'is_approved')::BOOLEAN, TRUE) AS is_approved,
  created_at
FROM public.users u
WHERE u.role = 'admin'
ORDER BY created_at ASC;

SELECT
  id AS auth_user_id,
  email,
  email_confirmed_at,
  last_sign_in_at,
  created_at
FROM auth.users
ORDER BY created_at ASC;

SELECT
  l.auth_user_id,
  l.legacy_user_id,
  l.verified_by,
  l.is_active,
  l.verified_at,
  l.revoked_at
FROM public.admin_identity_links l
ORDER BY l.verified_at ASC;

-- ----------------------------------------------------------------------------
-- STEP 2: Explicit transactional link template (UNCOMMENT ONLY AFTER VERIFYING
--         EXACT UUID PAIR OUT-OF-BAND — replace ALL angle-bracket placeholders)
-- ----------------------------------------------------------------------------
/*
BEGIN;

DO $$
DECLARE
  v_auth_user_id   UUID := '<VERIFIED_AUTH_USER_UUID>'::UUID;
  v_legacy_user_id UUID := '<VERIFIED_LEGACY_ADMIN_UUID>'::UUID;
  v_verified_by    TEXT := '<OPERATOR_NAME_OR_TICKET_ID>';
  v_notes          TEXT := 'Verified out-of-band identity ownership before linking.';

  v_legacy RECORD;
  v_auth   RECORD;
BEGIN
  SELECT id, email, full_name, role, is_active,
         COALESCE((to_jsonb(u)->>'is_approved')::BOOLEAN, TRUE) AS is_approved
  INTO v_legacy
  FROM public.users u
  WHERE u.id = v_legacy_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Legacy user UUID % not found in public.users', v_legacy_user_id;
  END IF;

  IF v_legacy.role <> 'admin' OR v_legacy.is_active <> TRUE OR v_legacy.is_approved <> TRUE THEN
    RAISE EXCEPTION 'Legacy user % must be role=admin, is_active=true, is_approved=true', v_legacy_user_id;
  END IF;

  SELECT id, email, email_confirmed_at
  INTO v_auth
  FROM auth.users
  WHERE id = v_auth_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Auth user UUID % not found in auth.users', v_auth_user_id;
  END IF;

  IF v_auth.email_confirmed_at IS NULL THEN
    RAISE EXCEPTION 'Auth user % email is not confirmed yet — confirm or invite before linking admin privileges', v_auth_user_id;
  END IF;

  -- Record explicit audited identity link (preserves legacy UUID & row intact)
  INSERT INTO public.admin_identity_links (
    auth_user_id,
    legacy_user_id,
    verified_by,
    verification_notes,
    is_active,
    verified_at,
    revoked_at
  ) VALUES (
    v_auth_user_id,
    v_legacy_user_id,
    v_verified_by,
    v_notes,
    TRUE,
    NOW(),
    NULL
  )
  ON CONFLICT (auth_user_id) DO UPDATE SET
    legacy_user_id = EXCLUDED.legacy_user_id,
    verified_by = EXCLUDED.verified_by,
    verification_notes = EXCLUDED.verification_notes,
    is_active = TRUE,
    revoked_at = NULL,
    updated_at = NOW();

  -- Sync Auth-linked `admission_profiles` so AuthContext & API routes agree
  INSERT INTO public.admission_profiles (
    id,
    email,
    full_name,
    role,
    is_active,
    is_approved,
    legacy_user_id,
    created_at,
    updated_at
  ) VALUES (
    v_auth_user_id,
    LOWER(v_auth.email),
    COALESCE(NULLIF(v_legacy.full_name, ''), SPLIT_PART(v_auth.email, '@', 1)),
    'admin',
    TRUE,
    TRUE,
    v_legacy_user_id,
    NOW(),
    NOW()
  )
  ON CONFLICT (id) DO UPDATE SET
    role = 'admin',
    is_active = TRUE,
    is_approved = TRUE,
    legacy_user_id = EXCLUDED.legacy_user_id,
    updated_at = NOW();
END $$;

COMMIT;
*/

-- ----------------------------------------------------------------------------
-- STEP 3: Verification query (expect 3 rows after all 3 admins are linked)
--         Every row must show legacy_active=true, legacy_approved=true,
--         link_active=true, revoked_at IS NULL, profile_active=true,
--         profile_approved=true, legacy_role='admin', profile_role='admin'.
-- ----------------------------------------------------------------------------
SELECT
  l.auth_user_id,
  l.legacy_user_id,
  u.role AS legacy_role,
  u.is_active AS legacy_active,
  COALESCE((to_jsonb(u)->>'is_approved')::BOOLEAN, TRUE) AS legacy_approved,
  p.role AS profile_role,
  p.is_active AS profile_active,
  p.is_approved AS profile_approved,
  p.legacy_user_id AS profile_legacy_user_id,
  l.is_active AS link_active,
  l.revoked_at,
  l.verified_by,
  l.verified_at
FROM public.admin_identity_links l
JOIN public.users u ON u.id = l.legacy_user_id
LEFT JOIN public.admission_profiles p ON p.id = l.auth_user_id
ORDER BY l.verified_at ASC;

-- ----------------------------------------------------------------------------
-- STEP 4: Emergency revoke snippet (blocks ALL SQL, API, and AuthContext
--         admin paths immediately while preserving the legacy user & audit row)
-- ----------------------------------------------------------------------------
/*
BEGIN;
-- 1. Revoke the explicit identity link (global kill-switch in is_admission_admin() & auth-server)
UPDATE public.admin_identity_links
SET is_active = FALSE, revoked_at = NOW(), updated_at = NOW()
WHERE auth_user_id = '<AUTH_USER_UUID_TO_REVOKE>'::UUID;

-- 2. Deactivate & unapprove the Auth-linked admission profile
UPDATE public.admission_profiles
SET is_active = FALSE, is_approved = FALSE, updated_at = NOW()
WHERE id = '<AUTH_USER_UUID_TO_REVOKE>'::UUID;

-- 3. (Optional) Also suspend the legacy public.users admin record itself:
-- UPDATE public.users
-- SET is_active = FALSE, is_approved = FALSE, updated_at = NOW()
-- WHERE id = '<LEGACY_ADMIN_UUID_TO_SUSPEND>'::UUID;
COMMIT;
*/
