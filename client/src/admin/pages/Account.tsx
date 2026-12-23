import { FormEvent, useState } from 'react';
import { ApiError, post } from '../../lib/api';
import { Field, PageHeader, useToast } from '../kit';
import { useAuth } from '../auth';
import { PasswordInput } from './Login';

export default function Account() {
  const { user } = useAuth();
  const toast = useToast();
  const [cur, setCur] = useState(''); const [pw, setPw] = useState(''); const [pw2, setPw2] = useState('');
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setError('');
    if (pw !== pw2) return setError('The new passwords do not match.');
    setBusy(true);
    try { await post('/api/auth/change-password', { currentPassword: cur, newPassword: pw }); toast.ok('Password changed.'); setCur(''); setPw(''); setPw2(''); }
    catch (err) { setError(err instanceof ApiError ? err.message : 'Please try again.'); } finally { setBusy(false); }
  };
  return (
    <div className="max-w-xl">
      <PageHeader title="My account" />
      <section className="a-card mb-6 p-5 text-sm"><p className="font-semibold text-slate-900">{user?.name}</p><p className="text-slate-600">{user?.email}</p><p className="mt-1 text-slate-500">Role: {user?.roleLabel}</p></section>
      <form onSubmit={submit} className="a-card space-y-4 p-5">
        <h2 className="font-semibold">Change password</h2>
        {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2.5 text-sm text-red-800">{error}</p>}
        <Field label="Current password"><PasswordInput value={cur} onChange={setCur} required /></Field>
        <Field label="New password" hint="At least 10 characters, with upper-case, lower-case and a number."><PasswordInput value={pw} onChange={setPw} required autoComplete="new-password" /></Field>
        <Field label="Confirm new password"><PasswordInput value={pw2} onChange={setPw2} required autoComplete="new-password" /></Field>
        <button className="a-btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Change password'}</button>
      </form>
    </div>
  );
}
