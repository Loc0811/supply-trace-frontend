import type { ReactNode } from 'react';

export interface FormFieldProps {
  id: string;
  label?: ReactNode;
  hint?: ReactNode;
  error?: string;
  required?: boolean;
  children: ReactNode;
  className?: string;
}

export function FormField({ id, label, hint, error, required, children, className }: FormFieldProps) {
  return (
    <div className={['flex min-w-0 flex-col gap-3', className].filter(Boolean).join(' ')}>
      {label != null && (
        <label htmlFor={id} className="text-sm leading-[17px] font-medium text-[#685f54]">
          {label}{required && <span className="ms-1 text-[#b42318]" aria-hidden="true">*</span>}
        </label>
      )}
      {children}
      {hint != null && <p className="text-sm leading-5 text-[#685f54]" id={`${id}-hint`}>{hint}</p>}
      {error && <p className="text-[13px] leading-5 wrap-anywhere text-[#b42318]" id={`${id}-error`} role="alert">{error}</p>}
    </div>
  );
}
