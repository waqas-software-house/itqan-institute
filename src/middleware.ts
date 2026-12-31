import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

// Public paths that don't require authentication
const publicPaths = [
  '/',
  '/auth/login',
  '/auth/register',
  '/auth/forgot-password',
  '/auth/reset-password',
  '/auth/callback',
  '/admission',
  '/about',
  '/contact',
  '/courses',
  '/admin-login',
];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  
  // Allow public paths
  if (publicPaths.some(path => pathname === path || pathname.startsWith(path + '/'))) {
    return NextResponse.next();
  }

  // Check if accessing dashboard
  if (pathname.startsWith('/dashboard')) {
    // Get non-authoritative navigation cookie (real auth is verified by AuthContext & API JWT checks)
    const userCookie = request.cookies.get('user')?.value;
    let user: { role?: string } | null = null;
    
    if (userCookie) {
      try {
        user = JSON.parse(decodeURIComponent(userCookie));
      } catch {
        // Invalid cookie — treat as unauthenticated
      }
    }

    // No user found - redirect to login without error param
    if (!user) {
      const loginUrl = new URL('/auth/login', request.url);
      loginUrl.searchParams.set('redirect', pathname);
      return NextResponse.redirect(loginUrl);
    }

    return NextResponse.next();
  }

  // For API routes, check authentication
  if (pathname.startsWith('/api/')) {
    // Allow public API routes
    const publicApiRoutes = [
      '/api/auth/login',
      '/api/auth/register',
      '/api/auth/forgot-password',
      '/api/auth/reset-password',
      '/api/admissions',
      '/api/courses',
      '/api/register',
    ];
    if (publicApiRoutes.some(route => pathname === route || pathname.startsWith(route))) {
      return NextResponse.next();
    }

    // Require a Bearer token header on role-protected API routes; each route handler
    // independently verifies the Supabase Auth JWT and database role/approval status.
    const isRoleProtected =
      pathname.startsWith('/api/admin') ||
      pathname.startsWith('/api/teacher') ||
      pathname.startsWith('/api/student');
    const authHeader = request.headers.get('authorization');
    const hasBearerToken = Boolean(authHeader && authHeader.startsWith('Bearer '));

    if (isRoleProtected && !hasBearerToken) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    return NextResponse.next();
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|public/).*)',
  ],
};
