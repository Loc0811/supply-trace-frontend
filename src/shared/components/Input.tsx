import { useId, useState, type ComponentPropsWithRef } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { FormField } from './FormField';
import { controlClassName, fieldDescriptionIds } from './formStyles';

export interface InputProps extends ComponentPropsWithRef<'input'> {
  label?: string;
  hint?: string;
  error?: string;
}

export function Input({ id, label, hint, error, type = 'text', className,
  'aria-describedby': describedBy, ...props }: InputProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const [visible, setVisible] = useState(false);
  const isPassword = type === 'password';

  return (
    <FormField id={fieldId} label={label} hint={hint} error={error} required={props.required}>
      <div className="relative">
        <input {...props} id={fieldId} type={isPassword && visible ? 'text' : type}
          className={[controlClassName, 'min-h-[49px]', isPassword && 'pe-12', className].filter(Boolean).join(' ')}
          aria-invalid={error ? true : props['aria-invalid']}
          aria-describedby={fieldDescriptionIds(fieldId, hint != null, Boolean(error), describedBy)} />
        {isPassword && (
          <button type="button" disabled={props.disabled}
            className="absolute end-[3px] top-[3px] grid size-[43px] cursor-pointer place-items-center rounded-sm text-on-surface-variant hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-link disabled:cursor-default"
            onClick={() => setVisible((current) => !current)}
            aria-label={visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'} aria-pressed={visible} aria-controls={fieldId}>
            {visible ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
          </button>
        )}
      </div>
    </FormField>
  );
}
