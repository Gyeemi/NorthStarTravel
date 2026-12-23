import { ReactNode, useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError, del, get, post, put, qs } from '../lib/api';
import type { MediaView } from '../lib/types';
import { Empty, ErrorBox, Field, Loading, Modal, PageHeader, Pagination, StringList, Toggle, useConfirm, useDebounced, useToast } from './kit';
import { MediaField, MediaMultiField, MediaThumb } from './media';

export type FieldDef = {
  key: string; label: string; hint?: string; span?: 1 | 2; showIf?: (v: any) => boolean; section?: string;
  type: 'text' | 'textarea' | 'markdown' | 'number' | 'select' | 'bool' | 'media' | 'mediaVideo' | 'mediaMulti' | 'strlist' | 'itinerary' | 'date' | 'datetime' | 'lookup';
  view?: string; options?: (string | { value: string; label: string })[]; lookup?: 'destinations' | 'packages'; rows?: number; placeholder?: string; required?: boolean; maxLength?: number;
};
export interface ResourceConfig {
  title: string; subtitle?: string; noun: string; endpoint: string; fields: FieldDef[]; defaults: Record<string, any>;
  sortable?: boolean; fixed?: Record<string, any>; filters?: { key: string; label: string; options: string[] }[];
  thumb?: (i: any) => MediaView | null | undefined; heading: (i: any) => string; meta?: (i: any) => ReactNode; publicUrl?: (i: any) => string | null;
  statusBadge?: (i: any) => ReactNode;
}

const toLocalInput = (iso?: string | null) => {
  if (!iso) return '';
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};

function FieldInput({ f, values, set, error, lookups }: { f: FieldDef; values: any; set: (patch: Record<string, any>) => void; error?: string; lookups?: any }) {
  const v = values[f.key];
  const common = { id: `f-${f.key}`, className: 'a-input' };
  switch (f.type) {
    case 'text': return <Field label={f.label} hint={f.hint} error={error}><input {...common} value={v ?? ''} maxLength={f.maxLength} placeholder={f.placeholder} onChange={(e) => set({ [f.key]: e.target.value })} required={f.required} /></Field>;
    case 'textarea': return <Field label={f.label} hint={f.hint} error={error}><textarea {...common} rows={f.rows ?? 4} value={v ?? ''} maxLength={f.maxLength} placeholder={f.placeholder} onChange={(e) => set({ [f.key]: e.target.value })} /></Field>;
    case 'markdown': return <Field label={f.label} hint={f.hint ?? 'Supports Markdown: ## headings, **bold**, *italic*, - lists, [links](https://…), ![image](url). HTML is not allowed.'} error={error}><textarea {...common} rows={f.rows ?? 12} className="a-input font-mono text-[13px]" value={v ?? ''} onChange={(e) => set({ [f.key]: e.target.value })} /></Field>;
    case 'number': return <Field label={f.label} hint={f.hint} error={error}><input {...common} type="number" min={0} step="any" value={v ?? ''} onChange={(e) => set({ [f.key]: e.target.value === '' ? null : Number(e.target.value) })} /></Field>;
    case 'date': return <Field label={f.label} hint={f.hint} error={error}><input {...common} type="date" value={v ?? ''} onChange={(e) => set({ [f.key]: e.target.value || null })} /></Field>;
    case 'datetime': return <Field label={f.label} hint={f.hint} error={error}><input {...common} type="datetime-local" value={toLocalInput(v)} onChange={(e) => set({ [f.key]: e.target.value ? new Date(e.target.value).toISOString() : null })} /></Field>;
    case 'select': return (
      <Field label={f.label} hint={f.hint} error={error}>
        <select {...common} value={v ?? ''} onChange={(e) => set({ [f.key]: e.target.value })}>
          {f.options!.map((o) => (typeof o === 'string' ? <option key={o}>{o}</option> : <option key={o.value} value={o.value}>{o.label}</option>))}
        </select>
      </Field>
    );
    case 'lookup': {
      const list: { id: number; label: string }[] = f.lookup === 'destinations' ? (lookups?.destinations ?? []).map((d: any) => ({ id: d.id, label: d.name })) : (lookups?.packages ?? []).map((d: any) => ({ id: d.id, label: d.title + (d.published ? '' : ' (draft)') }));
      return (
        <Field label={f.label} hint={f.hint} error={error}>
          <select {...common} value={v ?? ''} onChange={(e) => set({ [f.key]: e.target.value ? Number(e.target.value) : null })}>
            <option value="">— None —</option>
            {list.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
          </select>
        </Field>
      );
    }
    case 'bool': return <div className="flex items-center pt-1 sm:pt-6"><Toggle checked={!!v} onChange={(x) => set({ [f.key]: x })} label={f.label} hint={f.hint} /></div>;
    case 'media': case 'mediaVideo': return <MediaField label={f.label} hint={f.hint} error={error} kind={f.type === 'media' ? 'image' : 'video'} value={values[f.view!]} onChange={(m) => set({ [f.key]: m?.id ?? null, [f.view!]: m })} />;
    case 'mediaMulti': return <MediaMultiField label={f.label} hint={f.hint} value={values[f.view!] ?? []} onChange={(ms) => set({ [f.key]: ms.map((m) => m.id), [f.view!]: ms })} />;
    case 'strlist': return <Field label={f.label} hint={f.hint} error={error}><StringList value={v ?? []} onChange={(x) => set({ [f.key]: x })} placeholder={f.placeholder} /></Field>;
    case 'itinerary': {
      const days: { day: number; title: string; description: string }[] = v ?? [];
      const upd = (i: number, p: any) => set({ [f.key]: days.map((d, j) => (j === i ? { ...d, ...p } : d)) });
      return (
        <Field label={f.label} hint={f.hint} error={error}>
          <div className="space-y-3">
            {days.map((d, i) => (
              <div key={i} className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div className="flex items-center gap-2">
                  <span className="grid h-8 w-12 shrink-0 place-items-center rounded-md bg-midnight text-xs font-semibold text-white">Day {d.day}</span>
                  <input className="a-input" placeholder="Day title, e.g. Arrive in Paro" value={d.title} aria-label={`Day ${d.day} title`} onChange={(e) => upd(i, { title: e.target.value })} />
                  <button type="button" className="a-btn-light px-2.5 text-red-600" aria-label={`Remove day ${d.day}`} onClick={() => set({ [f.key]: days.filter((_, j) => j !== i).map((x, j) => ({ ...x, day: j + 1 })) })}>✕</button>
                </div>
                <textarea className="a-input mt-2" rows={2} placeholder="What happens on this day…" aria-label={`Day ${d.day} description`} value={d.description} onChange={(e) => upd(i, { description: e.target.value })} />
              </div>
            ))}
            <button type="button" className="a-btn-light" onClick={() => set({ [f.key]: [...days, { day: days.length + 1, title: '', description: '' }] })}>+ Add day</button>
          </div>
        </Field>
      );
    }
  }
}

export function ResourceForm({ config, initial, onSaved, onCancel }: { config: ResourceConfig; initial: any | null; onSaved: () => void; onCancel: () => void }) {
  const toast = useToast();
  const [values, setValues] = useState<any>(() => ({ ...config.defaults, ...(initial ?? {}), ...(config.fixed ?? {}) }));
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const needsLookup = config.fields.some((f) => f.type === 'lookup');
  const lookups = useQuery({ queryKey: ['lookups'], queryFn: () => get<any>('/api/admin/lookups'), enabled: needsLookup, staleTime: 0 });
  const set = (p: Record<string, any>) => setValues((v: any) => ({ ...v, ...p }));

  const save = async () => {
    setBusy(true);
    setErrors({});
    try {
      const body: any = { ...values };
      for (const k of Object.keys(body)) if (body[k] === '' && config.fields.find((f) => f.key === k)?.type === 'number') body[k] = null;
      if (initial) await put(`${config.endpoint}/${initial.id}`, body);
      else await post(config.endpoint, body);
      toast.ok(`${config.noun} saved.`);
      onSaved();
    } catch (e) {
      if (e instanceof ApiError && e.fieldErrors) setErrors(e.fieldErrors);
      toast.err(e);
    } finally { setBusy(false); }
  };

  const sections: { name?: string; fields: FieldDef[] }[] = [];
  for (const f of config.fields) {
    if (f.showIf && !f.showIf(values)) continue;
    if (!sections.length || (f.section && sections[sections.length - 1].name !== f.section)) sections.push({ name: f.section, fields: [] });
    sections[sections.length - 1].fields.push(f);
  }
  return (
    <Modal open onClose={onCancel} size="lg" title={initial ? `Edit ${config.noun}` : `New ${config.noun}`}
      footer={<><button className="a-btn-light" onClick={onCancel}>Cancel</button><button className="a-btn-primary" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save'}</button></>}>
      <form className="space-y-6" onSubmit={(e) => { e.preventDefault(); save(); }}>
        {values.isDemo && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">This is <strong>sample content</strong>. Editing and saving it keeps the “Sample” label until you turn it off below – replace the text and photos with your own.</p>}
        {sections.map((s, i) => (
          <fieldset key={i} className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
            {s.name && <legend className="mb-1 text-xs font-semibold uppercase tracking-wider text-himalaya">{s.name}</legend>}
            {s.fields.map((f) => (
              <div key={f.key} className={f.span === 2 || ['markdown', 'textarea', 'media', 'mediaVideo', 'mediaMulti', 'strlist', 'itinerary'].includes(f.type) ? 'sm:col-span-2' : ''}>
                <FieldInput f={f} values={values} set={set} error={errors[f.key]} lookups={lookups.data} />
              </div>
            ))}
          </fieldset>
        ))}
        {'isDemo' in values && initial && <Toggle checked={!!values.isDemo} onChange={(x) => set({ isDemo: x })} label="Mark as sample content" hint="Turn off once you have replaced the sample text and photos with your own." />}
        <button type="submit" hidden />
      </form>
    </Modal>
  );
}

export default function ResourcePage({ config, embedded }: { config: ResourceConfig; embedded?: boolean }) {
  const qc = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const [q, setQ] = useState('');
  const dq = useDebounced(q);
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<any | 'new' | null>(null);
  useEffect(() => setPage(1), [dq, filters]);
  const params = { q: dq, page, pageSize: 50, ...filters, ...(config.fixed ?? {}) };
  const key = ['res', config.endpoint, params];
  const list = useQuery({ queryKey: key, queryFn: () => get<any>(config.endpoint + qs(params)), placeholderData: (p) => p });
  const refresh = () => { qc.invalidateQueries({ queryKey: ['res'] }); qc.invalidateQueries({ queryKey: ['lookups'] }); qc.invalidateQueries({ queryKey: ['dashboard'] }); };

  const remove = async (it: any) => {
    if (!(await confirm({ title: `Delete this ${config.noun.toLowerCase()}?`, message: <>“{config.heading(it)}” will be permanently deleted. This cannot be undone.</>, confirmLabel: 'Delete', danger: true }))) return;
    try { await del(`${config.endpoint}/${it.id}`); toast.ok(`${config.noun} deleted.`); refresh(); } catch (e) { toast.err(e); }
  };
  const move = async (it: any, direction: 'up' | 'down') => {
    try { await post(`${config.endpoint}/${it.id}/move`, { direction }); refresh(); } catch (e) { toast.err(e); }
  };
  const items: any[] = list.data?.items ?? [];
  // Reorder only makes sense on an unfiltered list.
  const canReorder = config.sortable && !dq && !Object.values(filters).some(Boolean);
  return (
    <div>
      {embedded ? <div className="mb-4 flex justify-end"><button className="a-btn-primary" onClick={() => setEditing('new')}>+ New {config.noun.toLowerCase()}</button></div> : <PageHeader title={config.title} subtitle={config.subtitle} actions={<button className="a-btn-primary" onClick={() => setEditing('new')}>+ New {config.noun.toLowerCase()}</button>} />}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <input type="search" className="a-input sm:max-w-xs" placeholder={`Search ${config.title.toLowerCase()}…`} aria-label="Search" value={q} onChange={(e) => setQ(e.target.value)} />
        {config.filters?.map((f) => (
          <select key={f.key} className="a-input sm:w-48" aria-label={f.label} value={filters[f.key] ?? ''} onChange={(e) => setFilters({ ...filters, [f.key]: e.target.value })}>
            <option value="">{f.label}: all</option>{f.options.map((o) => <option key={o}>{o}</option>)}
          </select>
        ))}
      </div>
      {list.isLoading ? <Loading /> : list.error ? <ErrorBox error={list.error} retry={() => list.refetch()} /> : items.length === 0 ? (
        <Empty title={dq || Object.values(filters).some(Boolean) ? 'Nothing matches your search' : `No ${config.title.toLowerCase()} yet`} action={<button className="a-btn-primary" onClick={() => setEditing('new')}>Create the first one</button>} />
      ) : (
        <ul className="a-card divide-y divide-slate-100">
          {items.map((it, i) => {
            const th = config.thumb?.(it);
            const url = config.publicUrl?.(it);
            return (
              <li key={it.id} className="flex flex-wrap items-center gap-3 p-3 sm:flex-nowrap sm:p-4">
                {config.thumb && (th ? <MediaThumb m={th} className="h-14 w-20 shrink-0 rounded-lg" /> : <div className="h-14 w-20 shrink-0 rounded-lg bg-slate-100" />)}
                <div className="min-w-0 flex-1 basis-40">
                  <button className="block max-w-full truncate text-left font-semibold text-slate-900 hover:text-himalaya" onClick={() => setEditing(it)}>{config.heading(it)}</button>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">{config.statusBadge?.(it)}{config.meta?.(it)}{it.isDemo && <span className="rounded-full bg-gold/20 px-2 py-0.5 font-semibold text-gold-600">Sample</span>}</div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  {canReorder && <>
                    <button className="a-btn-light px-2.5" aria-label={`Move ${config.heading(it)} up`} disabled={i === 0 && page === 1} onClick={() => move(it, 'up')}>↑</button>
                    <button className="a-btn-light px-2.5" aria-label={`Move ${config.heading(it)} down`} disabled={i === items.length - 1 && page * 50 >= list.data.total} onClick={() => move(it, 'down')}>↓</button>
                  </>}
                  {url && <a className="a-btn-light hidden sm:inline-flex" href={url} target="_blank" rel="noopener noreferrer">View</a>}
                  <button className="a-btn-light" onClick={() => setEditing(it)}>Edit</button>
                  <button className="a-btn-light text-red-600" aria-label={`Delete ${config.heading(it)}`} onClick={() => remove(it)}>Delete</button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {list.data && <Pagination page={page} pageSize={50} total={list.data.total} onPage={setPage} />}
      {editing && <ResourceForm config={config} initial={editing === 'new' ? null : editing} onCancel={() => setEditing(null)} onSaved={() => { setEditing(null); refresh(); }} />}
    </div>
  );
}
