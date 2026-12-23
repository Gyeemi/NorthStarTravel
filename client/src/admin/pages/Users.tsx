import { FormEvent, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError, del, get, post, put } from '../../lib/api';
import { dateTime } from '../../lib/format';
import { Badge, ErrorBox, Field, Loading, Modal, PageHeader, useConfirm, useToast } from '../kit';
import { useAuth } from '../auth';
import { PasswordInput } from './Login';

export default function Users() {
  const qc = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const { user: me } = useAuth();
  const list = useQuery({ queryKey: ['users'], queryFn: () => get<any>('/api/admin/users'), staleTime: 0 });
  const [edit, setEdit] = useState<any | 'new' | null>(null);
  const refresh = () => qc.invalidateQueries({ queryKey: ['users'] });
  const remove = async (u: any) => {
    if (!(await confirm({ title: 'Delete this user?', message: `${u.name} (${u.email}) will lose access immediately.`, confirmLabel: 'Delete user', danger: true }))) return;
    try { await del(`/api/admin/users/${u.id}`); toast.ok('User deleted.'); refresh(); } catch (e) { toast.err(e); }
  };
  if (list.isLoading) return <Loading />;
  if (list.error) return <ErrorBox error={list.error} retry={() => list.refetch()} />;
  const roles: any[] = list.data.roles;
  return (
    <div>
      <PageHeader title="Users" subtitle="Super Admins can do everything. Content Administrators manage content, offers, news, media and enquiries, but not critical settings or users."
        actions={<button className="a-btn-primary" onClick={() => setEdit('new')}>+ New user</button>} />
      <ul className="a-card divide-y divide-slate-100">
        {list.data.items.map((u: any) => (
          <li key={u.id} className="flex flex-wrap items-center gap-3 p-4">
            <div className="min-w-0 flex-1 basis-56"><p className="font-semibold text-slate-900">{u.name} {u.id === me?.id && <span className="text-xs font-normal text-slate-500">(you)</span>}</p><p className="truncate text-sm text-slate-600">{u.email}</p>
              <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500"><Badge tone={u.role === 'super_admin' ? 'gold' : 'blue'}>{u.roleLabel}</Badge>{!u.active && <Badge tone="red">Deactivated</Badge>}{u.lastLoginAt ? `Last sign-in ${dateTime(u.lastLoginAt)}` : 'Never signed in'}</p></div>
            <div className="flex gap-1.5"><button className="a-btn-light" onClick={() => setEdit(u)}>Edit</button><button className="a-btn-light text-red-600" disabled={u.id === me?.id} onClick={() => remove(u)} aria-label={`Delete ${u.name}`}>Delete</button></div>
          </li>
        ))}
      </ul>
      <section className="a-card mt-6 p-5"><h2 className="font-semibold">Role permissions</h2>
        <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2">{roles.map((r) => <div key={r.value}><p className="text-sm font-semibold text-slate-800">{r.label}</p><p className="mt-1 text-xs leading-6 text-slate-500">{r.permissions.map((p: string) => p.replace(':manage', '').replace(':view', ' (view)').replace(':', ' ')).join(' · ')}</p></div>)}</div></section>
      {edit && <UserForm user={edit === 'new' ? null : edit} roles={roles} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); refresh(); }} />}
    </div>
  );
}

function UserForm({ user, roles, onClose, onSaved }: { user: any | null; roles: any[]; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [v, setV] = useState({ name: user?.name ?? '', email: user?.email ?? '', role: user?.role ?? 'content_admin', active: user?.active ?? true, password: '' });
  const [busy, setBusy] = useState(false);
  const [fe, setFe] = useState<Record<string, string>>({});
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setFe({});
    try {
      const body: any = { ...v };
      if (user && !body.password) delete body.password;
      if (user) await put(`/api/admin/users/${user.id}`, body); else await post('/api/admin/users', body);
      toast.ok('User saved.'); onSaved();
    } catch (err) { if (err instanceof ApiError && err.fieldErrors) setFe(err.fieldErrors); toast.err(err); } finally { setBusy(false); }
  };
  return (
    <Modal open onClose={onClose} title={user ? 'Edit user' : 'New user'} footer={<><button className="a-btn-light" onClick={onClose}>Cancel</button><button className="a-btn-primary" form="user-form" disabled={busy}>Save</button></>}>
      <form id="user-form" onSubmit={submit} className="space-y-4">
        <Field label="Full name" error={fe.name}><input className="a-input" required value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} /></Field>
        <Field label="Email" error={fe.email}><input className="a-input" type="email" required value={v.email} onChange={(e) => setV({ ...v, email: e.target.value })} /></Field>
        <Field label="Role"><select className="a-input" value={v.role} onChange={(e) => setV({ ...v, role: e.target.value })}>{roles.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}</select></Field>
        <Field label={user ? 'New password (leave blank to keep)' : 'Password'} hint="At least 10 characters with upper-case, lower-case and a number." error={fe.password}>
          <PasswordInput value={v.password} onChange={(x) => setV({ ...v, password: x })} required={!user} autoComplete="new-password" />
        </Field>
        {user && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={v.active} onChange={(e) => setV({ ...v, active: e.target.checked })} /> Account is active (can sign in)</label>}
      </form>
    </Modal>
  );
}
