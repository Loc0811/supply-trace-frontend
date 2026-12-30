import { useEffect, useId, useState } from 'react';
import { MapPin } from 'lucide-react';
import type { UseFormRegisterReturn } from 'react-hook-form';
import { Input } from '@shared/components/Input';
import { useAddressSuggestions, type AddressSuggestion } from '../api/address.api';

interface Props {
  field: UseFormRegisterReturn<'address'>;
  error?: string;
  onSelect: (item: AddressSuggestion) => void;
}

export function AddressInput({ field, error, onSelect }: Props) {
  const listId = useId();
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [active, setActive] = useState(-1);
  const open = search.length >= 3;
  const query = useAddressSuggestions(open && search === debounced ? search : '');
  const items = query.data ?? [];
  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => setDebounced(search), 450);
    return () => window.clearTimeout(timer);
  }, [search, open]);

  const close = () => { setSearch(''); setActive(-1); };
  const choose = (item: AddressSuggestion) => { close(); onSelect(item); };

  return <div className="relative min-w-0">
    <Input {...field} label="Địa chỉ" required error={error} autoComplete="off"
      placeholder="Nhập số nhà, tên đường, tỉnh thành"
      role="combobox" aria-autocomplete="list" aria-expanded={open} aria-controls={open ? listId : undefined}
      aria-activedescendant={items[active] ? `${listId}-${active}` : undefined}
      onChange={(event) => {
        void field.onChange(event);
        setSearch(event.target.value.trim());
        setActive(-1);
      }}
      onBlur={(event) => { void field.onBlur(event); close(); }}
      onKeyDown={(event) => {
        if (!open || event.nativeEvent.isComposing) return;
        if (event.key === 'Escape') {
          event.preventDefault();
          close();
        } else if (event.key === 'Enter' && items[active]) {
          event.preventDefault();
          choose(items[active]);
        } else if (items.length && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
          event.preventDefault();
          const next = event.key === 'ArrowDown' ? (active + 1) % items.length : active <= 0 ? items.length - 1 : active - 1;
          setActive(next);
          document.getElementById(`${listId}-${next}`)?.scrollIntoView({ block: 'nearest' });
        }
      }} />
    {open && <div className="absolute inset-x-0 top-full z-20 mt-1 overflow-hidden rounded-md border border-outline-variant bg-surface-container-low text-sm shadow-lg">
      <ul id={listId} role="listbox" aria-label="Gợi ý địa chỉ" className="custom-scrollbar max-h-52 overflow-y-auto">
        {items.map((item, index) => <li key={item.label} id={`${listId}-${index}`} role="option" aria-selected={active === index}
          onMouseDown={(event) => event.preventDefault()} onClick={() => choose(item)}
          className="flex min-h-11 cursor-pointer items-start gap-2 px-3 py-2.5 hover:bg-surface aria-selected:bg-primary-container">
          <MapPin size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-link" />
          <span className="wrap-anywhere">{item.label}</span>
        </li>)}
      </ul>
      {!items.length && <p role="status" className="px-3 py-2.5 text-on-surface-variant">
        {query.isPending ? 'Đang tìm địa chỉ…' : query.isError ? 'Chưa tải được gợi ý. Bạn vẫn có thể nhập địa chỉ và đặt ghim.' : 'Không tìm thấy địa chỉ. Thử thêm quận hoặc tỉnh thành.'}
      </p>}
      {!!items.length && <p className="border-t border-outline-variant px-3 py-1 text-xs text-on-surface-variant">Photon · © OpenStreetMap contributors</p>}
    </div>}
  </div>;
}
