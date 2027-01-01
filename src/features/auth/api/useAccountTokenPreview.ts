import { useEffect, useState } from 'react';
import { parseApiError } from '@core/api/problem';
import { useUiStore } from '@core/ui/ui.store';
import { accountTokenSchema, loginSchema } from '../auth.schema';
import { accountTokenError, accountTokensApi } from './accountTokens.api';

type Purpose = 'verification' | 'password-reset';
interface Preview {
  purpose: Purpose;
  token: string;
  status: 'loading' | 'success' | 'invalid' | 'error';
  email: string;
}

/** Public preview stays in memory; abort and discard responses for an old link. */
export function useAccountTokenPreview(purpose: Purpose, token: string) {
  const valid = accountTokenSchema.safeParse(token).success;
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<Preview>({ purpose, token, status: 'loading', email: '' });
  useEffect(() => {
    if (!valid) return;
    const controller = new AbortController(); let active = true;
    setResult({ purpose, token, status: 'loading', email: '' });
    void (async () => {
      try {
        const preview = purpose === 'verification' ? accountTokensApi.previewVerification : accountTokensApi.previewPasswordReset;
        const data = await preview(token.trim(), controller.signal);
        if (!active || controller.signal.aborted) return;
        const email = loginSchema.shape.email.safeParse(data.email);
        if (!email.success) throw new Error('Invalid email preview response.');
        setResult({ purpose, token, status: 'success', email: email.data });
      } catch (error) {
        if (!active || controller.signal.aborted) return;
        const invalid = parseApiError(error).status === 422;
        setResult({ purpose, token, status: invalid ? 'invalid' : 'error', email: '' });
        if (!invalid) useUiStore.getState().toastError(accountTokenError(error));
      }
    })();
    return () => { active = false; controller.abort(); };
  }, [purpose, token, valid, attempt]);
  const current: Preview = !valid ? { purpose, token, status: 'invalid', email: '' }
    : result.purpose === purpose && result.token === token ? result : { purpose, token, status: 'loading', email: '' };
  return {
    ...current,
    retry: () => { setResult({ purpose, token, status: 'loading', email: '' }); setAttempt((value) => value + 1); },
    invalidate: () => setResult({ purpose, token, status: 'invalid', email: '' }),
  };
}
