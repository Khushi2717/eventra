import { Loader2 } from "lucide-react";
import { forwardRef, useId, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from "react";

const VARIANTS = {
  primary: "bg-violet text-white hover:bg-[#5a3ce6] disabled:bg-edge disabled:text-mist",
  accent: "bg-amber text-ink hover:bg-[#ffc95c] disabled:bg-edge disabled:text-mist",
  ghost: "border border-edge text-ivory hover:bg-night disabled:text-mist",
  light: "bg-ink text-ivory hover:bg-night disabled:bg-graphite/30 disabled:text-graphite",
  outline: "border border-ink/25 text-ink hover:bg-ink/5 disabled:text-graphite/60",
  danger: "bg-coral text-ink hover:bg-[#ff8176] disabled:bg-edge disabled:text-mist",
} as const;

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: keyof typeof VARIANTS; loading?: boolean; size?: "sm" | "md" | "lg";
}
export function Button({ variant = "primary", loading, size = "md", className = "", children, disabled, ...rest }: ButtonProps) {
  const sizes = { sm: "px-3 py-1.5 text-sm", md: "px-4 py-2.5 text-sm", lg: "px-6 py-3.5 text-base" }[size];
  return (
    <button {...rest} disabled={disabled || loading} aria-busy={loading || undefined}
      className={`inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-colors disabled:cursor-not-allowed ${sizes} ${VARIANTS[variant]} ${className}`}>
      {loading && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

interface FieldProps extends InputHTMLAttributes<HTMLInputElement> { label: string; error?: string; hint?: string; tone?: "dark" | "light"; trailing?: ReactNode }
export const Field = forwardRef<HTMLInputElement, FieldProps>(function Field({ label, error, hint, tone = "dark", trailing, className = "", ...rest }, ref) {
  const id = useId();
  const dark = tone === "dark";
  return (
    <div className={className}>
      <label htmlFor={id} className={`mb-1.5 block text-sm font-medium ${dark ? "text-ivory" : "text-ink"}`}>{label}</label>
      <div className="relative">
        <input ref={ref} id={id} aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-err` : hint ? `${id}-hint` : undefined}
          className={`w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none transition-colors placeholder:text-mist/70 focus-visible:ring-2 focus-visible:ring-amber ${trailing ? "pr-11" : ""} ${
            dark ? "border-edge bg-night text-ivory" : "border-ink/20 bg-paper text-ink placeholder:text-graphite/60"} ${error ? "border-coral" : ""}`}
          {...rest} />
        {trailing && <div className="absolute inset-y-0 right-1 flex items-center">{trailing}</div>}
      </div>
      {error ? <p id={`${id}-err`} role="alert" className="mt-1.5 text-sm text-coral">{error}</p>
        : hint ? <p id={`${id}-hint`} className={`mt-1.5 text-xs ${dark ? "text-mist" : "text-graphite"}`}>{hint}</p> : null}
    </div>
  );
});

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> { label: string; tone?: "dark" | "light" }
export function Select({ label, tone = "dark", className = "", children, ...rest }: SelectProps) {
  const id = useId();
  const dark = tone === "dark";
  return (
    <div className={className}>
      <label htmlFor={id} className={`mb-1.5 block text-sm font-medium ${dark ? "text-ivory" : "text-ink"}`}>{label}</label>
      <select id={id} {...rest} className={`w-full rounded-xl border px-3 py-2.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-amber ${dark ? "border-edge bg-night text-ivory" : "border-ink/20 bg-paper text-ink"}`}>
        {children}
      </select>
    </div>
  );
}

export const Skeleton = ({ className = "" }: { className?: string }) => (
  <div aria-hidden className={`animate-pulse rounded-xl bg-edge/60 ${className}`} />
);

export function EmptyState({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mx-auto max-w-md rounded-2xl border border-dashed border-edge px-6 py-12 text-center">
      <h3 className="text-xl font-semibold">{title}</h3>
      <p className="mt-2 text-mist">{children}</p>
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="mx-auto max-w-md rounded-2xl border border-coral/50 bg-coral/10 px-6 py-8 text-center">
      <h3 className="text-lg font-semibold">We couldn't load this</h3>
      <p className="mt-1 text-mist">{message}</p>
      {onRetry && <Button variant="ghost" className="mt-4" onClick={onRetry}>Try again</Button>}
    </div>
  );
}
