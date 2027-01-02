import { useAnchoredPopover } from '@shared/hooks/useAnchoredPopover';
import { CalendarDays } from 'lucide-react';
import { useId, useState, type ComponentPropsWithRef } from 'react';
import { DayPicker } from 'react-day-picker';
import { Button } from './Button';
import { FormField } from './FormField';
import { controlClassName, fieldDescriptionIds } from './formStyles';

export interface DatePickerProps {
  value?: string; onChange: (value: string) => void; onBlur?: () => void; name?: string;
  label?: string; hint?: string; error?: string; required?: boolean; disabled?: boolean; readOnly?: boolean;
  min?: string; max?: string; placeholder?: string; className?: string; id?: string;
  ref?: ComponentPropsWithRef<'button'>['ref']; 'aria-label'?: string; 'aria-describedby'?: string;
}
export function parsePickerDate(value: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.slice(0, 10));
  if (!m) return undefined;
  const [, y, mo, d] = m.map(Number), date = new Date(2000, mo - 1, d, 12);
  date.setFullYear(y);
  return y > 0 && y <= 9999 && date.getFullYear() === y && date.getMonth() === mo - 1 && date.getDate() === d ? date : undefined;
}
const pad = (n: number) => String(n).padStart(2, '0');
const civilDate = (d: Date) => String(d.getFullYear()).padStart(4, '0') + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
function vietnamNow(time: boolean) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map(x => [x.type, x.value]));
  return p.year + '-' + p.month + '-' + p.day + (time ? 'T' + p.hour + ':' + p.minute : '');
}
const calendarClasses = {
  root: 'min-w-0 text-sm', months: 'relative', month: 'w-full', month_caption: 'mb-4 flex min-h-10 items-center pe-20',
  dropdowns: 'flex items-center gap-2', dropdown_root: 'relative', dropdown: 'min-h-10 rounded-md border border-outline-variant bg-surface py-1 ps-2 pe-1 text-sm font-semibold text-on-surface focus-visible:outline-link',
  caption_label: 'hidden', nav: 'absolute right-0 top-0 flex gap-1', button_previous: 'grid size-9 place-items-center rounded-md text-link hover:bg-primary-container disabled:opacity-30',
  button_next: 'grid size-9 place-items-center rounded-md text-link hover:bg-primary-container disabled:opacity-30', chevron: 'size-4 fill-current',
  month_grid: 'w-full border-collapse', weekdays: '', weekday: 'h-8 text-center text-xs font-semibold text-on-surface-variant',
  week: '', day: 'p-0 text-center', day_button: 'mx-auto grid size-9 place-items-center rounded-md hover:bg-primary-container focus-visible:outline-2 focus-visible:outline-link disabled:cursor-not-allowed',
  selected: '[&_button]:bg-primary [&_button]:text-on-primary [&_button]:font-bold', today: '[&_button]:ring-1 [&_button]:ring-primary',
  disabled: 'opacity-30', outside: 'text-on-surface-variant opacity-50', hidden: 'invisible',
};
export function DateInputPicker({ value = '', onChange, onBlur, name, label, hint, error, required, disabled, readOnly,
  min, max, placeholder, className, id, ref, withTime = false, 'aria-label': ariaLabel, 'aria-describedby': describedBy }: DatePickerProps & { withTime?: boolean }) {
  const uid = useId(), fieldId = id ?? uid, popover = useAnchoredPopover();
  const [draft, setDraft] = useState(value), [month, setMonth] = useState<Date | undefined>();
  const current = withTime ? draft : value, selected = parsePickerDate(current), minDate = min ? parsePickerDate(min) : undefined, maxDate = max ? parsePickerDate(max) : undefined;
  const canUse = (next: string) => Boolean(parsePickerDate(next)) && (!withTime || /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/.test(next)) && (!min || next >= min) && (!max || next <= max);
  const apply = (next: string) => { onChange(next); popover.hide(true); };
  const open = () => { if (disabled || readOnly) return; setDraft(value); setMonth(parsePickerDate(value) ?? parsePickerDate(vietnamNow(false))); popover.toggle(); };
  const showValue = parsePickerDate(value) ? value.slice(0, 10).split('-').reverse().join('/') + (withTime ? ' • ' + value.slice(11, 16) : '') : '';
  const parts = (draft.slice(11, 16) || vietnamNow(true).slice(11, 16)).split(':');
  const setTime = (part: 0 | 1, next: string) => { const time = [...parts]; time[part] = next; setDraft((parsePickerDate(draft) ? draft.slice(0, 10) : vietnamNow(false)) + 'T' + time.join(':')); };
  return <FormField id={fieldId} label={label} hint={hint} error={error} required={required}>
    <input type="hidden" name={name} value={value} disabled={disabled} />
    <button id={fieldId} type="button" ref={(node) => { popover.anchorRef.current = node; if (typeof ref === 'function') ref(node); else if (ref) ref.current = node; }}
      onClick={open} disabled={disabled} aria-readonly={readOnly || undefined} aria-invalid={error ? true : undefined}
      aria-label={ariaLabel} aria-haspopup="dialog" aria-expanded={popover.open} aria-controls={uid + '-calendar'} aria-describedby={fieldDescriptionIds(fieldId, hint != null, Boolean(error), describedBy)}
      className={[controlClassName, 'flex min-h-[49px] items-center justify-between gap-3 text-left', !showValue && 'text-on-surface-variant', readOnly && 'cursor-default bg-surface', className].filter(Boolean).join(' ')}>
      <span className="min-w-0 truncate">{showValue || placeholder || (withTime ? 'Chọn ngày và giờ' : 'Chọn ngày (dd/mm/yyyy)')}</span><CalendarDays size={18} className="shrink-0 text-link" aria-hidden="true" />
    </button>
    <div ref={popover.panelRef} id={uid + '-calendar'} popover="auto" role="dialog" aria-label={(withTime ? 'Chọn ngày và giờ: ' : 'Chọn ngày: ') + (label ?? ariaLabel ?? name ?? '')}
      onToggle={(event) => { popover.onToggle(event); if (event.newState === 'closed') onBlur?.(); }} style={popover.position}
      className={'fixed m-0 max-h-[calc(100dvh-16px)] max-w-[calc(100vw-16px)] overflow-auto rounded-xl border border-outline-strong bg-white p-4 text-on-surface shadow-xl ' + (withTime ? 'w-[520px]' : 'w-[320px]')}>
      {popover.open && <>
        <div className={withTime ? 'grid gap-4 sm:grid-cols-[minmax(0,1fr)_120px]' : ''}>
          <DayPicker mode="single" selected={selected} onSelect={(day) => {
            if (!day) return;
            if (withTime) setDraft(civilDate(day) + 'T' + parts.join(':')); else apply(civilDate(day));
          }} month={month} onMonthChange={setMonth} today={parsePickerDate(vietnamNow(false))} autoFocus weekStartsOn={1} showOutsideDays
            captionLayout="dropdown" navLayout="after" startMonth={minDate ?? new Date(Math.min(1900, selected?.getFullYear() ?? 1900), 0)} endMonth={maxDate ?? new Date(Math.max(2100, selected?.getFullYear() ?? 2100), 11)}
            disabled={[...(minDate ? [{ before: minDate }] : []), ...(maxDate ? [{ after: maxDate }] : [])]}
            classNames={calendarClasses} formatters={{
              formatMonthDropdown: date => 'Tháng ' + (date.getMonth() + 1),
              formatWeekdayName: date => ['CN','T2','T3','T4','T5','T6','T7'][date.getDay()],
              formatCaption: date => new Intl.DateTimeFormat('vi-VN', { month: 'long', year: 'numeric' }).format(date),
            }} labels={{
              labelNext: () => 'Tháng sau', labelPrevious: () => 'Tháng trước', labelMonthDropdown: () => 'Chọn tháng', labelYearDropdown: () => 'Chọn năm',
              labelDayButton: date => new Intl.DateTimeFormat('vi-VN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(date),
            }} />
          {withTime && <div className="grid grid-cols-2 content-start gap-3 border-t border-outline-variant pt-4 sm:grid-cols-1 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-4">
            {(['Giờ', 'Phút'] as const).map((text, index) => <label key={text} className="grid gap-2 text-sm font-semibold">{text}
              <select aria-label={text} value={parts[index]} onChange={event => setTime(index as 0 | 1, event.target.value)} className="min-h-10 rounded-md border border-outline-variant bg-surface px-3 text-base">
                {Array.from({ length: index === 0 ? 24 : 60 }, (_, n) => <option key={n} value={pad(n)}>{pad(n)}</option>)}
              </select>
            </label>)}
            <span className="col-span-2 text-xs font-normal text-on-surface-variant sm:col-span-1">Giờ Việt Nam (GMT+7)</span>
          </div>}
        </div>
        {withTime && draft && !canUse(draft) && <p role="status" className="mt-3 text-xs text-error">Chọn ngày giờ hợp lệ trong giới hạn cho phép.</p>}
        <footer className="mt-4 flex flex-wrap items-center gap-2 border-t border-outline-variant pt-3">
          <Button variant="secondary" className="min-h-9! px-3! py-1.5!" disabled={!canUse(vietnamNow(withTime))} onClick={() => withTime ? setDraft(vietnamNow(true)) : apply(vietnamNow(false))}>{withTime ? 'Hiện tại' : 'Hôm nay'}</Button>
          <Button variant="secondary" className="min-h-9! px-3! py-1.5!" onClick={() => apply('')}>Xóa</Button>
          {withTime && <Button className="ml-auto min-h-9! px-3! py-1.5!" disabled={!canUse(draft)} onClick={() => apply(draft)}>Xong</Button>}
        </footer>
      </>}
    </div>
  </FormField>;
}
export function DatePicker(props: DatePickerProps) { return <DateInputPicker {...props} />; }
