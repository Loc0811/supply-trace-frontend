import type { ComponentPropsWithRef } from 'react';
import { Loader2 } from 'lucide-react';

export interface ButtonProps extends ComponentPropsWithRef<'button'> {
  variant?: 'primary' | 'secondary' | 'danger' | 'auth';
  loading?: boolean;
  loadingText?: string;
}

const styles = {
  primary: 'rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-on-primary enabled:hover:bg-primary-dark enabled:active:bg-primary-active',
  secondary: 'rounded-xl bg-surface-container-high px-4 py-2.5 text-sm font-semibold text-on-surface enabled:hover:bg-surface-container-highest',
  danger: 'rounded-xl bg-red-500 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-red-500/20 enabled:hover:bg-red-600',
  auth: 'w-full min-h-[46px] rounded-md border border-outline-variant bg-primary px-4 py-3 font-inter text-[15px] leading-5 font-semibold text-on-surface enabled:cursor-pointer enabled:hover:bg-primary-dark enabled:active:bg-primary-active',
};

export function Button({
  variant = 'primary',
  loading = false,
  loadingText = 'Đang xử lý...',
  disabled,
  type = 'button',
  className,
  children,
  ...props
}: ButtonProps) {
  return (
    <button {...props} type={type} disabled={disabled || loading}
      aria-busy={loading || props['aria-busy']}
      className={['inline-flex items-center justify-center gap-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-60',
        styles[variant], className].filter(Boolean).join(' ')}>
      {loading && <Loader2 size={16} aria-hidden="true" className="shrink-0 animate-spin motion-reduce:animate-none" />}
      {loading ? loadingText : children}
    </button>
  );
}
