import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';

type Show = (text: string, undo?: () => void) => void;
const Ctx = createContext<Show>(() => {});
export const useToast = () => useContext(Ctx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [t, setT] = useState<{ text: string; undo?: () => void } | null>(null);
  const timer = useRef<number>();
  const show = useCallback<Show>((text, undo) => {
    setT({ text, undo });
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setT(null), 5000);
  }, []);
  return (
    <Ctx.Provider value={show}>
      {children}
      {t && (
        <div className="toast" style={{ display: 'flex' }} role="status">
          <span>{t.text}</span>
          {t.undo && <button onClick={() => { t.undo!(); setT(null); }}>Annuler</button>}
        </div>
      )}
    </Ctx.Provider>
  );
}
