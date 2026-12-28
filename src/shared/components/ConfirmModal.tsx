import { AlertTriangle } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';

interface ConfirmModalProps {
  isOpen: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'primary';
  isPending?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

export function ConfirmModal({
  isOpen,
  title,
  description,
  confirmLabel = 'Xác nhận',
  cancelLabel = 'Hủy',
  variant = 'danger',
  isPending = false,
  onConfirm,
  onClose,
}: ConfirmModalProps) {
  const confirmBtnStyle =
    variant === 'danger'
      ? 'bg-red-500 hover:bg-red-600 shadow-red-500/20'
      : 'bg-primary hover:bg-primary-dark shadow-primary/20';

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-inverse-surface/60 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            className="relative bg-surface-container-low rounded-2xl shadow-2xl w-full max-w-md border border-outline-variant/40 p-6 space-y-5"
          >
            <div className="flex items-start gap-3">
              <div
                className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                  variant === 'danger'
                    ? 'bg-red-500/10 text-red-500'
                    : 'bg-primary/10 text-primary'
                }`}
              >
                <AlertTriangle size={20} />
              </div>
              <div>
                <h2 className="text-lg font-extrabold font-manrope text-on-surface">{title}</h2>
                <p className="text-sm text-on-surface-variant mt-1">{description}</p>
              </div>
            </div>

            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={onClose}
                disabled={isPending}
                className="flex-1 py-2.5 bg-surface-container-high text-on-surface font-semibold rounded-xl hover:bg-surface-container-highest transition-colors text-sm"
              >
                {cancelLabel}
              </button>
              <button
                type="button"
                onClick={onConfirm}
                disabled={isPending}
                className={`flex-1 py-2.5 text-white font-semibold rounded-xl shadow-lg transition-all text-sm disabled:opacity-60 ${confirmBtnStyle}`}
              >
                {isPending ? 'Đang xử lý...' : confirmLabel}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
