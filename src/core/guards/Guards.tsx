import React, { useEffect, useRef } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuthStore } from '@core/auth/auth.store';
import { LoadingSpinner } from '@shared/components/LoadingSpinner';
import type { BundleCode } from '@shared/types/common';
import { authDestination } from '@core/auth/auth.navigation';

export function GuestGuard() {
  const { isAuthenticated, actor } = useAuthStore();
  const location = useLocation();
  if (isAuthenticated && actor) return <Navigate to={authDestination(actor, location.state?.from)} replace />;
  return <Outlet />;
}

export function OnboardingGuard() {
  const actor = useAuthStore((state) => state.actor);
  if (!actor) return <LoadingSpinner fullScreen label="Đang tải thông tin tài khoản..." />;
  return actor?.company ? <Navigate to="/home/dashboard" replace /> : <Outlet />;
}

interface AuthGuardProps {
  isLoading?: boolean;
  redirectTo?: string;
}

export function AuthGuard({ isLoading = false, redirectTo = '/login' }: AuthGuardProps) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const loginNotice = useAuthStore((s) => s.loginNotice);
  const userId = useAuthStore((s) => s.actor?.user.id);
  // Keep the return path scoped to the account that was viewing this route.
  const previousUserId = useRef(userId);
  const location = useLocation();
  useEffect(() => {
    if (userId) previousUserId.current = userId;
  }, [userId]);

  if (isLoading) return <LoadingSpinner fullScreen label="Đang tải phiên làm việc..." />;
  if (!isAuthenticated) {
    return <Navigate to={redirectTo} state={loginNotice ? { notice: loginNotice } : { from: { ...location, userId: previousUserId.current } }} replace />;
  }

  return <Outlet />;
}

/**
 * Blocks access to company-scoped routes until the user creates or joins an ACTIVE company.
 */
export function CompanyGuard({ redirectTo = '/onboarding/company' }: { redirectTo?: string }) {
  const actor = useAuthStore((s) => s.actor);

  if (!actor) return <LoadingSpinner fullScreen label="Đang tải thông tin công ty..." />;
  if (!actor.company) return <Navigate to={redirectTo} replace />;

  return <Outlet />;
}

interface BundleGuardProps {
  requiredBundles: BundleCode[];
  redirectTo?: string;
}

export function BundleGuard({
  requiredBundles,
  redirectTo = '/home/dashboard',
}: BundleGuardProps) {
  const actor = useAuthStore((s) => s.actor);

  if (!actor) return <LoadingSpinner fullScreen />;
  const allowed = requiredBundles.some((b) => actor.bundles.includes(b));
  if (!allowed) return <Navigate to={redirectTo} replace />;

  return <Outlet />;
}

export function SystemAdminGuard({ redirectTo = '/home/dashboard' }: { redirectTo?: string }) {
  const actor = useAuthStore((s) => s.actor);

  if (!actor) return <LoadingSpinner fullScreen />;
  if (!actor.systemRoles.includes('SYSTEM_ADMIN')) {
    return <Navigate to={redirectTo} replace />;
  }

  return <Outlet />;
}

export function ShowForBundle({
  bundles,
  children,
  fallback = null,
}: {
  bundles: BundleCode[];
  children: React.ReactNode;
  fallback?: React.ReactNode;
}) {
  const hasAny = useAuthStore((s) => s.hasAnyBundle(bundles));
  return hasAny ? <>{children}</> : <>{fallback}</>;
}

export function ShowForSystemAdmin({
  children,
  fallback = null,
}: {
  children: React.ReactNode;
  fallback?: React.ReactNode;
}) {
  const isAdmin = useAuthStore((s) => s.hasSystemRole('SYSTEM_ADMIN'));
  return isAdmin ? <>{children}</> : <>{fallback}</>;
}

export function ShowForCompanyOwner({
  children,
  fallback = null,
}: {
  children: React.ReactNode;
  fallback?: React.ReactNode;
}) {
  const isOwner = useAuthStore((s) => s.actor?.company?.owner ?? false);
  return isOwner ? <>{children}</> : <>{fallback}</>;
}
