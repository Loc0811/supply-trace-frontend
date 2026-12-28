import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { useUiStore, type Toast } from '@core/ui/ui.store';

const STYLES: Record<Toast['type'], string> = {
  success: 'bg-emerald-50 border-emerald-500 text-emerald-900',
  error: 'bg-red-50 border-red-500 text-red-900',
  warning: 'bg-amber-50 border-amber-500 text-amber-900',
  info: 'bg-sky-50 border-sky-500 text-sky-900',
};

const ICONS: Record<Toast['type'], typeof CheckCircle2> = {
  success: CheckCircle2,
  error: XCircle,
  warning: AlertTriangle,
  info: Info,
};

function ToastItem({ toast }: { toast: Toast }) {
  const removeToast = useUiStore((s) => s.removeToast);
  const Icon = ICONS[toast.type];

  return (
    <div
      className={`flex items-start gap-3 w-80 sm:w-96 p-4 rounded-xl border-l-4 shadow-lg ${STYLES[toast.type]}`}
    >
      <Icon size={18} className="shrink-0 mt-0.5" />
      <div className="flex-1 min-w-0">
        <p className="font-semibold text-sm">{toast.title}</p>
        {toast.message && <p className="text-xs mt-0.5 opacity-85 break-words">{toast.message}</p>}
      </div>
      <button
        type="button"
        onClick={() => removeToast(toast.id)}
        className="opacity-50 hover:opacity-100 transition-opacity"
        aria-label="Đóng thông báo"
      >
        <X size={16} />
      </button>
    </div>
  );
}

export function ToastContainer() {
  const toasts = useUiStore((s) => s.toasts);
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-[1200] flex flex-col gap-2">
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} />
      ))}
    </div>
  );
}
