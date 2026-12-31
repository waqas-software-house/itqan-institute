"use client";

import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { supabaseBrowser } from '@/lib/supabase-browser';
import { clearClientAuthState, syncNavigationCookie } from '@/lib/api-client';
import { useRouter } from 'next/navigation';

interface User {
  id: string;
  email: string;
  full_name: string;
  role: 'admin' | 'teacher' | 'student';
  is_active: boolean;
  is_approved?: boolean;
  created_at?: string;
  last_login?: string;
}

interface AuthContextType {
  user: User | null;
  accessToken: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string, rememberMe?: boolean) => Promise<{ success: boolean; user?: User; error?: string }>;
  logout: () => Promise<void>;
  checkAuth: () => Promise<void>;
  hasRole: (roles: string | string[]) => boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

/**
 * Loads the authoritative user profile from `admission_profiles` (Auth-linked schema)
 * with fallback strictly by exact UUID to legacy `users`.
 * For administrators, cross-checks `public.is_admission_admin()` so revoked, inactive,
 * or unapproved linked legacy administrators stay consistent across SQL, API, and UI.
 */
async function verifyAdmissionAdminStatus(): Promise<boolean> {
  const { data, error } = await supabaseBrowser.rpc('is_admission_admin');
  if (error) {
    // Only fail closed when the RPC exists and denies or errors unexpectedly;
    // if the migration has not yet been applied (42883/PGRST202), keep existing legacy login behavior.
    if (error.code === '42883' || error.code === 'PGRST202') {
      return true;
    }
    return false;
  }
  return data === true;
}

async function fetchAuthoritativeUser(userId: string, email: string): Promise<User | null> {
  const { data: profile, error: profileError } = await supabaseBrowser
    .from('admission_profiles')
    .select('id, email, full_name, role, is_active, is_approved, created_at')
    .eq('id', userId)
    .maybeSingle();

  if (!profileError && profile) {
    if (profile.role !== 'admin' && profile.role !== 'teacher' && profile.role !== 'student') {
      return null;
    }
    if (profile.role === 'admin') {
      const stillAuthorized = await verifyAdmissionAdminStatus();
      if (!stillAuthorized) {
        return null;
      }
    }
    return {
      id: profile.id,
      email: profile.email || email,
      full_name: profile.full_name || email.split('@')[0] || 'User',
      role: profile.role,
      is_active: profile.is_active === true,
      is_approved: profile.is_approved === true,
      created_at: profile.created_at,
    };
  }

  let legacyUser: {
    id: string;
    email: string | null;
    full_name: string | null;
    role: string | null;
    is_active: boolean | null;
    is_approved?: boolean | null;
    created_at?: string;
    last_login?: string;
  } | null = null;

  const { data: legacyWithApproval, error: legacyError } = await supabaseBrowser
    .from('users')
    .select('id, email, full_name, role, is_active, is_approved, created_at, last_login')
    .eq('id', userId)
    .maybeSingle();

  if (legacyError?.code === '42703') {
    const { data: legacyBasic, error: legacyBasicError } = await supabaseBrowser
      .from('users')
      .select('id, email, full_name, role, is_active, created_at, last_login')
      .eq('id', userId)
      .maybeSingle();
    if (!legacyBasicError) {
      legacyUser = legacyBasic;
    }
  } else if (!legacyError) {
    legacyUser = legacyWithApproval;
  }

  if (legacyUser && (legacyUser.role === 'admin' || legacyUser.role === 'teacher' || legacyUser.role === 'student')) {
    if (legacyUser.role === 'admin') {
      const stillAuthorized = await verifyAdmissionAdminStatus();
      if (!stillAuthorized) {
        return null;
      }
    }
    const isApproved =
      'is_approved' in legacyUser && legacyUser.is_approved !== undefined
        ? legacyUser.is_approved === true
        : legacyUser.is_active === true;
    return {
      id: legacyUser.id,
      email: legacyUser.email || email,
      full_name: legacyUser.full_name || email.split('@')[0] || 'User',
      role: legacyUser.role,
      is_active: legacyUser.is_active === true,
      is_approved: isApproved,
      created_at: legacyUser.created_at,
      last_login: legacyUser.last_login,
    };
  }

  return null;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const mountedRef = useRef(true);

  const isPasswordRecoveryRoute = useCallback((): boolean => {
    if (typeof window === 'undefined') return false;
    const pathname = window.location.pathname || '';
    const hash = window.location.hash || '';
    return pathname.startsWith('/auth/reset-password') || hash.includes('type=recovery');
  }, []);

  const checkAuth = useCallback(async () => {
    try {
      // Never auto-signout or promote a password recovery session into a full dashboard session
      if (isPasswordRecoveryRoute()) {
        clearClientAuthState();
        if (mountedRef.current) {
          setUser(null);
          setAccessToken(null);
        }
        return;
      }

      const { data: { session }, error } = await supabaseBrowser.auth.getSession();

      if (error || !session?.user || !session.access_token) {
        // Never fall back to localStorage user objects without a real Supabase session
        clearClientAuthState();
        if (mountedRef.current) {
          setUser(null);
          setAccessToken(null);
        }
        return;
      }

      const authoritativeUser = await fetchAuthoritativeUser(
        session.user.id,
        session.user.email || ''
      );

      if (!authoritativeUser || !authoritativeUser.is_active) {
        await supabaseBrowser.auth.signOut({ scope: 'local' }).catch(() => undefined);
        clearClientAuthState();
        if (mountedRef.current) {
          setUser(null);
          setAccessToken(null);
        }
        return;
      }

      if (
        (authoritativeUser.role === 'admin' || authoritativeUser.role === 'teacher') &&
        !authoritativeUser.is_approved
      ) {
        await supabaseBrowser.auth.signOut({ scope: 'local' }).catch(() => undefined);
        clearClientAuthState();
        if (mountedRef.current) {
          setUser(null);
          setAccessToken(null);
        }
        return;
      }

      const hadPersistentCopy =
        typeof window !== 'undefined' && Boolean(localStorage.getItem('user'));
      syncNavigationCookie(authoritativeUser, hadPersistentCopy);

      if (mountedRef.current) {
        setUser(authoritativeUser);
        setAccessToken(session.access_token);
      }
    } catch (err) {
      console.error('[AuthContext] Session check failed:', err instanceof Error ? err.message : 'Unknown error');
      clearClientAuthState();
      if (mountedRef.current) {
        setUser(null);
        setAccessToken(null);
      }
    } finally {
      if (mountedRef.current) {
        setIsLoading(false);
      }
    }
  }, [isPasswordRecoveryRoute]);

  useEffect(() => {
    mountedRef.current = true;
    void checkAuth();

    const { data: { subscription } } = supabaseBrowser.auth.onAuthStateChange(
      async (event, session) => {
        if (event === 'PASSWORD_RECOVERY' || isPasswordRecoveryRoute()) {
          clearClientAuthState();
          if (mountedRef.current) {
            setUser(null);
            setAccessToken(null);
          }
          return;
        }

        if (event === 'SIGNED_OUT' || !session?.user || !session.access_token) {
          clearClientAuthState();
          if (mountedRef.current) {
            setUser(null);
            setAccessToken(null);
          }
          return;
        }

        if (event === 'TOKEN_REFRESHED') {
          if (mountedRef.current) {
            setAccessToken(session.access_token);
          }
          return;
        }

        if (event === 'SIGNED_IN') {
          const authoritativeUser = await fetchAuthoritativeUser(
            session.user.id,
            session.user.email || ''
          );
          if (!authoritativeUser || !authoritativeUser.is_active) {
            return;
          }
          if (
            (authoritativeUser.role === 'admin' || authoritativeUser.role === 'teacher') &&
            !authoritativeUser.is_approved
          ) {
            return;
          }
          const hadPersistentCopy =
            typeof window !== 'undefined' && Boolean(localStorage.getItem('user'));
          syncNavigationCookie(authoritativeUser, hadPersistentCopy);
          if (mountedRef.current) {
            setUser(authoritativeUser);
            setAccessToken(session.access_token);
          }
        }
      }
    );

    return () => {
      mountedRef.current = false;
      subscription.unsubscribe();
    };
  }, [checkAuth, isPasswordRecoveryRoute]);

  // Authenticate strictly through Supabase Auth so every protected API call receives a real JWT.
  const login = useCallback(
    async (
      email: string,
      password: string,
      rememberMe: boolean = false
    ): Promise<{ success: boolean; user?: User; error?: string }> => {
      try {
        const trimmedEmail = email.trim().toLowerCase();
        const { data: authData, error: authError } =
          await supabaseBrowser.auth.signInWithPassword({
            email: trimmedEmail,
            password,
          });

        if (authError || !authData.user || !authData.session?.access_token) {
          return {
            success: false,
            error: authError?.message || 'Invalid email or password.',
          };
        }

        const authoritativeUser = await fetchAuthoritativeUser(
          authData.user.id,
          authData.user.email || trimmedEmail
        );

        if (!authoritativeUser) {
          await supabaseBrowser.auth.signOut({ scope: 'local' }).catch(() => undefined);
          clearClientAuthState();
          return {
            success: false,
            error: 'Your account profile was not found. Please contact administration.',
          };
        }

        if (!authoritativeUser.is_active) {
          await supabaseBrowser.auth.signOut({ scope: 'local' }).catch(() => undefined);
          clearClientAuthState();
          return {
            success: false,
            error: 'Your account is inactive. Please contact administration.',
          };
        }

        if (
          (authoritativeUser.role === 'admin' || authoritativeUser.role === 'teacher') &&
          !authoritativeUser.is_approved
        ) {
          await supabaseBrowser.auth.signOut({ scope: 'local' }).catch(() => undefined);
          clearClientAuthState();
          return {
            success: false,
            error:
              'Your account is pending admin approval. Please wait for approval before logging in.',
          };
        }

        syncNavigationCookie(authoritativeUser, rememberMe);

        if (mountedRef.current) {
          setUser(authoritativeUser);
          setAccessToken(authData.session.access_token);
        }

        return { success: true, user: authoritativeUser };
      } catch (err: unknown) {
        return {
          success: false,
          error: err instanceof Error ? err.message : 'An error occurred during sign in.',
        };
      }
    },
    []
  );

  const logout = useCallback(async () => {
    try {
      await supabaseBrowser.auth.signOut();
    } catch (supabaseError) {
      console.error('[AuthContext] Sign out error:', supabaseError instanceof Error ? supabaseError.message : 'Unknown error');
    }

    clearClientAuthState();
    if (mountedRef.current) {
      setUser(null);
      setAccessToken(null);
    }

    if (typeof window !== 'undefined') {
      window.location.href = '/auth/login/';
    }
  }, []);

  const hasRole = useCallback(
    (roles: string | string[]): boolean => {
      if (!user) return false;
      const roleArray = Array.isArray(roles) ? roles : [roles];
      return roleArray.includes(user.role);
    },
    [user]
  );

  const value: AuthContextType = {
    user,
    accessToken,
    isLoading,
    isAuthenticated: Boolean(user && accessToken),
    login,
    logout,
    checkAuth,
    hasRole,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

export function withAuth<P extends object>(
  WrappedComponent: React.ComponentType<P>,
  allowedRoles?: string[]
) {
  return function ProtectedComponent(props: P) {
    const { user, isLoading, isAuthenticated, hasRole } = useAuth();
    const router = useRouter();

    useEffect(() => {
      if (!isLoading) {
        if (!isAuthenticated) {
          router.push('/auth/login/');
          return;
        }

        if (allowedRoles && !hasRole(allowedRoles)) {
          if (user?.role === 'admin') {
            router.push('/dashboard/admin/');
          } else if (user?.role === 'teacher') {
            router.push('/dashboard/teacher/');
          } else {
            router.push('/dashboard/student/');
          }
        }
      }
    }, [isLoading, isAuthenticated, hasRole, router, user]);

    if (isLoading) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[var(--background)]">
          <div className="flex flex-col items-center gap-4">
            <div className="w-12 h-12 border-4 border-[var(--primary)] border-t-transparent rounded-full animate-spin" />
            <p className="text-[var(--text-muted)]">Loading...</p>
          </div>
        </div>
      );
    }

    if (!isAuthenticated || (allowedRoles && !hasRole(allowedRoles))) {
      return null;
    }

    return <WrappedComponent {...props} />;
  };
}

export function getDashboardPath(role: string): string {
  switch (role) {
    case 'admin':
      return '/dashboard/admin/';
    case 'teacher':
      return '/dashboard/teacher/';
    case 'student':
      return '/dashboard/student/';
    default:
      return '/auth/login/';
  }
}
