// Small toast system: <ToastProvider> renders the toasts, useToast() returns show(message, options).
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Check, Info, Trash2, UserPlus } from 'lucide-react';

const ToastContext = createContext(() => {});

const ICONS = { success: Check, info: Info, join: UserPlus, clear: Trash2 };
const MAX_VISIBLE = 3;
let nextId = 0;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timers = useRef(new Map());

  const dismiss = useCallback((id) => {
    setToasts((list) => list.filter((t) => t.id !== id));
    clearTimeout(timers.current.get(id));
    timers.current.delete(id);
  }, []);

  const show = useCallback(
    (message, { type = 'info', duration = 2400 } = {}) => {
      const id = ++nextId;
      setToasts((list) => [...list.slice(-(MAX_VISIBLE - 1)), { id, message, type }]);
      timers.current.set(id, setTimeout(() => dismiss(id), duration));
    },
    [dismiss],
  );

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach(clearTimeout);
  }, []);

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div className="toast-region" role="status" aria-live="polite">
        {toasts.map((toast) => {
          const Icon = ICONS[toast.type] ?? Info;
          return (
            <div key={toast.id} className={`toast toast-${toast.type}`}>
              <span className="toast-icon" aria-hidden="true">
                <Icon size={14} strokeWidth={2.5} />
              </span>
              {toast.message}
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
