import type { ActorContext } from './auth.types';

export function authDestination(actor: ActorContext, from?: unknown): string {
  const admin = actor.systemRoles.includes('SYSTEM_ADMIN');
  const fallback = actor.company ? '/home/dashboard' : admin ? '/admin/companies' : '/onboarding/company';
  if (from && typeof from === 'object' && 'pathname' in from && typeof from.pathname === 'string') {
    if (!('userId' in from) || from.userId !== actor.user.id) return fallback;
    const path = from.pathname;
    if ((Boolean(actor.company) && /^\/(home|workspaces)(\/|$)/.test(path)) || (admin && /^\/admin(\/|$)/.test(path))) {
      const location = from as { pathname: string; search?: string; hash?: string };
      return path + (typeof location.search === 'string' ? location.search : '') + (typeof location.hash === 'string' ? location.hash : '');
    }
  }
  return fallback;
}
