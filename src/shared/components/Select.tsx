import { useId, type ComponentPropsWithRef } from 'react';
import { ChevronDown } from 'lucide-react';
import { FormField } from './FormField';
import { controlClassName, fieldDescriptionIds } from './formStyles';

export interface SelectOption {
  value: string | number;
  label: string;
  disabled?: boolean;
}

export interface SelectProps extends Omit<ComponentPropsWithRef<'select'>, 'children'> {
  options: readonly SelectOption[];
  label?: string;
  placeholder?: string;
  hint?: string;
  error?: string;
}

export function Select({ id, label, options, placeholder = 'Chọn giá trị', hint, error, className,
  multiple, size, value, defaultValue, 'aria-describedby': describedBy, ...props }: SelectProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const listbox = multiple || (size != null && size > 1);

  return (
    <FormField id={fieldId} label={label} hint={hint} error={error} required={props.required}>
      <div className="relative">
        <select {...props} id={fieldId} multiple={multiple} size={size} value={value}
          defaultValue={defaultValue ?? (value === undefined && !multiple && placeholder ? '' : undefined)}
          aria-invalid={error ? true : props['aria-invalid']}
          aria-describedby={fieldDescriptionIds(fieldId, hint != null, Boolean(error), describedBy)}
          className={[controlClassName, 'min-h-[49px]', !listbox && 'appearance-none pe-11', className].filter(Boolean).join(' ')}>
          {!multiple && placeholder && <option value="" disabled hidden>{placeholder}</option>}
          {options.map((option) => (
            <option key={option.value} value={option.value} disabled={option.disabled}>{option.label}</option>
          ))}
        </select>
        {!listbox && <ChevronDown size={18} aria-hidden="true" className="pointer-events-none absolute end-3.5 top-4 text-on-surface-variant" />}
      </div>
    </FormField>
  );
}
