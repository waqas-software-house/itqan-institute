'use client';

import { useCallback, useEffect, useState } from 'react';
import { supabaseBrowser } from '@/lib/supabase-browser';
import { authFetch } from '@/lib/api-client';
import { useAdminMutation } from './use-admin-data';
import { useToastHelpers } from './use-toast';
import type { ClientAdmissionData } from '@/lib/admin-format';
import { emitDataChanged, useDataSyncListener } from '@/lib/data-sync';

export interface Student {
  id: string;
  user_id?: string | null;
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
  preferred_timing?: string | null;
  status: 'active' | 'inactive' | 'suspended' | 'pending' | 'approved' | 'rejected';
  is_approved?: boolean;
  approved_at?: string | null;
  enrolled_courses?: string[];
  created_at: string;
  updated_at?: string;
  avatar_url?: string | null;
  academic_details?: string | null;
  admission?: ClientAdmissionData;
}

export interface StudentQueryFilters {
  status?: string;
  admissionStatus?: string;
  course?: string;
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
}

export function useStudents(
  initialPage = 1,
  initialLimit = 10,
  filters: StudentQueryFilters = {}
) {
  const [page, setPage] = useState(initialPage);
  const [limit, setLimit] = useState(initialLimit);
  const [search, setSearch] = useState('');
  const [data, setData] = useState<Student[]>([]);
  const [total, setTotal] = useState(0);
  const [globalTotal, setGlobalTotal] = useState(0);
  const [stats, setStats] = useState<Record<string, number> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { error: showError } = useToastHelpers();

  const { status, admissionStatus, course, sortBy, sortDir } = filters;

  const fetchStudents = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: limit.toString(),
        ...(search && { search }),
        ...(status && { status }),
        ...(admissionStatus && { admissionStatus }),
        ...(course && { course }),
        ...(sortBy && { sortBy }),
        ...(sortDir && { sortDir }),
      });

      const res = await authFetch(`/api/admin/students?${params}`, {
        redirectOnUnauthorized: true,
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json.error || 'Failed to fetch students');
      }

      setData((json.students || []) as Student[]);
      const nextTotal = Number(json.filteredTotal ?? json.total ?? 0);
      setTotal(nextTotal);
      setGlobalTotal(Number(json.globalTotal ?? json.stats?.total ?? nextTotal));
      setStats(json.stats || null);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to fetch students';
      setError(message);
      showError(`Failed to load students: ${message}`);
    } finally {
      setLoading(false);
    }
  }, [page, limit, search, status, admissionStatus, course, sortBy, sortDir]);

  useEffect(() => {
    void fetchStudents();
  }, [fetchStudents]);

  useDataSyncListener(['students', 'applications', 'enrollments'], fetchStudents);

  useEffect(() => {
    const studentsChannel = supabaseBrowser
      .channel('admin-students-paginated')
      .on(
        'postgres_changes' as any,
        { event: '*', schema: 'public', table: 'students' },
        () => {
          void fetchStudents();
        }
      )
      .subscribe();

    const appsChannel = supabaseBrowser
      .channel('admin-students-apps-paginated')
      .on(
        'postgres_changes' as any,
        { event: '*', schema: 'public', table: 'applications' },
        () => {
          void fetchStudents();
        }
      )
      .subscribe();

    return () => {
      supabaseBrowser.removeChannel(studentsChannel);
      supabaseBrowser.removeChannel(appsChannel);
    };
  }, [fetchStudents]);

  const totalPages = Math.max(1, Math.ceil(total / limit));

  return {
    data,
    total,
    globalTotal,
    stats,
    page,
    limit,
    search,
    loading,
    error,
    totalPages,
    setPage,
    setLimit,
    setSearch,
    refetch: fetchStudents,
  };
}

export function useStudentMutations() {
  const createMutation = useAdminMutation<{ student: Student }>('students');
  const updateMutation = useAdminMutation<{ student: Student }>('students');
  const deleteMutation = useAdminMutation<void>('students');

  const createStudent = async (studentData: Partial<Student>) => {
    return createMutation.mutate(
      async () => {
        const res = await authFetch('/api/admin/students', {
          method: 'POST',
          body: JSON.stringify(studentData),
          redirectOnUnauthorized: true,
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(json.error || 'Failed to create student');
        }
        emitDataChanged('students', 'dashboard');
        return json;
      },
      { successMessage: 'Student created successfully' }
    );
  };

  const updateStudent = async (id: string, studentData: Partial<Student>) => {
    return updateMutation.mutate(
      async () => {
        const res = await authFetch(`/api/admin/students/${id}`, {
          method: 'PUT',
          body: JSON.stringify(studentData),
          redirectOnUnauthorized: true,
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(json.error || 'Failed to update student');
        }
        emitDataChanged('students', 'dashboard');
        return json;
      },
      { successMessage: 'Student updated successfully' }
    );
  };

  const deleteStudent = async (id: string) => {
    return deleteMutation.mutate(
      async () => {
        const res = await authFetch(`/api/admin/students/${id}`, {
          method: 'DELETE',
          redirectOnUnauthorized: true,
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(json.error || 'Failed to delete student');
        }
        emitDataChanged('students', 'dashboard', 'enrollments');
      },
      { successMessage: 'Student deleted successfully' }
    );
  };

  return {
    createStudent,
    updateStudent,
    deleteStudent,
    isCreating: createMutation.loading,
    isUpdating: updateMutation.loading,
    isDeleting: deleteMutation.loading,
  };
}
