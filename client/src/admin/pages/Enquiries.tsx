import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { del, get, patch, qs } from '../../lib/api';
import { dateTime } from '../../lib/format';
import { Badge, Empty, ErrorBox, Field, Loading, Modal, PageHeader, Pagination, useConfirm, useDebounced, useToast } from '../kit';

export const STATUS: Record<string, { label: string; tone: 'gold' | 'blue' | 'amber' | 'green' }> = {
  new: { label: 'New', tone: 'gold' }, contacted: { label: 'Contacted', tone: 'blue' }, in_progress: { label: 'In Progress', tone: 'amber' }, completed: { label: 'Completed', tone: 'green' },
};

export default function Enquiries() {
  const qc = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const [sp, setSp] = useSearchParams();
  const status = sp.get('status') ?? '';
  const [q, setQ] = useState('');
  const dq = useDebounced(q);
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<any | null>(null);
  useEffect(() => setPage(1), [dq, status]);
  const list = useQuery({ queryKey: ['enquiries', status, dq, page], queryFn: () => get<any>('/api/admin/enquiries' + qs({ status, q: dq, page })), placeholderData: (p) => p, staleTime: 0 });
  const refresh = () => { qc.invalidateQueries({ queryKey: ['enquiries'] }); qc.invalidateQueries({ queryKey: ['dashboard'] }); };
  const counts = list.data?.counts ?? {};

  const setStatus = async (it: any, s: string) => {
    try { const r = await patch<{ item: any }>(`/api/admin/enquiries/${it.id}`, { status: s }); toast.ok('Status updated.'); setOpen((o: any) => (o?.id === it.id ? r.item : o)); refresh(); } catch (e) { toast.err(e); }
  };
  const remove = async (it: any) => {
    if (!(await confirm({ title: 'Delete this enquiry?', message: `The enquiry from ${it.fullName} will be permanently deleted.`, confirmLabel: 'Delete', danger: true }))) return;
    try { await del(`/api/admin/enquiries/${it.id}`); toast.ok('Enquiry deleted.'); setOpen(null); refresh(); } catch (e) { toast.err(e); }
  };
  return (
    <div>
      <PageHeader title="Enquiries" subtitle="Messages from the contact form. Update the status as you work through them."
        actions={<a className="a-btn-light" href="/api/admin/enquiries/export.csv">Export CSV</a>} />
      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Filter by status">
        {[['', 'All'], ...Object.entries(STATUS).map(([k, v]) => [k, v.label])].map(([k, l]) => (
          <button key={k} onClick={() => setSp(k ? { status: k } : {})} className={`rounded-full px-3.5 py-1.5 text-sm font-medium ${status === k ? 'bg-midnight text-white' : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50'}`}>
            {l}{k ? ` (${counts[k] ?? 0})` : ''}
          </button>
        ))}
      </div>
      <input type="search" className="a-input mb-4 sm:max-w-xs" placeholder="Search name, email, country, message…" aria-label="Search enquiries" value={q} onChange={(e) => setQ(e.target.value)} />
      {list.isLoading ? <Loading /> : list.error ? <ErrorBox error={list.error} retry={() => list.refetch()} /> : list.data.items.length === 0 ? <Empty title="No enquiries found" text={status || dq ? 'Try clearing the filters.' : 'New enquiries from the website will appear here.'} /> : (
        <ul className="a-card divide-y divide-slate-100">
          {list.data.items.map((e: any) => (
            <li key={e.id}>
              <button onClick={() => setOpen(e)} className="flex w-full flex-wrap items-center gap-3 p-4 text-left hover:bg-slate-50 sm:flex-nowrap">
                <div className="min-w-0 flex-1 basis-48">
                  <p className="flex items-center gap-2 font-semibold text-slate-900">{e.fullName}<Badge tone={STATUS[e.status]?.tone}>{STATUS[e.status]?.label ?? e.status}</Badge></p>
                  <p className="truncate text-sm text-slate-600">{e.message}</p>
                  <p className="mt-0.5 text-xs text-slate-500">{e.email}{e.country ? ` · ${e.country}` : ''}{e.packageTitle ? ` · ${e.packageTitle}` : ''}</p>
                </div>
                <time className="shrink-0 text-xs text-slate-500">{dateTime(e.createdAt)}</time>
              </button>
            </li>
          ))}
        </ul>
      )}
      {list.data && <Pagination page={page} pageSize={list.data.pageSize} total={list.data.total} onPage={setPage} />}
      {open && <EnquiryDetail it={open} onClose={() => setOpen(null)} setStatus={setStatus} remove={remove} onSaved={(r) => { setOpen(r); refresh(); }} />}
    </div>
  );
}

function EnquiryDetail({ it, onClose, setStatus, remove, onSaved }: { it: any; onClose: () => void; setStatus: (i: any, s: string) => void; remove: (i: any) => void; onSaved: (r: any) => void }) {
  const toast = useToast();
  const [notes, setNotes] = useState(it.adminNotes ?? '');
  const row = (l: string, v: any) => v ? <div className="grid grid-cols-3 gap-2 py-1.5 text-sm"><dt className="text-slate-500">{l}</dt><dd className="col-span-2 break-words text-slate-900">{v}</dd></div> : null;
  const saveNotes = async () => { try { const r = await patch<{ item: any }>(`/api/admin/enquiries/${it.id}`, { adminNotes: notes }); toast.ok('Notes saved.'); onSaved(r.item); } catch (e) { toast.err(e); } };
  return (
    <Modal open onClose={onClose} title={`Enquiry from ${it.fullName}`} size="lg" footer={<><button className="a-btn-danger mr-auto" onClick={() => remove(it)}>Delete…</button><button className="a-btn-light" onClick={onClose}>Close</button></>}>
      <dl className="divide-y divide-slate-100">
        {row('Received', dateTime(it.createdAt))}
        {row('Email', <a className="text-himalaya underline" href={`mailto:${it.email}`}>{it.email}</a>)}
        {row('Phone / WhatsApp', it.phone && <a className="text-himalaya underline" href={`tel:${it.phone.replace(/\s/g, '')}`}>{it.phone}</a>)}
        {row('Country', it.country)}{row('Travel dates', it.travelDates)}{row('Travellers', it.travellers)}{row('Interested in', it.packageTitle)}
      </dl>
      <div className="mt-4 rounded-lg bg-slate-50 p-4"><p className="mb-1 text-xs font-semibold uppercase tracking-wider text-slate-500">Message</p><p className="whitespace-pre-wrap text-sm text-slate-800">{it.message}</p></div>
      <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Status"><select className="a-input" value={it.status} onChange={(e) => setStatus(it, e.target.value)}>{Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></Field>
        <div className="flex items-end"><a className="a-btn-gold" href={`mailto:${it.email}?subject=${encodeURIComponent('Your enquiry – North Star Travel')}`}>Reply by email</a></div>
      </div>
      <Field label="Internal notes (never shown publicly)" className="mt-4"><textarea className="a-input" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
      <button className="a-btn-primary mt-2" onClick={saveNotes} disabled={notes === (it.adminNotes ?? '')}>Save notes</button>
    </Modal>
  );
}
