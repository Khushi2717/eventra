import { Eye, EyeOff } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { Button, Field } from "../components/ui";
import { useToast } from "../components/Toast";
import { useAuth } from "../context/AuthContext";
import { validateEmail, validateName, validatePassword } from "../lib/validation";

function PasswordField({ error, ...props }: { error?: string; label?: string; value: string; onChange: (v: string) => void; autoComplete: string; hint?: string }) {
  const [show, setShow] = useState(false);
  return (
    <Field label={props.label ?? "Password"} type={show ? "text" : "password"} value={props.value} autoComplete={props.autoComplete}
      onChange={(e) => props.onChange(e.target.value)} error={error} hint={props.hint}
      trailing={<button type="button" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"} className="rounded-lg p-2 text-mist hover:text-ivory">
        {show ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}</button>} />
  );
}

function Shell({ title, subtitle, children, footer }: { title: string; subtitle: string; children: React.ReactNode; footer: React.ReactNode }) {
  return (
    <div className="mx-auto grid max-w-5xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-[1fr_420px] md:py-24">
      <div className="hidden md:block">
        <h1 className="text-5xl font-bold leading-[1.05]">{title}</h1>
        <p className="mt-4 max-w-sm text-lg text-mist">{subtitle}</p>
        <ul className="mt-8 space-y-3 text-mist">
          <li>Live seat counts, so you only see what you can book.</li>
          <li>Instant confirmation with a booking reference.</li>
          <li>Cancel any time before the event starts and your seats go back on sale.</li>
        </ul>
      </div>
      <div className="rounded-2xl border border-edge bg-night p-6 shadow-2xl shadow-black/40 sm:p-8">
        <h2 className="mb-5 text-2xl font-semibold md:hidden">{title}</h2>
        {children}
        <p className="mt-6 text-center text-sm text-mist">{footer}</p>
      </div>
    </div>
  );
}

const safeNext = (next: string | null): string => (next && next.startsWith("/") && !next.startsWith("//") ? next : "/events");

export function LoginPage() {
  const { user, login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  if (user) return <Navigate to={safeNext(params.get("next"))} replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const next = { email: validateEmail(email), password: password ? undefined : "Enter your password." };
    setErrors(next); setFormError("");
    if (next.email || next.password) return;
    setBusy(true);
    try {
      const u = await login(email.trim(), password);
      toast.success(`Welcome back, ${u.name}.`);
      navigate(safeNext(params.get("next")), { replace: true });
    } catch (err) { setFormError((err as Error).message); } finally { setBusy(false); }
  };
  return (
    <Shell title="Welcome back" subtitle="Sign in to see what's on and manage your tickets."
      footer={<>New to Eventra? <Link to="/register" className="font-semibold text-amber hover:underline">Create an account</Link></>}>
      <form onSubmit={submit} noValidate className="space-y-4">
        {formError && <p role="alert" className="rounded-lg bg-coral/15 px-3 py-2 text-sm text-coral">{formError}</p>}
        <Field label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} error={errors.email} />
        <PasswordField value={password} onChange={setPassword} autoComplete="current-password" error={errors.password} />
        <Button type="submit" variant="accent" size="lg" className="w-full" loading={busy}>Sign in</Button>
      </form>
    </Shell>
  );
}

export function RegisterPage() {
  const { user, register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ name?: string; email?: string; password?: string }>({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  if (user) return <Navigate to={safeNext(params.get("next"))} replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const next = { name: validateName(name), email: validateEmail(email), password: validatePassword(password) };
    setErrors(next); setFormError("");
    if (next.name || next.email || next.password) return;
    setBusy(true);
    try {
      const u = await register(name.trim(), email.trim(), password);
      toast.success(`Account created. Welcome, ${u.name}.`);
      navigate(safeNext(params.get("next")), { replace: true });
    } catch (err) { setFormError((err as Error).message); } finally { setBusy(false); }
  };
  return (
    <Shell title="Create your account" subtitle="It takes under a minute. No payment details needed to sign up."
      footer={<>Already registered? <Link to="/login" className="font-semibold text-amber hover:underline">Sign in</Link></>}>
      <form onSubmit={submit} noValidate className="space-y-4">
        {formError && <p role="alert" className="rounded-lg bg-coral/15 px-3 py-2 text-sm text-coral">{formError}</p>}
        <Field label="Full name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} error={errors.name} />
        <Field label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} error={errors.email} />
        <PasswordField value={password} onChange={setPassword} autoComplete="new-password" error={errors.password} hint="At least 8 characters, with a letter and a number." />
        <Button type="submit" variant="accent" size="lg" className="w-full" loading={busy}>Create account</Button>
      </form>
    </Shell>
  );
}
