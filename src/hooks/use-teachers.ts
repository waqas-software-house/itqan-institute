'use client';

import { useCallback, useEffect, useState } from 'react';
import { supabaseBrowser } from '@/lib/supabase-browser';
import { authFetch } from '@/lib/api-client';
import { useAdminMutation } from './use-admin-data';
import { useToastHelpers } from './use-toast';
import type { ClientAdmissionData } from '@/lib/admin-format';

export interface Teacher {
  id: string;
  user_id?: string | null;
  full_name: string;
  email: string;
  phone?: string | null;
  country?: string | null;
  specialization?: string | string[] | null;
  qualification?: string | null;
  qualifications?: string | null;
  experience_years?: number | string | null;
  languages_known?: string[] | null;
  bio?: string | null;
  status: 'active' | 'inactive' | 'suspended' | 'pending' | 'approved' | 'rejected';
  is_approved?: boolean;
  approved_at?: string | null;
  created_at: string;
  updated_at?: string;
  avatar_url?: string | null;
  admission?: ClientAdmissionData;
}

export interface TeacherQueryFilters {
  status?: string;
  admissionStatus?: string;
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
}

export function useTeachers(
  initialPage = 1,
  initialLimit = 10,
  filters: TeacherQueryFilters = {}
) {
  const [page, setPage] = useState(initialPage);
  const [limit, setLimit] = useState(initialLimit);
  const [search, setSearch] = useState('');
  const [data, setData] = useState<Teacher[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { error: showError } = useToastHelpers();

  const { status, admissionStatus, sortBy, sortDir } = filters;

  const fetchTeachers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: limit.toString(),
        ...(search && { search }),
        ...(status && { status }),
        ...(admissionStatus && { admissionStatus }),
        ...(sortBy && { sortBy }),
        ...(sortDir && { sortDir }),
      });

      const res = await authFetch(`/api/admin/teachers?${params}`, {
        redirectOnUnauthorized: true,
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json.error || 'Failed to fetch teachers');
      }

      setData((json.teachers || []) as Teacher[]);
      setTotal(Number(json.total || 0));
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to fetch teachers';
      setError(message);
      showError(`Failed to load teachers: ${message}`);
    } finally {
      setLoading(false);
    }
  }, [page, limit, search, status, admissionStatus, sortBy, sortDir]);

  useEffect(() => {
    void fetchTeachers();
  }, [fetchTeachers]);

  useEffect(() => {
    const channel = supabaseBrowser
      .channel('admin-teachers-paginated')
      .on(
        'postgres_changes' as any,
        { event: '*', schema: 'public', table: 'teachers' },
        () => {
          void fetchTeachers();
        }
      )
      .subscribe();

    return () => {
      supabaseBrowser.removeChannel(channel);
    };
  }, [fetchTeachers]);

  const totalPages = Math.max(1, Math.ceil(total / limit));

  return {
    data,
    total,
    page,
    limit,
    search,
    loading,
    error,
    totalPages,
    setPage,
    setLimit,
    setSearch,
    refetch: fetchTeachers,
  };
}

export function useTeacherMutations() {
  const createMutation = useAdminMutation<{ teacher: Teacher }>('teachers');
  const updateMutation = useAdminMutation<{ teacher: Teacher }>('teachers');
  const deleteMutation = useAdminMutation<void>('teachers');

  const createTeacher = async (teacherData: Partial<Teacher>) => {
    return createMutation.mutate(
      async () => {
        const res = await authFetch('/api/admin/teachers', {
          method: 'POST',
          body: JSON.stringify(teacherData),
          redirectOnUnauthorized: true,
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(json.error || 'Failed to create teacher');
        }
        return json;
      },
      { successMessage: 'Teacher created successfully' }
    );
  };

  const updateTeacher = async (id: string, teacherData: Partial<Teacher>) => {
    return updateMutation.mutate(
      async () => {
        const res = await authFetch(`/api/admin/teachers/${id}`, {
          method: 'PUT',
          body: JSON.stringify(teacherData),
          redirectOnUnauthorized: true,
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(json.error || 'Failed to update teacher');
        }
        return json;
      },
      { successMessage: 'Teacher updated successfully' }
    );
  };

  const deleteTeacher = async (id: string) => {
    return deleteMutation.mutate(
      async () => {
        const res = await authFetch(`/api/admin/teachers/${id}`, {
          method: 'DELETE',
          redirectOnUnauthorized: true,
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(json.error || 'Failed to delete teacher');
        }
      },
      { successMessage: 'Teacher deleted successfully' }
    );
  };

  return {
    createTeacher,
    updateTeacher,
    deleteTeacher,
    isCreating: createMutation.loading,
    isUpdating: updateMutation.loading,
    isDeleting: deleteMutation.loading,
  };
}
