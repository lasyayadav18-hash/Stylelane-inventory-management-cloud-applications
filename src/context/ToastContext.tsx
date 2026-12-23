import React, { createContext, useContext, useState, useCallback } from 'react';
import { CheckCircle2, AlertCircle, Info, AlertTriangle, X } from 'lucide-react';

type ToastType = 'success' | 'error' | 'info' | 'warning';

interface ToastItem {
  id: number;
  type: ToastType;
  message: string;
}

interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
}

interface ToastContextValue {
  showToast: (message: string, type?: ToastType) => void;
  success: (message: string) => void;
  error: (message: string) => void;
  info: (message: string) => void;
  confirm: (opts: ConfirmOptions) => Promise<boolean>;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [confirmState, setConfirmState] = useState<(ConfirmOptions & { resolve: (val: boolean) => void }) | null>(null);

  const remove = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback((message: string, type: ToastType = 'info') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => remove(id), 3800);
  }, [remove]);

  const confirm = useCallback((opts: ConfirmOptions) => {
    return new Promise<boolean>((resolve) => {
      setConfirmState({ ...opts, resolve });
    });
  }, []);

  const handleConfirmClose = (result: boolean) => {
    if (confirmState) {
      confirmState.resolve(result);
      setConfirmState(null);
    }
  };

  return (
    <ToastContext.Provider
      value={{
        showToast,
        success: (m) => showToast(m, 'success'),
        error: (m) => showToast(m, 'error'),
        info: (m) => showToast(m, 'info'),
        confirm,
      }}
    >
      {children}

      {/* Toast stack */}
      <div className="fixed bottom-5 right-5 z-[100] flex max-w-sm flex-col gap-2.5 pointer-events-none">
        {toasts.map((t) => {
          const styles: Record<ToastType, string> = {
            success: 'border-emerald-500/40 bg-obsidian text-ivory',
            error: 'border-red-500/50 bg-red-950 text-white',
            warning: 'border-gold bg-obsidian text-ivory',
            info: 'border-sand-deep bg-white text-obsidian',
          };
          const Icon =
            t.type === 'success' ? CheckCircle2 :
            t.type === 'error' ? AlertCircle :
            t.type === 'warning' ? AlertTriangle : Info;
          const iconColor =
            t.type === 'success' ? 'text-emerald-400' :
            t.type === 'error' ? 'text-red-300' :
            t.type === 'warning' ? 'text-gold' : 'text-gold-dark';

          return (
            <div
              key={t.id}
              className={`pointer-events-auto flex items-start gap-3 rounded-sm border px-4 py-3 text-sm shadow-luxury ${styles[t.type]}`}
            >
              <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${iconColor}`} />
              <p className="flex-1 leading-snug">{t.message}</p>
              <button onClick={() => remove(t.id)} className="opacity-60 hover:opacity-100">
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>

      {/* Confirmation Dialog */}
      {confirmState && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-obsidian/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-md border border-sand bg-white p-6 shadow-luxury">
            <h3 className="font-serif text-xl font-semibold text-obsidian">{confirmState.title}</h3>
            <p className="mt-2 text-sm text-obsidian/70">{confirmState.message}</p>
            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                onClick={() => handleConfirmClose(false)}
                className="btn-outline px-4 py-2"
              >
                {confirmState.cancelLabel || 'Cancel'}
              </button>
              <button
                onClick={() => handleConfirmClose(true)}
                className={confirmState.danger ? 'btn-danger' : 'btn-primary'}
              >
                {confirmState.confirmLabel || 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}
    </ToastContext.Provider>
  );
};

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}
