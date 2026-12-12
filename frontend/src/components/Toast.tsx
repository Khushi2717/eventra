import { CheckCircle2, XCircle } from "lucide-react";
import { motion } from "framer-motion";
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";

interface ToastItem { id: number; kind: "success" | "error"; message: string }
interface ToastApi { success: (m: string) => void; error: (m: string) => void }
const ToastContext = createContext<ToastApi | null>(null);
let nextId = 1;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const push = useCallback((kind: ToastItem["kind"], message: string) => {
    const id = nextId++;
    setItems((s) => [...s, { id, kind, message }]);
    setTimeout(() => setItems((s) => s.filter((t) => t.id !== id)), 4500);
  }, []);
  const api = useMemo<ToastApi>(() => ({ success: (m) => push("success", m), error: (m) => push("error", m) }), [push]);
  return (
    <ToastContext.Provider value={api}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-4 z-[60] flex flex-col items-center gap-2 px-4">
        {items.map((t) => (
          <motion.div key={t.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} role="status"
            className="pointer-events-auto flex max-w-md items-start gap-3 rounded-xl border border-edge bg-night px-4 py-3 text-sm shadow-2xl shadow-black/40">
            {t.kind === "success" ? <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-amber" aria-hidden /> : <XCircle className="mt-0.5 size-5 shrink-0 text-coral" aria-hidden />}
            <span>{t.message}</span>
          </motion.div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside <ToastProvider>");
  return ctx;
}
