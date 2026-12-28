import type { ActorContext } from './auth.types';

export function authDestination(actor: ActorContext, from?: unknown): string {
  if (!actor.company) return '/onboarding/company';
  if (from && typeof from === 'object' && 'pathname' in from && typeof from.pathname === 'string') {
    const path = from.pathname;
    if (/^\/(home|workspaces)(\/|$)/.test(path) || (path.startsWith('/admin/') && actor.systemRoles.includes('SYSTEM_ADMIN'))) {
      const location = from as { pathname: string; search?: string; hash?: string };
      return path + (location.search ?? '') + (location.hash ?? '');
    }
  }
  return '/home/dashboard';
}
