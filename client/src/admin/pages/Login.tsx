import { FormEvent, ReactNode, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ApiError, post } from '../../lib/api';
import { useAuth } from '../auth';
import { usePageTitle } from '../../lib/hooks';

export function PasswordInput({ value, onChange, id, required, autoComplete = 'current-password', placeholder }: { value: string; onChange: (v: string) => void; id?: string; required?: boolean; autoComplete?: string; placeholder?: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input id={id} className="a-input pr-16" type={show ? 'text' : 'password'} value={value} onChange={(e) => onChange(e.target.value)} required={required} autoComplete={autoComplete} placeholder={placeholder} />
      <button type="button" onClick={() => setShow(!show)} aria-pressed={show} aria-label={show ? 'Hide password' : 'Show password'} className="absolute inset-y-0 right-0 px-3 text-xs font-semibold text-himalaya hover:text-midnight">{show ? 'Hide' : 'Show'}</button>
    </div>
  );
}

function Shell({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <main className="relative grid min-h-screen place-items-center bg-midnight px-4 py-10">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(49,91,118,0.55),transparent_60%)]" aria-hidden />
      <div className="relative w-full max-w-md">
        <Link to="/" className="mb-8 block text-center font-serif text-3xl tracking-wide text-white">North Star <span className="text-gold">Travel</span></Link>
        <div className="rounded-2xl bg-white p-7 shadow-2xl sm:p-9">
          <h1 className="font-serif text-3xl text-midnight">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
          <div className="mt-6">{children}</div>
        </div>
        <p className="mt-6 text-center text-xs text-white/50">Administration area · authorised users only</p>
      </div>
    </main>
  );
}

export function Login() {
  usePageTitle('Admin sign in');
  const { user, login } = useAuth();
  const nav = useNavigate();
  const loc = useLocation() as any;
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  if (user) return <Navigate to={loc.state?.from ?? '/admin'} replace />;
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setError('');
    try { await login(email, password); nav(loc.state?.from ?? '/admin', { replace: true }); }
    catch (err) { setError(err instanceof ApiError ? err.message : 'Could not sign in. Please try again.'); setPassword(''); } finally { setBusy(false); }
  };
  return (
    <Shell title="Sign in" subtitle="Manage your website content, offers and enquiries.">
      <form onSubmit={submit} className="space-y-4">
        {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2.5 text-sm text-red-800">{error}</p>}
        <div><label className="a-label" htmlFor="email">Email</label><input id="email" type="email" className="a-input" autoComplete="username" required autoFocus value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        <div><label className="a-label" htmlFor="password">Password</label><PasswordInput id="password" value={password} onChange={setPassword} required /></div>
        <button className="a-btn-primary w-full py-2.5" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        <p className="text-center text-sm"><Link to="/admin/forgot-password" className="text-himalaya underline">Forgot your password?</Link></p>
      </form>
    </Shell>
  );
}

export function ForgotPassword() {
  usePageTitle('Reset password');
  const [email, setEmail] = useState('');
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setError('');
    try { await post('/api/auth/forgot', { email }); setDone(true); } catch (err) { setError(err instanceof ApiError ? err.message : 'Please try again.'); } finally { setBusy(false); }
  };
  return (
    <Shell title="Forgot password" subtitle="Enter your email and we’ll send you a link to choose a new password.">
      {done ? (
        <div role="status" className="space-y-4 text-sm text-slate-700"><p className="rounded-lg bg-emerald-50 p-3 text-emerald-900">If that email belongs to an admin account, a reset link has been sent. It is valid for one hour.</p><Link to="/admin/login" className="a-btn-light w-full">Back to sign in</Link></div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2.5 text-sm text-red-800">{error}</p>}
          <div><label className="a-label" htmlFor="fe">Email</label><input id="fe" type="email" className="a-input" required autoFocus value={email} onChange={(e) => setEmail(e.target.value)} /></div>
          <button className="a-btn-primary w-full py-2.5" disabled={busy}>{busy ? 'Sending…' : 'Send reset link'}</button>
          <p className="text-center text-sm"><Link to="/admin/login" className="text-himalaya underline">Back to sign in</Link></p>
        </form>
      )}
    </Shell>
  );
}

export function ResetPassword() {
  usePageTitle('Choose a new password');
  const [sp] = useSearchParams();
  const token = sp.get('token') ?? '';
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setError('');
    if (pw !== pw2) return setError('The two passwords do not match.');
    setBusy(true);
    try { await post('/api/auth/reset', { token, password: pw }); setDone(true); } catch (err) { setError(err instanceof ApiError ? err.message : 'Please try again.'); } finally { setBusy(false); }
  };
  return (
    <Shell title="Choose a new password">
      {done ? (
        <div role="status" className="space-y-4"><p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900">Your password has been changed. Please sign in with the new password.</p><Link to="/admin/login" className="a-btn-primary w-full">Sign in</Link></div>
      ) : !token ? (
        <p role="alert" className="text-sm text-red-700">This reset link is incomplete. Please request a new one from the <Link className="underline" to="/admin/forgot-password">forgot password</Link> page.</p>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2.5 text-sm text-red-800">{error}</p>}
          <div><label className="a-label" htmlFor="np">New password</label><PasswordInput id="np" value={pw} onChange={setPw} required autoComplete="new-password" /><p className="mt-1 text-xs text-slate-500">At least 10 characters, with upper-case, lower-case and a number.</p></div>
          <div><label className="a-label" htmlFor="np2">Confirm new password</label><PasswordInput id="np2" value={pw2} onChange={setPw2} required autoComplete="new-password" /></div>
          <button className="a-btn-primary w-full py-2.5" disabled={busy}>{busy ? 'Saving…' : 'Change password'}</button>
        </form>
      )}
    </Shell>
  );
}
