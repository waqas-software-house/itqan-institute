# Al-Itqan Admission System Guide

This guide covers the rebuilt 4-step admission page (`/admission/`), its Supabase migration, required environment variables, admin review workflow, and staging test checklist.

> **Important:** Back up your Supabase database before running any migration, and test everything on staging before deploying to production. Do not deploy to the live site until you have reviewed and approved the staging results.

---

## 1. Database Migration

File path:
`supabase/migrations/20261229000001_unified_admission_system.sql`

The migration is **additive and non-destructive** — it preserves all existing tables (`courses`, `students`, `teachers`, `admissions`, `users`) and data while adding:
- `application_number_seq` and `generate_application_number()` for unique application IDs
- `profiles` (linked to Supabase Auth users, with privilege-escalation protection trigger and `is_admin()` helper)
- Additive `code` and `display_order` columns on `courses`
- `applications` (with server-assigned `created_at`, `status = 'pending'`, and `applicant_type IN ('student', 'teacher')`)
- `application_education` (optional education history rows per application)
- `admission_rate_limits` (database-backed rate limiting fallback)
- Row Level Security (RLS) policies and explicit grants; legacy `WITH CHECK (true)` anonymous insert policies on `students` and `admissions` removed
- Private storage buckets:
  - `admission-photos` (JPG/PNG, max 2 MB)
  - `admission-documents` (PDF/JPG/PNG, max 5 MB)
- Legacy `admission-files` bucket switched to `public = FALSE` with public read policies removed

Run this SQL file in your **staging** Supabase SQL Editor (or via `supabase db push`) only after taking a database backup.

---

## 2. Environment Variables

Variable names only — **do not commit real values** to Git. Configure these in `.env.local` (staging/local) and your hosting provider's secret settings:

- `NEXT_PUBLIC_SUPABASE_URL=`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY=`
- `SUPABASE_SERVICE_ROLE_KEY=` (server-only — never expose in client code or `NEXT_PUBLIC_` vars)
- `NEXT_PUBLIC_TURNSTILE_SITE_KEY=` (Cloudflare Turnstile site key for CAPTCHA)
- `TURNSTILE_SECRET_KEY=` (server-only Turnstile secret key)
- `UPSTASH_REDIS_REST_URL=` (optional — enables distributed rate limiting; falls back to Supabase `admission_rate_limits`)
- `UPSTASH_REDIS_REST_TOKEN=` (optional — server-only token for Upstash Redis)

---

## 3. Summary of Changes

- **Admission UI (`/admission/`):**
  - Rebuilt into a mobile-first 4-step wizard (`Personal`, `Education`, `Course & Account`, `Review & Submit`) keeping the green & gold brand and full EN/UR/AR RTL support.
  - Separate Student and Teacher tabs showing only relevant fields.
  - Renamed `"Enter your password"` → `"Confirm Password"` and `"Send Message"` → `"Submit Application"`.
  - Fixed Bismillah/badge overlap in the hero, active menu item highlighting in the navbar, and language/theme switcher contrast.
  - Added dedicated `/admission/` page title, description, OpenGraph metadata, and canonical URL (`https://itqaninstitute.com/admission/`).
  - Removed `"Applied"` date field; made education, address, photo, and certificates optional; required guardian name and phone for applicants under 18.
  - Added searchable country selector, country dial code picker with neutral phone example, course preselection via `?course=`, live password strength rules, paste/password-manager support, inline validation with jump-to-first-error, client-side photo compression, upload progress/retry, double-submit lock, and inline `"Clear form"` confirmation.
  - Saves a **text-only draft** in `localStorage` (never passwords or files).
  - Confirmation screen shows the generated application number, next steps, 24–48 hour reply time, and contact details.
- **API & Security:**
  - New `/api/admissions/upload` (rate-limited, file size/extension/magic-byte validation, uploads to private buckets under `pending/...` with no public URL).
  - New `/api/admissions/submit` (rate-limited by IP and email, Zod schema validation, Turnstile check, idempotency check, DB course lookup, Supabase Auth user creation without storing passwords in app tables, server-assigned `created_at` and `status = 'pending'`, rollback on failure).
  - New `/api/admin/applications`, `/api/admin/applications/[id]`, and `/api/admin/applications/[id]/file-url` (admin-only Supabase JWT verification, sanitized search filters, 120-second signed private file links, approval syncs `profiles.is_approved` and legacy `users`/`students`/`enrollments`/`teachers`).
  - Hardened legacy admin routes (`/api/admin/admissions`, `/api/admin/approve`, `/api/admin/registrations`, `/api/admin/registrations/approve`, `/api/admin/enhanced-approvals`) to require verified admin JWTs and sanitize search inputs.
  - Updated `/api/upload` to delegate to `/api/admissions/upload`.
- **Admin Dashboard:**
  - Connected `/dashboard/admin/admissions`, `/dashboard/admin/approvals`, and `/dashboard/admin/approvals/enhanced` to the unified `/api/admin/applications*` endpoints using a shared `AdminApplicationsPanel` component with real Supabase Bearer authentication.

---

## 4. Short Admin Review Guide

1. Sign in with an **administrator** Supabase account (`profiles.role = 'admin'` or legacy `users.role = 'admin'`).
2. Open one of the admin review pages:
   - `/dashboard/admin/admissions` — all applications
   - `/dashboard/admin/approvals` — filtered to **Pending** applications
   - `/dashboard/admin/approvals/enhanced` — full review view
3. Use the search box (name, email, phone, or application number), status filter, and Student/Teacher filter to locate an application.
4. Click **Review** to open the full details modal, including guardian contact (for minors), teaching credentials, optional education rows, and applicant message.
5. Under **Uploaded Documents (Private Storage)**, click **View Photo**, **View CV**, or **Certificate** to generate a temporary link that expires after 2 minutes.
6. Add optional internal notes and choose **Under Review**, **Defer**, **Reject**, or **Approve**.
   - **Teachers** only receive active access after an admin clicks **Approve**.
   - **Students** are synced into legacy `students` and `enrollments` records when approved.

---

## 5. Staging Test Checklist

Run these checks on your staging deployment after applying the SQL migration and setting env vars:

- [ ] **Student submission:** Complete all 4 steps as an adult student with optional fields blank; confirm application number appears and row exists in `applications` with `status = 'pending'`.
- [ ] **Under-18 student:** Enter age `< 18`; confirm guardian name and phone are required before advancing past Step 1.
- [ ] **Teacher submission:** Switch to Teacher tab; confirm student-only fields (age, course timing) are hidden and teacher fields are required; confirm teacher cannot access teaching tools before admin approval.
- [ ] **Duplicate email:** Submit twice with the same email; verify the second request fails gracefully without creating orphan rows.
- [ ] **Oversized / invalid file:** Try uploading a photo `> 2 MB`, a document `> 5 MB`, or a renamed non-image/non-PDF file; confirm rejection with a clear message.
- [ ] **Draft persistence:** Fill Step 1–2, enter a password, select a file, switch language (EN → UR → AR), and refresh the page; confirm text draft remains, RTL layout flips cleanly, and **password and files are NOT saved** in `localStorage`.
- [ ] **Preselected course:** Open `/admission/?course=nazra-quran` (or another valid slug) and confirm the course is preselected.
- [ ] **Slow internet / double click:** Throttle network to Slow 3G and double-click **Submit Application**; confirm upload progress shows and only one application is created.
- [ ] **Unauthorized admin access:** Request `/api/admin/applications`, `/api/admin/admissions`, `/api/admin/approve`, and `/api/admin/registrations` without a token or with a student token; confirm `401` or `403`.
- [ ] **Private storage access:** Verify direct public URLs to `admission-photos` and `admission-documents` fail, while admin **View** buttons return working 120-second signed links.
- [ ] **Admin approve/reject:** Search by application number, inspect files, add notes, approve a student and a teacher, reject a test record, and verify statuses persist across page refresh.
