import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { getSessionVersion } from '@core/api/tokens';

/** Keep link tokens in memory and remove them from the current history entry. */
export function useAccountLinkToken() {
  const [params, setParams] = useSearchParams();
  const [token, setToken] = useState(() => params.get('token') ?? '');
  useEffect(() => {
    if (!params.has('token')) return;
    setToken(params.get('token') ?? '');
    const next = new URLSearchParams(params); next.delete('token');
    setParams(next, { replace: true });
  }, [params, setParams]);
  return token;
}

/** Single submission; ignore late responses after navigation or an account change. */
export function useAccountTokenAction() {
  const mounted = useRef(false), pending = useRef<AbortController | null>(null);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; pending.current?.abort(); };
  }, []);
  async function run(request: (signal: AbortSignal) => Promise<void>): Promise<boolean> {
    if (pending.current) return false;
    const controller = new AbortController(), session = getSessionVersion(); pending.current = controller;
    const current = () => mounted.current && !controller.signal.aborted && session === getSessionVersion();
    try { await request(controller.signal); return current(); }
    catch (error) { if (current()) throw error; return false; }
    finally { if (pending.current === controller) pending.current = null; }
  }
  return run;
}
