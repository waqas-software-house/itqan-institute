import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { requireAdmin } from '@/lib/admission/auth-server';
import {
  enrichApplications,
  getGlobalApplicationStats,
  getGlobalEntityStats,
  getPaymentSummaryStats,
  isMissingSchemaError,
  type ApplicationRow,
} from '@/lib/admission/admin-records';
import {
  APP_TIMEZONE,
  getCurrentMonthBoundsUtc,
  getTodayDateInTimeZone,
} from '@/lib/timezone';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store, private' };

// GET /api/admin/dashboard - Authoritative single-source-of-truth dashboard stats
export async function GET(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const todayInTz = getTodayDateInTimeZone(APP_TIMEZONE);
    const monthBounds = getCurrentMonthBoundsUtc(new Date(), APP_TIMEZONE);

    const [
      studentStats,
      teacherStats,
      registrationStats,
      legacyAdmissionStats,
      appStats,
      paymentStats,
      activeCoursesRes,
      totalCoursesRes,
      enrollmentsRes,
      recentAppsRes,
      recentAdmissionsRes,
      recentPaymentsRes,
      upcomingSessionsRes,
    ] = await Promise.all([
      getGlobalEntityStats('students'),
      getGlobalEntityStats('teachers'),
      getGlobalEntityStats('registrations'),
      getGlobalEntityStats('admissions'),
      getGlobalApplicationStats(),
      getPaymentSummaryStats(monthBounds),
      supabaseAdmin.from('courses').select('id', { count: 'exact', head: true }).eq('status', 'published'),
      supabaseAdmin.from('courses').select('id', { count: 'exact', head: true }),
      supabaseAdmin.from('enrollments').select('id', { count: 'exact', head: true }).eq('status', 'active'),
      supabaseAdmin
        .from('applications')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(5),
      supabaseAdmin
        .from('admissions')
        .select('*, students(full_name, email), courses(title)')
        .order('applied_at', { ascending: false })
        .limit(5),
      supabaseAdmin
        .from('payments')
        .select('*, students(full_name, email), courses(title)')
        .order('created_at', { ascending: false })
        .limit(5),
      supabaseAdmin
        .from('sessions')
        .select('*, courses(title), teachers(full_name)')
        .gte('scheduled_date', todayInTz)
        .order('scheduled_date', { ascending: true })
        .order('scheduled_time', { ascending: true })
        .limit(5),
    ]);

    const recentApplications =
      !recentAppsRes.error && Array.isArray(recentAppsRes.data)
        ? await enrichApplications(recentAppsRes.data as ApplicationRow[], {
            includeEducation: false,
          })
        : [];

    if (recentAppsRes.error && !isMissingSchemaError(recentAppsRes.error)) {
      console.warn('[admin/dashboard] recent applications warning:', recentAppsRes.error.message);
    }

    const normalizedRecentAdmissions = (recentAdmissionsRes.data || []).map((row) => {
      const student = Array.isArray(row.students) ? row.students[0] : row.students;
      const course = Array.isArray(row.courses) ? row.courses[0] : row.courses;
      return {
        ...row,
        full_name: student?.full_name || null,
        email: student?.email || null,
        course_title: course?.title || null,
        source: 'legacy_admission',
      };
    });

    const normalizedRecentPayments = (recentPaymentsRes.data || []).map((row) => {
      const student = Array.isArray(row.students) ? row.students[0] : row.students;
      const course = Array.isArray(row.courses) ? row.courses[0] : row.courses;
      return {
        ...row,
        student_name: student?.full_name || null,
        student_email: student?.email || null,
        course_title: course?.title || null,
      };
    });

    const normalizedUpcomingSessions = (upcomingSessionsRes.data || []).map((row) => {
      const course = Array.isArray(row.courses) ? row.courses[0] : row.courses;
      const teacher = Array.isArray(row.teachers) ? row.teachers[0] : row.teachers;
      return {
        ...row,
        course_title: course?.title || null,
        teacher_name: teacher?.full_name || null,
      };
    });

    // Distinguish authoritative new `applications` vs legacy `admissions`
    const pendingApplicationsCount = appStats.schemaReady
      ? appStats.pending + appStats.under_review
      : legacyAdmissionStats.pending;

    return NextResponse.json(
      {
        timezone: APP_TIMEZONE,
        today: todayInTz,
        stats: {
          totalStudents: studentStats.total,
          activeStudents: studentStats.active,
          pendingStudents: studentStats.pending,
          approvedStudents: studentStats.approved,
          totalTeachers: teacherStats.total,
          activeTeachers: teacherStats.active,
          pendingTeachers: teacherStats.pending,
          activeCourses: activeCoursesRes.count || 0,
          totalCourses: totalCoursesRes.count || 0,
          totalEnrollments: enrollmentsRes.count || 0,
          pendingAdmissions: pendingApplicationsCount,
          legacyAdmissionsPending: legacyAdmissionStats.pending,
          pendingRegistrations: registrationStats.pending,
          pendingPayments: paymentStats.pendingCount,
          pendingPaymentsAmount: paymentStats.pendingAmount,
          totalRevenue: paymentStats.totalRevenue,
          monthlyRevenue: paymentStats.monthlyRevenue,
          paidPaymentsCount: paymentStats.paidCount,
          totalPaymentsCount: paymentStats.totalCount,
        },
        applicationStats: appStats,
        studentStats,
        teacherStats,
        registrationStats,
        legacyAdmissionStats,
        paymentStats,
        recentApplications,
        recentAdmissions: normalizedRecentAdmissions,
        recentPayments: normalizedRecentPayments,
        upcomingSessions: normalizedUpcomingSessions,
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error('Dashboard error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch dashboard data' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
