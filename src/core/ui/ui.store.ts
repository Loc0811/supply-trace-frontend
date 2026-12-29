import { create } from 'zustand';

export type ToastType = 'success' | 'error' | 'warning' | 'info';

export interface Toast {
  id: string;
  type: ToastType;
  title: string;
  message?: string;
  duration?: number;
}

interface UiState {
  toasts: Toast[];
  addToast: (toast: Omit<Toast, 'id'>) => void;
  removeToast: (id: string) => void;
  clearToasts: () => void;

  toastSuccess: (title: string, message?: string) => void;
  toastError: (title: string, message?: string) => void;
  toastWarning: (title: string, message?: string) => void;
  toastInfo: (title: string, message?: string) => void;
}

export const useUiStore = create<UiState>((set, get) => ({
  toasts: [],

  addToast: (toast) => {
    if (toast.type === 'error' && get().toasts.some((item) => item.type === toast.type && item.title === toast.title && item.message === toast.message)) return;
    const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const next: Toast = { id, duration: 4000, ...toast };
    set((state) => ({ toasts: [...state.toasts, next] }));
    setTimeout(() => {
      get().removeToast(id);
    }, next.duration);
  },

  removeToast: (id) =>
    set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) })),

  clearToasts: () => set({ toasts: [] }),

  toastSuccess: (title, message) => get().addToast({ type: 'success', title, message }),
  toastError: (title, message) =>
    get().addToast({ type: 'error', title, message, duration: 6000 }),
  toastWarning: (title, message) => get().addToast({ type: 'warning', title, message }),
  toastInfo: (title, message) => get().addToast({ type: 'info', title, message }),
}));
