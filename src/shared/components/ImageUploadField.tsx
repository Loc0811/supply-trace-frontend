import { parseApiError } from '@core/api/problem';
import type { FileView } from '@core/api/upload';
import { ImagePlus, LoaderCircle, Trash2 } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { Button } from './Button';

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_BYTES = 5 * 1024 * 1024;

const shapeClasses = {
  circle: 'size-24 rounded-full',
  square: 'size-28 rounded-md',
  landscape: 'h-28 w-44 rounded-md',
} as const;

export interface ImageUploadFieldProps {
  label: string;
  hint?: string;
  value?: string | null;
  disabled?: boolean;
  shape?: keyof typeof shapeClasses;
  upload: (file: File) => Promise<FileView>;
  onUploaded: (file: FileView, previewUrl: string) => void;
  onRemove: () => void;
  onBusyChange?: (busy: boolean) => void;
}

export function ImageUploadField({
  label,
  hint = 'Hỗ trợ JPG, PNG, WEBP tối đa 5 MB.',
  value,
  disabled = false,
  shape = 'square',
  upload,
  onUploaded,
  onRemove,
  onBusyChange,
}: ImageUploadFieldProps) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const objectUrlRef = useRef<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  useEffect(() => {
    setFailedSrc(null);
  }, [value]);

  useEffect(() => () => {
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
  }, []);

  const setUploading = (next: boolean) => {
    setBusy(next);
    onBusyChange?.(next);
  };

  const replaceObjectUrl = (next: string | null) => {
    if (objectUrlRef.current && objectUrlRef.current !== next) {
      URL.revokeObjectURL(objectUrlRef.current);
    }
    objectUrlRef.current = next;
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    if (!ALLOWED_TYPES.has(file.type)) {
      setError('Chỉ hỗ trợ ảnh định dạng JPG, PNG hoặc WEBP.');
      return;
    }
    if (file.size === 0 || file.size > MAX_BYTES) {
      setError('Dung lượng ảnh phải lớn hơn 0 và không vượt quá 5 MB.');
      return;
    }
    setError(null);
    setUploading(true);
    try {
      const uploaded = await upload(file);
      const previewUrl = URL.createObjectURL(file);
      replaceObjectUrl(previewUrl);
      onUploaded(uploaded, previewUrl);
    } catch (err) {
      const problem = parseApiError(err);
      setError(
        problem.status === 422
          ? 'Tệp ảnh không hợp lệ hoặc vượt quá 5 MB.'
          : problem.detail || 'Tải ảnh lên thất bại. Vui lòng thử lại.',
      );
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const handleRemove = () => {
    setError(null);
    replaceObjectUrl(null);
    if (inputRef.current) inputRef.current.value = '';
    onRemove();
  };

  const showPreview = Boolean(value) && failedSrc !== value;
  const controlDisabled = disabled || busy;

  return (
    <div className="space-y-2">
      <label htmlFor={inputId} className="block text-sm font-semibold text-on-surface">
        {label}
      </label>
      <div className="flex flex-wrap items-center gap-4">
        <div
          className={[
            'relative grid shrink-0 place-items-center overflow-hidden border border-outline-variant bg-surface text-on-surface-variant',
            shapeClasses[shape],
          ].join(' ')}
        >
          {showPreview ? (
            <img
              src={value ?? ''}
              alt={label}
              onError={() => setFailedSrc(value ?? null)}
              className="size-full object-cover"
            />
          ) : (
            <ImagePlus size={24} aria-hidden="true" />
          )}
          {busy && (
            <div className="absolute inset-0 grid place-items-center bg-white/75 text-link">
              <LoaderCircle size={22} className="animate-spin" aria-label="Đang tải ảnh lên..." />
            </div>
          )}
        </div>
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={inputRef}
              id={inputId}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={controlDisabled}
              onChange={(event) => void handleFile(event.target.files?.[0])}
              className="sr-only"
            />
            <Button
              type="button"
              variant="secondary"
              disabled={controlDisabled}
              className="min-h-10! px-4! py-2! text-sm!"
              onClick={() => inputRef.current?.click()}
            >
              {busy ? 'Đang tải lên…' : value ? 'Đổi ảnh' : 'Chọn ảnh'}
            </Button>
            {value && (
              <Button
                type="button"
                variant="secondary"
                disabled={controlDisabled}
                className="min-h-10! px-3! py-2! text-sm! text-error!"
                onClick={handleRemove}
              >
                <Trash2 size={15} aria-hidden="true" />
                Xóa ảnh
              </Button>
            )}
          </div>
          {hint && <p className="text-xs text-on-surface-variant">{hint}</p>}
          {error && <p role="alert" className="text-xs font-medium text-error">{error}</p>}
        </div>
      </div>
    </div>
  );
}
