import React, { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const remove = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (message, type = 'success') => {
      const id = Date.now() + Math.random();
      setToasts((prev) => [...prev, { id, message, type }]);
      setTimeout(() => remove(id), 4000);
    },
    [remove]
  );

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div className="fixed bottom-4 right-4 z-[100] flex flex-col gap-2 max-w-sm w-full pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-start gap-2.5 rounded-lg border px-4 py-3 text-sm shadow-lg bg-white ${
              t.type === 'error'
                ? 'border-rose-200 text-rose-800'
                : t.type === 'info'
                ? 'border-blue-200 text-blue-800'
                : 'border-teal-200 text-teal-800'
            }`}
          >
            {t.type === 'error' ? (
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-rose-600" />
            ) : t.type === 'info' ? (
              <Info className="w-4 h-4 mt-0.5 shrink-0 text-blue-600" />
            ) : (
              <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-teal-600" />
            )}
            <span className="flex-1 leading-snug">{t.message}</span>
            <button onClick={() => remove(t.id)} className="text-slate-400 hover:text-slate-600">
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
