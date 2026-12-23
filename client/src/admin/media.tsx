import { useCallback, useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { del, get, patch, qs, uploadFiles } from '../lib/api';
import type { MediaView } from '../lib/types';
import { bytes, dateTime } from '../lib/format';
import { Badge, Empty, ErrorBox, Field, Loading, Modal, Pagination, useConfirm, useDebounced, useToast } from './kit';

const ACCEPT = '.jpg,.jpeg,.png,.webp,.mp4,.webm,image/jpeg,image/png,image/webp,video/mp4,video/webm';
const thumb = (m: MediaView) => m.thumbUrl ?? m.url;

export function MediaThumb({ m, className = '' }: { m: MediaView; className?: string }) {
  return m.kind === 'video' ? (
    <div className={`grid place-items-center bg-slate-800 text-white ${className}`}><svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M8 5v14l11-7z" /></svg><span className="sr-only">Video: {m.name}</span></div>
  ) : (
    <img src={thumb(m)} alt={m.alt || m.name} loading="lazy" className={`object-cover ${className}`} />
  );
}

/** Upload zone with drag & drop, multi-select and progress. */
export function UploadZone({ onUploaded, replaceId, compact }: { onUploaded: (items: MediaView[]) => void; replaceId?: number; compact?: boolean }) {
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [pct, setPct] = useState<number | null>(null);
  const [drag, setDrag] = useState(false);
  const [errors, setErrors] = useState<{ name: string; error: string }[]>([]);
  const lim = useQuery({ queryKey: ['media-limits'], queryFn: () => get<any>('/api/admin/media?pageSize=1'), staleTime: 300_000 });
  const maxImg = lim.data?.limits.maxImageMb ?? 15, maxVid = lim.data?.limits.maxVideoMb ?? 200;

  const run = useCallback(async (files: File[]) => {
    if (!files.length) return;
    setErrors([]);
    const pre: { name: string; error: string }[] = [];
    const ok = files.filter((f) => {
      const ext = f.name.toLowerCase().split('.').pop() ?? '';
      const isVid = ['mp4', 'webm'].includes(ext), isImg = ['jpg', 'jpeg', 'png', 'webp'].includes(ext);
      if (!isVid && !isImg) { pre.push({ name: f.name, error: 'Unsupported type – use JPG, PNG, WEBP, MP4 or WEBM.' }); return false; }
      if (f.size > (isVid ? maxVid : maxImg) * 1048576) { pre.push({ name: f.name, error: `Too large – the limit is ${isVid ? maxVid : maxImg} MB.` }); return false; }
      return true;
    });
    setErrors(pre);
    if (!ok.length) return;
    setPct(0);
    try {
      const r = await uploadFiles(replaceId ? `/api/admin/media/${replaceId}/replace` : '/api/admin/media', replaceId ? 'file' : 'files', replaceId ? ok.slice(0, 1) : ok, setPct);
      const items: MediaView[] = replaceId ? [r.item] : r.items ?? [];
      setErrors([...pre, ...(r.errors ?? [])]);
      if (items.length) { toast.ok(replaceId ? 'File replaced.' : `${items.length} file${items.length > 1 ? 's' : ''} uploaded and optimised.`); onUploaded(items); }
    } catch (e) { toast.err(e); } finally { setPct(null); if (input.current) input.current.value = ''; }
  }, [maxImg, maxVid, onUploaded, replaceId, toast]);

  return (
    <div>
      <div
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); run([...e.dataTransfer.files]); }}
        className={`rounded-xl border-2 border-dashed text-center transition ${compact ? 'p-4' : 'p-8'} ${drag ? 'border-himalaya bg-himalaya-100/50' : 'border-slate-300 bg-slate-50'}`}>
        <input ref={input} type="file" hidden multiple={!replaceId} accept={ACCEPT} onChange={(e) => run([...(e.target.files ?? [])])} aria-label="Choose files to upload" />
        {pct === null ? (
          <>
            <p className="text-sm text-slate-600">{replaceId ? 'Drop the replacement file here, or' : 'Drag & drop photos or videos here, or'}{' '}
              <button type="button" className="font-semibold text-himalaya underline" onClick={() => input.current?.click()}>browse files</button></p>
            <p className="mt-1 text-xs text-slate-500">JPG, PNG, WEBP up to {maxImg} MB · MP4, WEBM up to {maxVid} MB · images are optimised automatically</p>
          </>
        ) : (
          <div role="status" aria-live="polite"><p className="text-sm font-medium text-slate-700">{pct < 100 ? `Uploading… ${pct}%` : 'Optimising images…'}</p>
            <div className="mx-auto mt-2 h-2 max-w-sm overflow-hidden rounded-full bg-slate-200"><div className="h-full bg-himalaya transition-all" style={{ width: `${pct}%` }} /></div></div>
        )}
      </div>
      {errors.length > 0 && <ul role="alert" className="mt-2 space-y-1 text-sm text-red-700">{errors.map((e, i) => <li key={i}><strong>{e.name}:</strong> {e.error}</li>)}</ul>}
    </div>
  );
}

/** Library grid used both for picking media and for the full media manager. */
export function MediaLibrary({ mode, kind, onPick, multi }: { mode: 'pick' | 'manage'; kind?: 'image' | 'video'; onPick?: (items: MediaView[]) => void; multi?: boolean }) {
  const qc = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const [q, setQ] = useState('');
  const dq = useDebounced(q);
  const [kindF, setKindF] = useState<string>(kind ?? '');
  const [unused, setUnused] = useState(false);
  const [page, setPage] = useState(1);
  const [sel, setSel] = useState<MediaView[]>([]);
  const [edit, setEdit] = useState<MediaView | null>(null);
  useEffect(() => setPage(1), [dq, kindF, unused]);
  const key = ['media', dq, kindF, unused, page];
  const list = useQuery({ queryKey: key, queryFn: () => get<any>('/api/admin/media' + qs({ q: dq, kind: kindF, unused: unused ? '1' : '', page, pageSize: 24 })), placeholderData: (p) => p });
  const refresh = () => qc.invalidateQueries({ queryKey: ['media'] });

  const toggle = (m: MediaView) => {
    if (mode === 'pick' && !multi) return onPick?.([m]);
    setSel((s) => (s.some((x) => x.id === m.id) ? s.filter((x) => x.id !== m.id) : [...s, m]));
  };
  const removeOne = async (m: MediaView) => {
    if (!(await confirm({ title: 'Delete this file?', message: <>“{m.name}” will be permanently removed from storage. This cannot be undone.</>, confirmLabel: 'Delete file', danger: true }))) return;
    try { await del(`/api/admin/media/${m.id}`); toast.ok('File deleted.'); setEdit(null); refresh(); } catch (e) { toast.err(e); }
  };
  const bulkDelete = async () => {
    const unusedItems = sel.filter((m) => !m.inUse);
    if (!unusedItems.length) return toast.err(new Error('The selected files are all in use. Replace them where they are used first.'));
    if (!(await confirm({ title: `Delete ${unusedItems.length} unused file(s)?`, message: sel.length !== unusedItems.length ? `${sel.length - unusedItems.length} selected file(s) are in use and will be skipped.` : 'This cannot be undone.', confirmLabel: 'Delete', danger: true }))) return;
    let n = 0;
    for (const m of unusedItems) { try { await del(`/api/admin/media/${m.id}`); n++; } catch { /* skip */ } }
    toast.ok(`${n} file(s) deleted.`); setSel([]); refresh();
  };

  return (
    <div>
      <UploadZone compact={mode === 'pick'} onUploaded={(items) => { refresh(); if (mode === 'pick' && !multi && items.length === 1) onPick?.(items); }} />
      <div className="my-5 flex flex-col gap-3 sm:flex-row sm:items-center">
        <input className="a-input sm:max-w-xs" type="search" placeholder="Search by name or alt text…" aria-label="Search media" value={q} onChange={(e) => setQ(e.target.value)} />
        {!kind && (
          <select className="a-input sm:w-40" aria-label="Filter by type" value={kindF} onChange={(e) => setKindF(e.target.value)}>
            <option value="">All types</option><option value="image">Photos</option><option value="video">Videos</option>
          </select>
        )}
        <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={unused} onChange={(e) => setUnused(e.target.checked)} /> Unused only</label>
        {mode === 'manage' && sel.length > 0 && <button className="a-btn-danger sm:ml-auto" onClick={bulkDelete}>Delete {sel.length} selected</button>}
        {mode === 'pick' && multi && <button className="a-btn-primary sm:ml-auto" disabled={!sel.length} onClick={() => onPick?.(sel)}>Use {sel.length || ''} selected</button>}
      </div>
      {list.isLoading ? <Loading /> : list.error ? <ErrorBox error={list.error} retry={() => list.refetch()} /> : !list.data?.items.length ? (
        <Empty title="No files found" text={dq || unused ? 'Try different filters.' : 'Upload your first photos or videos above.'} />
      ) : (
        <>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
            {list.data.items.map((m: MediaView) => {
              const on = sel.some((x) => x.id === m.id);
              return (
                <li key={m.id} className={`group relative overflow-hidden rounded-xl border bg-white ${on ? 'border-himalaya ring-2 ring-himalaya' : 'border-slate-200'}`}>
                  <button type="button" className="block w-full text-left" onClick={() => (mode === 'manage' ? setEdit(m) : toggle(m))} aria-label={`${mode === 'manage' ? 'Edit' : 'Select'} ${m.name}`}>
                    <MediaThumb m={m} className="aspect-[4/3] w-full" />
                    <div className="p-2.5"><p className="truncate text-sm font-medium text-slate-800">{m.name}</p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-1 text-xs text-slate-500">{m.kind === 'video' ? 'Video' : `${m.width}×${m.height}`} · {bytes(m.sizeBytes ?? 0)}{m.inUse ? <Badge tone="blue">In use</Badge> : null}{m.isDemo ? <Badge tone="gold">Sample</Badge> : null}</p></div>
                  </button>
                  {mode === 'manage' && <label className="absolute left-2 top-2 rounded bg-white/90 p-1 shadow"><input type="checkbox" checked={on} onChange={() => toggle(m)} aria-label={`Select ${m.name} for bulk actions`} /></label>}
                  {mode === 'pick' && multi && on && <span className="absolute right-2 top-2 grid h-6 w-6 place-items-center rounded-full bg-himalaya text-xs text-white">✓</span>}
                </li>
              );
            })}
          </ul>
          <Pagination page={page} pageSize={24} total={list.data.total} onPage={setPage} />
        </>
      )}
      {edit && <MediaEditor key={edit.id} media={edit} onClose={() => setEdit(null)} onChanged={(m) => { refresh(); if (m) setEdit({ ...edit, ...m }); }} onDelete={() => removeOne(edit)} />}
    </div>
  );
}

function MediaEditor({ media, onClose, onChanged, onDelete }: { media: MediaView; onClose: () => void; onChanged: (m?: MediaView) => void; onDelete: () => void }) {
  const toast = useToast();
  const [name, setName] = useState(media.name);
  const [alt, setAlt] = useState(media.alt ?? '');
  const [credit, setCredit] = useState(media.credit ?? '');
  const [busy, setBusy] = useState(false);
  const usage = useQuery({ queryKey: ['media-usage', media.id], queryFn: () => get<{ usage: { type: string; label: string }[] }>(`/api/admin/media/${media.id}/usage`) });
  const save = async () => {
    setBusy(true);
    try { const r = await patch<{ item: MediaView }>(`/api/admin/media/${media.id}`, { name, altText: alt, credit }); toast.ok('Saved.'); onChanged(r.item); } catch (e) { toast.err(e); } finally { setBusy(false); }
  };
  return (
    <Modal open onClose={onClose} title="File details" size="lg"
      footer={<><button className="a-btn-danger mr-auto" onClick={onDelete}>Delete…</button><button className="a-btn-light" onClick={onClose}>Close</button><button className="a-btn-primary" disabled={busy} onClick={save}>Save changes</button></>}>
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div>
          {media.kind === 'video' ? <video src={media.url} controls preload="metadata" className="w-full rounded-lg bg-black" /> : <img src={media.url} alt={media.alt || media.name} className="w-full rounded-lg bg-slate-100 object-contain" />}
          <dl className="mt-3 grid grid-cols-2 gap-1 text-xs text-slate-500">
            <dt>Type</dt><dd className="text-slate-700">{media.mime}</dd>
            {media.width ? <><dt>Dimensions</dt><dd className="text-slate-700">{media.width} × {media.height}</dd></> : null}
            <dt>Size</dt><dd className="text-slate-700">{bytes(media.sizeBytes ?? 0)}</dd>
            <dt>Original file</dt><dd className="truncate text-slate-700">{media.originalName}</dd>
            {media.createdAt && <><dt>Uploaded</dt><dd className="text-slate-700">{dateTime(media.createdAt)}</dd></>}
          </dl>
        </div>
        <div className="space-y-4">
          <Field label="Display name"><input className="a-input" value={name} onChange={(e) => setName(e.target.value)} /></Field>
          {media.kind === 'image' && <Field label="Alt text" hint="Describe the image for visitors using screen readers and for search engines."><textarea className="a-input" rows={2} value={alt} onChange={(e) => setAlt(e.target.value)} /></Field>}
          <Field label="Credit / licence note" hint="Photographer, source and licence."><input className="a-input" value={credit} onChange={(e) => setCredit(e.target.value)} /></Field>
          <Field label="Public URL"><input className="a-input font-mono text-xs" readOnly value={media.url} onFocus={(e) => e.target.select()} /></Field>
          <div>
            <p className="a-label">Used in</p>
            {usage.isLoading ? <p className="text-sm text-slate-500">Checking…</p> : usage.data?.usage.length ? <ul className="list-inside list-disc text-sm text-slate-700">{[...new Map(usage.data.usage.map((u) => [u.type + u.label, u])).values()].map((u, i) => <li key={i}>{u.type}: {u.label}</li>)}</ul> : <p className="text-sm text-slate-500">Not used anywhere – safe to delete.</p>}
          </div>
          <div><p className="a-label">Replace file</p><UploadZone compact replaceId={media.id} onUploaded={(items) => onChanged(items[0])} /><p className="mt-1 text-xs text-slate-500">Everywhere this file is used will show the new version.</p></div>
        </div>
      </div>
    </Modal>
  );
}

/** Form control: preview + choose/remove. */
export function MediaField({ label, value, onChange, kind = 'image', hint, error }: { label: string; value: MediaView | null | undefined; onChange: (m: MediaView | null) => void; kind?: 'image' | 'video'; hint?: string; error?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Field label={label} hint={hint} error={error}>
      <div className="flex items-center gap-3 rounded-lg border border-slate-300 bg-white p-2">
        {value ? <MediaThumb m={value} className="h-16 w-24 shrink-0 rounded-md" /> : <div className="grid h-16 w-24 shrink-0 place-items-center rounded-md bg-slate-100 text-xs text-slate-400">None</div>}
        <div className="min-w-0 flex-1 text-sm"><p className="truncate font-medium text-slate-800">{value?.name ?? 'No file selected'}</p></div>
        <div className="flex shrink-0 flex-col gap-1.5 sm:flex-row">
          <button type="button" className="a-btn-light px-3 py-1.5" onClick={() => setOpen(true)}>{value ? 'Change' : 'Choose'}</button>
          {value && <button type="button" className="a-btn-light px-3 py-1.5 text-red-600" onClick={() => onChange(null)} aria-label={`Remove ${label}`}>Remove</button>}
        </div>
      </div>
      <Modal open={open} onClose={() => setOpen(false)} title={`Choose ${kind === 'video' ? 'a video' : 'an image'}`} size="xl">
        <MediaLibrary mode="pick" kind={kind} onPick={(items) => { onChange(items[0]); setOpen(false); }} />
      </Modal>
    </Field>
  );
}

/** Pick several media (gallery of a package). */
export function MediaMultiField({ label, value, onChange, hint }: { label: string; value: MediaView[]; onChange: (m: MediaView[]) => void; hint?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Field label={label} hint={hint}>
      <div className="rounded-lg border border-slate-300 bg-white p-3">
        {value.length > 0 && (
          <ul className="mb-3 grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
            {value.map((m, i) => (
              <li key={m.id} className="relative overflow-hidden rounded-lg border border-slate-200">
                <MediaThumb m={m} className="aspect-[4/3] w-full" />
                <div className="flex justify-between bg-white p-1">
                  <button type="button" className="px-1.5 text-slate-600 disabled:opacity-30" disabled={i === 0} aria-label="Move earlier" onClick={() => { const n = [...value]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; onChange(n); }}>←</button>
                  <button type="button" className="px-1.5 text-red-600" aria-label={`Remove ${m.name}`} onClick={() => onChange(value.filter((x) => x.id !== m.id))}>✕</button>
                  <button type="button" className="px-1.5 text-slate-600 disabled:opacity-30" disabled={i === value.length - 1} aria-label="Move later" onClick={() => { const n = [...value]; [n[i + 1], n[i]] = [n[i], n[i + 1]]; onChange(n); }}>→</button>
                </div>
              </li>
            ))}
          </ul>
        )}
        <button type="button" className="a-btn-light" onClick={() => setOpen(true)}>+ Add photos</button>
      </div>
      <Modal open={open} onClose={() => setOpen(false)} title="Add photos" size="xl">
        <MediaLibrary mode="pick" kind="image" multi onPick={(items) => { onChange([...value, ...items.filter((x) => !value.some((v) => v.id === x.id))]); setOpen(false); }} />
      </Modal>
    </Field>
  );
}
