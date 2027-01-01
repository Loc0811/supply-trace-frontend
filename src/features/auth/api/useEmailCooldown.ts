import { useEffect, useReducer } from 'react';

const changed = 'supply-trace:email-cooldown';
const memory = new Map<string, number>();
export const emailCooldownKey = (purpose: 'verification' | 'password-reset', email: string) =>
  email.trim() ? `email-cooldown:${purpose}:${encodeURIComponent(email.trim().toLowerCase())}` : '';

function expiresAt(key: string) {
  if (!key) return 0;
  try {
    const value = Number(sessionStorage.getItem(key) ?? memory.get(key) ?? 0);
    return Number.isFinite(value) && value > 0 ? value : 0;
  } catch { return memory.get(key) ?? 0; }
}

export function startEmailCooldown(key: string, seconds = 300) {
  if (!key || !Number.isFinite(seconds) || seconds < 0) return;
  const deadline = Date.now() + Math.ceil(seconds) * 1000;
  if (!Number.isFinite(deadline)) return;
  try { sessionStorage.setItem(key, String(deadline)); memory.delete(key); }
  catch { memory.set(key, deadline); }
  window.dispatchEvent(new CustomEvent(changed, { detail: key }));
}

export function useEmailCooldown(key: string) {
  const [, update] = useReducer((value: number) => value + 1, 0);
  const deadline = expiresAt(key), remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
  useEffect(() => {
    const refresh = () => update();
    const onChange = (event: Event) => { if ((event as CustomEvent<string>).detail === key) refresh(); };
    const onStorage = (event: StorageEvent) => { if (event.key === key || event.key === null) refresh(); };
    const timer = deadline > Date.now() ? window.setInterval(refresh, 1000) : undefined;
    window.addEventListener(changed, onChange); window.addEventListener('storage', onStorage); document.addEventListener('visibilitychange', refresh);
    return () => { window.clearInterval(timer); window.removeEventListener(changed, onChange); window.removeEventListener('storage', onStorage); document.removeEventListener('visibilitychange', refresh); };
  }, [key, deadline, remaining > 0]);
  return {
    remaining,
    label: `${String(Math.floor(remaining / 60)).padStart(2, '0')}:${String(remaining % 60).padStart(2, '0')}`,
    start: (seconds = 300) => startEmailCooldown(key, seconds),
  };
}
