import { useState } from 'react';
import { parseApiError } from '@core/api/problem';
import { useUiStore } from '@core/ui/ui.store';
import { Button } from '@shared/components';
import { accountTokenError, accountTokensApi } from '../api/accountTokens.api';
import { useAccountTokenAction } from '../api/useAccountTokenAction';
import { emailCooldownKey, useEmailCooldown } from '../api/useEmailCooldown';

export function VerificationResend({ email }: { email: string }) {
  const cooldown = useEmailCooldown(emailCooldownKey('verification', email)), run = useAccountTokenAction();
  const [sending, setSending] = useState(false), [sent, setSent] = useState(false);
  return <div className="space-y-3">
    {sent && <p role="status" className="text-sm leading-6 text-on-surface-variant">Yêu cầu đã được ghi nhận. Nếu không thấy email trong Hộp thư đến, vui lòng kiểm tra thêm các thư mục khác như Thư rác (Spam) hoặc Quảng cáo.</p>}
    <Button variant="auth" disabled={!email || cooldown.remaining > 0} loading={sending} loadingText="Đang gửi yêu cầu…" onClick={async () => {
      if (cooldown.remaining > 0) return;
      setSending(true);
      try {
        if (await run((signal) => accountTokensApi.requestVerification(email, signal))) { cooldown.start(); setSent(true); }
      } catch (error) {
        const problem = parseApiError(error);
        if (problem.status === 429 && problem.retryAfterSeconds !== undefined) cooldown.start(problem.retryAfterSeconds);
        useUiStore.getState().toastError(accountTokenError(error));
      } finally { setSending(false); }
    }}>{cooldown.remaining > 0 ? `Gửi lại sau ${cooldown.label}` : 'Gửi lại email xác minh'}</Button>
  </div>;
}
