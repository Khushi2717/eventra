import { X } from "lucide-react";
import { motion } from "framer-motion";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { Button } from "./ui";

interface DialogProps { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }

/** Accessible modal: Escape closes, focus moves in and is restored, backdrop click closes. */
export function Dialog({ open, onClose, title, children, wide }: DialogProps) {
  const titleId = useId();
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    panel.current?.querySelector<HTMLElement>("input,select,textarea,button:not([data-close])")?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("keydown", onKey); previous?.focus(); };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center overflow-y-auto bg-ink/80 p-4 backdrop-blur-sm sm:items-center" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <motion.div ref={panel} role="dialog" aria-modal="true" aria-labelledby={titleId} initial={{ opacity: 0, y: 16, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }}
        className={`w-full ${wide ? "max-w-2xl" : "max-w-md"} rounded-2xl border border-edge bg-night p-6 shadow-2xl shadow-black/50`}>
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 id={titleId} className="text-xl font-semibold">{title}</h2>
          <button data-close aria-label="Close dialog" onClick={onClose} className="rounded-lg p-1 text-mist hover:bg-edge hover:text-ivory"><X className="size-5" aria-hidden /></button>
        </div>
        {children}
      </motion.div>
    </div>
  );
}

interface ConfirmProps { open: boolean; title: string; confirmLabel: string; onConfirm: () => void; onClose: () => void; loading?: boolean; danger?: boolean; children: ReactNode; error?: string }
export function ConfirmDialog({ open, title, confirmLabel, onConfirm, onClose, loading, danger, children, error }: ConfirmProps) {
  return (
    <Dialog open={open} onClose={onClose} title={title}>
      <div className="text-mist">{children}</div>
      {error && <p role="alert" className="mt-3 rounded-lg bg-coral/15 px-3 py-2 text-sm text-coral">{error}</p>}
      <div className="mt-6 flex justify-end gap-3">
        <Button variant="ghost" onClick={onClose}>Keep it</Button>
        <Button variant={danger ? "danger" : "accent"} onClick={onConfirm} loading={loading}>{confirmLabel}</Button>
      </div>
    </Dialog>
  );
}
