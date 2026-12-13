import { create } from 'zustand';

export type ToastType = 'success' | 'error' | 'info' | 'warning';

export interface Toast {
  id: string;
  message: string;
  type: ToastType;
  duration?: number;
}

export interface ConfirmOptions {
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  variant?: 'danger' | 'primary';
  onConfirm: () => void;
  onCancel?: () => void;
}

interface UIState {
  // Theme
  isDarkMode: boolean;
  toggleTheme: () => void;

  // Toasts
  toasts: Toast[];
  showToast: (message: string, type?: ToastType, duration?: number) => void;
  removeToast: (id: string) => void;

  // Confirm Dialog
  confirmDialog: ConfirmOptions | null;
  showConfirm: (options: ConfirmOptions) => void;
  hideConfirm: () => void;

  // Loading States
  globalLoading: boolean;
  loadingMessage: string;
  setLoading: (loading: boolean, message?: string) => void;

  // Current Session
  currentSessionClassId: number | null;
  markedStudentIds: number[];
  setSessionClass: (classId: number) => void;
  addMarkedStudent: (studentId: number) => void;
  clearSession: () => void;

  // Search
  searchQuery: string;
  setSearchQuery: (query: string) => void;
}

export const useUIStore = create<UIState>((set, get) => ({
  // Theme
  isDarkMode: true,
  toggleTheme: () => set((state) => ({ isDarkMode: !state.isDarkMode })),

  // Toasts
  toasts: [],
  showToast: (message, type = 'info', duration = 3000) => {
    const id = Date.now().toString();
    set((state) => ({
      toasts: [...state.toasts, { id, message, type, duration }],
    }));
    setTimeout(() => {
      set((state) => ({
        toasts: state.toasts.filter((t) => t.id !== id),
      }));
    }, duration);
  },
  removeToast: (id) => set((state) => ({
    toasts: state.toasts.filter((t) => t.id !== id),
  })),

  // Confirm Dialog
  confirmDialog: null,
  showConfirm: (options) => set({ confirmDialog: options }),
  hideConfirm: () => set({ confirmDialog: null }),

  // Loading States
  globalLoading: false,
  loadingMessage: '',
  setLoading: (loading, message = '') => set({ globalLoading: loading, loadingMessage: message }),

  // Current Session
  currentSessionClassId: null,
  markedStudentIds: [],
  setSessionClass: (classId) => set({ currentSessionClassId: classId, markedStudentIds: [] }),
  addMarkedStudent: (studentId) => set((state) => ({
    markedStudentIds: state.markedStudentIds.includes(studentId)
      ? state.markedStudentIds
      : [...state.markedStudentIds, studentId],
  })),
  clearSession: () => set({ currentSessionClassId: null, markedStudentIds: [] }),

  // Search
  searchQuery: '',
  setSearchQuery: (query) => set({ searchQuery: query }),
}));