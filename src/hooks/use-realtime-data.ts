"use client";

import { useState, useEffect, useCallback } from 'react';
import { supabaseBrowser } from '@/lib/supabase-browser';
import { authFetch } from '@/lib/api-client';
import type { ClientAdmissionData } from '@/lib/admin-format';
import { emitDataChanged, useDataSyncListener } from '@/lib/data-sync';

// Generic hook for fetching and subscribing to data
export function useRealtimeData<T>(
  tableName: string,
  queryFn: () => Promise<{ data: T[] | null; error: Error | null }>,
  filter?: string
) {
  const [data, setData] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const { data: result, error: fetchError } = await queryFn();
      if (fetchError) {
        setError(fetchError.message);
      } else {
        setData(result || []);
        setError(null);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  }, [queryFn]);

  useEffect(() => {
    fetchData();

    // Subscribe to real-time changes
    const channel = supabaseBrowser
      .channel(`public:${tableName}`)
      .on(
        'postgres_changes' as any,
        {
          event: '*',
          schema: 'public',
          table: tableName,
          ...(filter && { filter })
        },
        (payload: { eventType: string; new: T & { id: string }; old: { id: string } }) => {
          if (payload.eventType === 'INSERT') {
            setData((prev) => [...prev, payload.new as T]);
          } else if (payload.eventType === 'UPDATE') {
            setData((prev) =>
              prev.map((item) =>
                (item as T & { id: string }).id === payload.new.id ? (payload.new as T) : item
              )
            );
          } else if (payload.eventType === 'DELETE') {
            setData((prev) =>
              prev.filter((item) => (item as T & { id: string }).id !== payload.old.id)
            );
          }
        }
      )
      .subscribe();

    return () => {
      supabaseBrowser.removeChannel(channel);
    };
  }, [tableName, filter, fetchData]);

  return { data, loading, error, refetch: fetchData };
}

// Admin Dashboard Hook with deferred real-time connection
export function useAdminDashboard() {
  const [stats, setStats] = useState<Record<string, number>>({
    totalStudents: 0,
    totalTeachers: 0,
    activeCourses: 0,
    pendingAdmissions: 0,
    legacyAdmissionsPending: 0,
    pendingRegistrations: 0,
    totalEnrollments: 0,
    totalRevenue: 0,
    monthlyRevenue: 0,
    pendingPayments: 0,
  });
  const [applicationStats, setApplicationStats] = useState<Record<string, number>>({
    total: 0,
    pending: 0,
    under_review: 0,
    approved: 0,
    rejected: 0,
    deferred: 0,
  });
  const [studentStats, setStudentStats] = useState<Record<string, number> | null>(null);
  const [teacherStats, setTeacherStats] = useState<Record<string, number> | null>(null);
  const [registrationStats, setRegistrationStats] = useState<Record<string, number> | null>(null);
  const [paymentStats, setPaymentStats] = useState<Record<string, number> | null>(null);
  const [recentApplications, setRecentApplications] = useState<Record<string, unknown>[]>([]);
  const [recentAdmissions, setRecentAdmissions] = useState<Record<string, unknown>[]>([]);
  const [recentPayments, setRecentPayments] = useState<Record<string, unknown>[]>([]);
  const [upcomingSessions, setUpcomingSessions] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchDashboardData = useCallback(async () => {
    try {
      setLoading(true);
      const res = await authFetch('/api/admin/dashboard', { redirectOnUnauthorized: true });
      const data = await res.json();

      if (!res.ok) throw new Error(data.error || 'Failed to fetch dashboard');

      setStats(data.stats || {});
      setApplicationStats(data.applicationStats || {
        total: 0,
        pending: 0,
        under_review: 0,
        approved: 0,
        rejected: 0,
        deferred: 0,
      });
      setStudentStats(data.studentStats || null);
      setTeacherStats(data.teacherStats || null);
      setRegistrationStats(data.registrationStats || null);
      setPaymentStats(data.paymentStats || null);
      setRecentApplications(data.recentApplications || []);
      setRecentAdmissions(data.recentAdmissions || []);
      setRecentPayments(data.recentPayments || []);
      setUpcomingSessions(data.upcomingSessions || []);
    } catch (error) {
      console.error('Failed to fetch dashboard data:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useDataSyncListener(
    [
      'dashboard',
      'applications',
      'admissions',
      'registrations',
      'students',
      'teachers',
      'courses',
      'enrollments',
      'payments',
      'sessions',
      'lessons',
    ],
    fetchDashboardData
  );

  useEffect(() => {
    fetchDashboardData();

    let active = true;
    let channels: ReturnType<typeof supabaseBrowser.channel>[] = [];

    // Defer real-time subscriptions slightly to prioritize initial render; clean up outside setTimeout
    const timeoutId = setTimeout(() => {
      if (!active) return;
      channels = [
        { name: 'applications', table: 'applications' },
        { name: 'admissions', table: 'admissions' },
        { name: 'registrations', table: 'registrations' },
        { name: 'payments', table: 'payments' },
        { name: 'students', table: 'students' },
        { name: 'teachers', table: 'teachers' },
        { name: 'courses', table: 'courses' },
        { name: 'enrollments', table: 'enrollments' },
        { name: 'sessions', table: 'sessions' },
      ].map((config) =>
        supabaseBrowser
          .channel(`admin-${config.name}`)
          .on('postgres_changes' as any, { event: '*', schema: 'public', table: config.table }, () => {
            fetchDashboardData();
          })
          .subscribe()
      );
    }, 1500);

    return () => {
      active = false;
      clearTimeout(timeoutId);
      channels.forEach((channel) => {
        supabaseBrowser.removeChannel(channel);
      });
    };
  }, [fetchDashboardData]);

  return {
    stats,
    applicationStats,
    studentStats,
    teacherStats,
    registrationStats,
    paymentStats,
    recentApplications,
    recentAdmissions,
    recentPayments,
    upcomingSessions,
    loading,
    refetch: fetchDashboardData,
  };
}

// Admin Students Hook
interface Student {
  id: string;
  full_name: string;
  email: string;
  phone: string;
  country: string;
  age: number;
  language: string;
  status: "active" | "inactive" | "suspended";
  enrolled_courses: string[];
  created_at: string;
  updated_at?: string;
  avatar_url?: string;
}

export function useAdminStudents(page = 1, limit = 10, search = '', status = '') {
  const [students, setStudents] = useState<Student[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchStudents = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: limit.toString(),
        ...(search && { search }),
        ...(status && { status })
      });
      
      const res = await authFetch(`/api/admin/students?${params}`, { redirectOnUnauthorized: true });
      const data = await res.json();
      
      if (!res.ok) throw new Error(data.error);
      
      setStudents((data.students || []) as Student[]);
      setTotal(data.total || 0);
      setError(null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  }, [page, limit, search, status]);

  useDataSyncListener(['students', 'applications', 'enrollments'], fetchStudents);

  useEffect(() => {
    fetchStudents();

    const studentsChannel = supabaseBrowser
      .channel('admin-students-table')
      .on('postgres_changes' as any, { event: '*', schema: 'public', table: 'students' }, () => {
        fetchStudents();
      })
      .subscribe();

    const applicationsChannel = supabaseBrowser
      .channel('admin-students-applications')
      .on('postgres_changes' as any, { event: '*', schema: 'public', table: 'applications' }, () => {
        fetchStudents();
      })
      .subscribe();

    return () => {
      supabaseBrowser.removeChannel(studentsChannel);
      supabaseBrowser.removeChannel(applicationsChannel);
    };
  }, [fetchStudents]);

  const createStudent = async (studentData: Record<string, unknown>) => {
    const res = await authFetch('/api/admin/students', {
      method: 'POST',
      body: JSON.stringify(studentData),
      redirectOnUnauthorized: true
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    emitDataChanged('students', 'dashboard');
    fetchStudents();
    return data;
  };

  const updateStudent = async (id: string, studentData: Record<string, unknown>) => {
    const res = await authFetch(`/api/admin/students/${id}`, {
      method: 'PUT',
      body: JSON.stringify(studentData),
      redirectOnUnauthorized: true
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    emitDataChanged('students', 'dashboard');
    fetchStudents();
    return data;
  };

  const deleteStudent = async (id: string) => {
    const res = await authFetch(`/api/admin/students/${id}`, {
      method: 'DELETE',
      redirectOnUnauthorized: true
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    emitDataChanged('students', 'dashboard');
    fetchStudents();
    return data;
  };

  return {
    students,
    total,
    loading,
    error,
    refetch: fetchStudents,
    createStudent,
    updateStudent,
    deleteStudent
  };
}

// Teacher Dashboard Hook with deferred real-time
export function useTeacherDashboard(teacherId: string | null) {
  const [stats, setStats] = useState<{
    totalStudents: number;
    totalEnrollments?: number;
    todaysClasses: number;
    totalCourses: number;
    hoursThisWeek: number;
    classesThisMonth?: number;
    completedThisMonth?: number;
  }>({
    totalStudents: 0,
    totalEnrollments: 0,
    todaysClasses: 0,
    totalCourses: 0,
    hoursThisWeek: 0,
    classesThisMonth: 0,
    completedThisMonth: 0,
  });
  const [todaySchedule, setTodaySchedule] = useState<Record<string, unknown>[]>([]);
  const [students, setStudents] = useState<Record<string, unknown>[]>([]);
  const [attendanceRate, setAttendanceRate] = useState<number | null>(null);
  const [totalSessions, setTotalSessions] = useState<number>(0);
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    if (!teacherId) return;
    
    setLoading(true);
    try {
      // Use centralized authenticated API client with Supabase JWT
      const res = await authFetch(`/api/teacher/dashboard?teacherId=${teacherId}`, { redirectOnUnauthorized: true });
      const data = await res.json();
      
      if (!res.ok) throw new Error(data.error || 'Failed to fetch dashboard');
      
      setStats(data.stats || {});
      setTodaySchedule(data.todaySchedule || []);
      setStudents(data.students || []);
      setAttendanceRate(typeof data.attendanceRate === 'number' ? data.attendanceRate : null);
      setTotalSessions(typeof data.totalSessions === 'number' ? data.totalSessions : 0);
    } catch (error) {
      console.error('Teacher dashboard error:', error);
    } finally {
      setLoading(false);
    }
  }, [teacherId]);

  useDataSyncListener(['dashboard', 'sessions', 'enrollments', 'attendance', 'students'], fetchData, Boolean(teacherId));

  useEffect(() => {
    fetchData();

    if (!teacherId) return;

    let active = true;
    let channels: ReturnType<typeof supabaseBrowser.channel>[] = [];

    const timeoutId = setTimeout(() => {
      if (!active) return;
      const enrollmentsChannel = supabaseBrowser
        .channel(`teacher-enrollments-${teacherId}`)
        .on(
          'postgres_changes' as any,
          { event: '*', schema: 'public', table: 'enrollments' },
          () => fetchData()
        )
        .subscribe();

      const sessionsChannel = supabaseBrowser
        .channel(`teacher-sessions-${teacherId}`)
        .on(
          'postgres_changes' as any,
          { event: '*', schema: 'public', table: 'sessions', filter: `teacher_id=eq.${teacherId}` },
          () => fetchData()
        )
        .subscribe();

      channels = [enrollmentsChannel, sessionsChannel];
    }, 1500);

    return () => {
      active = false;
      clearTimeout(timeoutId);
      channels.forEach((channel) => supabaseBrowser.removeChannel(channel));
    };
  }, [teacherId, fetchData]);

  return { stats, todaySchedule, students, attendanceRate, totalSessions, loading, refetch: fetchData };
}

// Teacher Students Hook
export function useTeacherStudents(teacherId: string | null, courseId?: string) {
  const [students, setStudents] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchStudents = useCallback(async () => {
    if (!teacherId) return;
    
    setLoading(true);
    try {
      const params = new URLSearchParams({ teacherId });
      if (courseId) params.append('courseId', courseId);
      
      const res = await authFetch(`/api/teacher/students?${params}`, { redirectOnUnauthorized: true });
      const data = await res.json();
      
      if (!res.ok) throw new Error(data.error);
      
      setStudents(data.students || []);
      setError(null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  }, [teacherId, courseId]);

  useEffect(() => {
    fetchStudents();

    if (!teacherId) return;

    const channel = supabaseBrowser
      .channel('teacher-students-list')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'enrollments', filter: `teacher_id=eq.${teacherId}` },
        () => fetchStudents()
      )
      .subscribe();

    return () => {
      supabaseBrowser.removeChannel(channel);
    };
  }, [teacherId, fetchStudents]);

  const markAttendance = async (attendanceData: Record<string, unknown>) => {
    const res = await authFetch('/api/teacher/students', {
      method: 'POST',
      body: JSON.stringify(attendanceData),
      redirectOnUnauthorized: true
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    return data;
  };

  return { students, loading, error, refetch: fetchStudents, markAttendance };
}

// Student Dashboard Hook with deferred real-time
export function useStudentDashboard(studentId: string | null) {
  const [enrollments, setEnrollments] = useState<Record<string, unknown>[]>([]);
  const [upcomingSessions, setUpcomingSessions] = useState<Record<string, unknown>[]>([]);
  const [certificates, setCertificates] = useState<Record<string, unknown>[]>([]);
  const [attendanceRate, setAttendanceRate] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    if (!studentId) return;
    
    setLoading(true);
    try {
      const res = await authFetch(`/api/student/dashboard?studentId=${studentId}`, { redirectOnUnauthorized: true });
      if (!res.ok) throw new Error('Failed to fetch student dashboard');
      const data = await res.json();
      
      setEnrollments(data.enrollments || []);
      setUpcomingSessions(data.upcomingSessions || []);
      setCertificates(data.certificates || []);
      setAttendanceRate(typeof data.attendanceRate === 'number' ? data.attendanceRate : null);
    } catch (error) {
      console.error('Student dashboard error:', error);
    } finally {
      setLoading(false);
    }
  }, [studentId]);

  useDataSyncListener(['dashboard', 'enrollments', 'sessions', 'attendance', 'profile'], fetchData, Boolean(studentId));

  useEffect(() => {
    fetchData();

    if (!studentId) return;

    let active = true;
    let channels: ReturnType<typeof supabaseBrowser.channel>[] = [];

    const timeoutId = setTimeout(() => {
      if (!active) return;
      const enrollmentsChannel = supabaseBrowser
        .channel(`student-enrollments-${studentId}`)
        .on(
          'postgres_changes' as any,
          { event: '*', schema: 'public', table: 'enrollments', filter: `student_id=eq.${studentId}` },
          () => fetchData()
        )
        .subscribe();

      const sessionsChannel = supabaseBrowser
        .channel(`student-sessions-${studentId}`)
        .on(
          'postgres_changes' as any,
          { event: '*', schema: 'public', table: 'sessions', filter: `student_id=eq.${studentId}` },
          () => fetchData()
        )
        .subscribe();

      const certificatesChannel = supabaseBrowser
        .channel(`student-certificates-${studentId}`)
        .on(
          'postgres_changes' as any,
          { event: '*', schema: 'public', table: 'certificates', filter: `student_id=eq.${studentId}` },
          () => fetchData()
        )
        .subscribe();

      channels = [enrollmentsChannel, sessionsChannel, certificatesChannel];
    }, 1500);

    return () => {
      active = false;
      clearTimeout(timeoutId);
      channels.forEach((channel) => supabaseBrowser.removeChannel(channel));
    };
  }, [studentId, fetchData]);

  return { enrollments, upcomingSessions, certificates, attendanceRate, loading, refetch: fetchData };
}

// Student Attendance Hook
export function useStudentAttendance(studentId: string | null) {
  const [records, setRecords] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchAttendance = useCallback(async () => {
    if (!studentId) return;
    
    setLoading(true);
    try {
      const res = await authFetch(`/api/student/attendance?studentId=${studentId}`, { redirectOnUnauthorized: true });
      const data = await res.json();
      
      if (!res.ok) throw new Error(data.error);
      
      setRecords(data.records || []);
      setError(null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  }, [studentId]);

  useEffect(() => {
    fetchAttendance();

    if (!studentId) return;

    const channel = supabaseBrowser
      .channel('student-attendance-records')
      .on(
        'postgres_changes' as any,
        { event: '*', schema: 'public', table: 'attendance', filter: `student_id=eq.${studentId}` },
        () => fetchAttendance()
      )
      .subscribe();

    return () => {
      supabaseBrowser.removeChannel(channel);
    };
  }, [studentId, fetchAttendance]);

  return { records, loading, error, refetch: fetchAttendance };
}

// Student Certificates Hook
export function useStudentCertificates(studentId: string | null) {
  const [certificates, setCertificates] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchCertificates = useCallback(async () => {
    if (!studentId) return;
    
    setLoading(true);
    try {
      const res = await authFetch(`/api/student/certificates?studentId=${studentId}`, { redirectOnUnauthorized: true });
      const data = await res.json();
      
      if (!res.ok) throw new Error(data.error);
      
      setCertificates(data.certificates || []);
      setError(null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  }, [studentId]);

  useEffect(() => {
    fetchCertificates();

    if (!studentId) return;

    const channel = supabaseBrowser
      .channel('student-certs')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'certificates', filter: `student_id=eq.${studentId}` },
        () => fetchCertificates()
      )
      .subscribe();

    return () => {
      supabaseBrowser.removeChannel(channel);
    };
  }, [studentId, fetchCertificates]);

  return { certificates, loading, error, refetch: fetchCertificates };
}

// Admin Registrations Hook with real-time updates
export interface Registration {
  id: string;
  user_id?: string | null;
  user_type: 'student' | 'teacher';
  full_name: string;
  email: string;
  phone?: string | null;
  country?: string | null;
  city?: string | null;
  full_address?: string | null;
  age?: number | null;
  language?: string | null;
  guardian_name?: string | null;
  guardian_phone?: string | null;
  guardian_relation?: string | null;
  course_id?: string | null;
  preferred_timing?: string | null;
  start_date?: string | null;
  specialization?: string | null;
  qualification?: string | null;
  qualifications?: string | null;
  experience_years?: number | string | null;
  bio?: string | null;
  cv_url?: string | null;
  certification_url?: string | null;
  languages_known?: string[] | null;
  status: 'pending' | 'approved' | 'rejected' | 'inactive' | 'suspended' | 'under_review' | 'deferred';
  reviewed_by?: string | null;
  reviewed_at?: string | null;
  admin_notes?: string | null;
  original_id?: string;
  created_at: string;
  updated_at?: string;
  courses?: { title: string };
  admission?: ClientAdmissionData;
}

export interface RegistrationFilters {
  status?: string;
  userType?: string;
  admissionStatus?: string;
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
}

export function useAdminRegistrations(
  initialPage = 1,
  initialLimit = 10,
  filters: RegistrationFilters = {}
) {
  const [data, setData] = useState<Registration[]>([]);
  const [total, setTotal] = useState(0);
  const [globalTotal, setGlobalTotal] = useState(0);
  const [stats, setStats] = useState<Record<string, number> | null>(null);
  const [page, setPage] = useState(initialPage);
  const [limit] = useState(initialLimit);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const { status, userType, admissionStatus, sortBy, sortDir } = filters;

  const fetchRegistrations = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: limit.toString(),
        ...(search && { search }),
        ...(status && { status }),
        ...(userType && { userType }),
        ...(admissionStatus && { admissionStatus }),
        ...(sortBy && { sortBy }),
        ...(sortDir && { sortDir }),
      });

      const res = await authFetch(`/api/admin/registrations?${params}`, {
        redirectOnUnauthorized: true
      });
      const json = await res.json().catch(() => ({}));

      if (!res.ok) throw new Error(json.error || 'Failed to fetch registrations');

      setData((json.registrations || []) as Registration[]);
      const nextTotal = Number(json.filteredTotal ?? json.total ?? json.pagination?.total ?? json.registrations?.length ?? 0);
      setTotal(nextTotal);
      setGlobalTotal(Number(json.globalTotal ?? json.stats?.total ?? nextTotal));
      setStats(json.stats || null);
      setError(null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  }, [page, limit, search, status, userType, admissionStatus, sortBy, sortDir]);

  useDataSyncListener(['registrations', 'applications', 'students', 'teachers'], fetchRegistrations);

  useEffect(() => {
    fetchRegistrations();

    const channel = supabaseBrowser
      .channel('admin-registrations')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'registrations' }, () => {
        fetchRegistrations();
      })
      .subscribe();

    const appsChannel = supabaseBrowser
      .channel('admin-registrations-applications')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'applications' }, () => {
        fetchRegistrations();
      })
      .subscribe();

    return () => {
      supabaseBrowser.removeChannel(channel);
      supabaseBrowser.removeChannel(appsChannel);
    };
  }, [fetchRegistrations]);

  const createRegistration = async (registrationData: Record<string, unknown>) => {
    const res = await authFetch('/api/admin/registrations', {
      method: 'POST',
      body: JSON.stringify(registrationData),
      redirectOnUnauthorized: true
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    emitDataChanged('registrations', 'dashboard');
    fetchRegistrations();
    return data;
  };

  const updateRegistration = async (id: string, registrationData: Record<string, unknown>) => {
    const res = await authFetch('/api/admin/registrations', {
      method: 'PUT',
      body: JSON.stringify({ id, ...registrationData }),
      redirectOnUnauthorized: true
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    emitDataChanged('registrations', 'dashboard');
    fetchRegistrations();
    return data;
  };

  const deleteRegistration = async (id: string) => {
    const res = await authFetch(`/api/admin/registrations?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
      redirectOnUnauthorized: true
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    emitDataChanged('registrations', 'dashboard');
    fetchRegistrations();
    return data;
  };

  const approveRegistration = async (id: string, adminId: string, notes?: string) => {
    const res = await authFetch('/api/admin/registrations/approve', {
      method: 'POST',
      body: JSON.stringify({ id, action: 'approve', adminId, adminNotes: notes }),
      redirectOnUnauthorized: true
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    emitDataChanged('registrations', 'students', 'teachers', 'applications', 'admissions', 'enrollments', 'dashboard');
    fetchRegistrations();
    return data;
  };

  const rejectRegistration = async (id: string, adminId: string, notes?: string) => {
    const res = await authFetch('/api/admin/registrations/approve', {
      method: 'POST',
      body: JSON.stringify({ id, action: 'reject', adminId, adminNotes: notes }),
      redirectOnUnauthorized: true
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    emitDataChanged('registrations', 'students', 'teachers', 'applications', 'admissions', 'dashboard');
    fetchRegistrations();
    return data;
  };

  const totalPages = Math.ceil(total / limit) || 1;

  return {
    data,
    total,
    globalTotal,
    stats,
    page,
    limit,
    search,
    loading,
    totalPages,
    setPage,
    setSearch,
    refetch: fetchRegistrations,
    createRegistration,
    updateRegistration,
    deleteRegistration,
    approveRegistration,
    rejectRegistration,
    error
  };
}
