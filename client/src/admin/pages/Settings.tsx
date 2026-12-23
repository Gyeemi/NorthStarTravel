import { ReactNode, useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError, del, get, put } from '../../lib/api';
import type { MediaView } from '../../lib/types';
import { Badge, ErrorBox, Field, Loading, PageHeader, StringList, Toggle, useConfirm, useToast } from '../kit';
import { MediaField } from '../media';
import ResourcePage from '../Resource';
import { teamConfig } from '../configs';

type Draft = any;
interface Ctx { v: Draft; upd: (fn: (d: Draft) => void) => void; media: Record<number, MediaView>; pickMedia: (id: number | null | undefined) => MediaView | null; setMediaFor: (m: MediaView | null) => number | null; errors: Record<string, string> }

function DocPage({ settingKey, title, subtitle, children, extra }: { settingKey: string; title: string; subtitle?: string; children: (c: Ctx) => ReactNode; extra?: ReactNode }) {
  const qc = useQueryClient();
  const toast = useToast();
  const q = useQuery({ queryKey: ['setting', settingKey], queryFn: () => get<{ value: any; media: Record<number, MediaView> }>(`/api/admin/settings/${settingKey}`), staleTime: 0, gcTime: 0 });
  const [v, setV] = useState<Draft | null>(null);
  const [media, setMedia] = useState<Record<number, MediaView>>({});
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const loaded = useRef(false);
  useEffect(() => { if (q.data && !loaded.current) { loaded.current = true; setV(q.data.value); setMedia(q.data.media ?? {}); } }, [q.data]);
  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [dirty]);
  if (q.isLoading || (!v && !q.error)) return <Loading />;
  if (q.error) return <><PageHeader title={title} /><ErrorBox error={q.error} retry={() => q.refetch()} /></>;
  const ctx: Ctx = {
    v, errors, media,
    upd: (fn) => { const d = structuredClone(v); fn(d); setV(d); setDirty(true); },
    pickMedia: (id) => (id ? media[id] ?? null : null),
    setMediaFor: (m) => { if (m) setMedia((x) => ({ ...x, [m.id]: m })); return m?.id ?? null; },
  };
  const save = async () => {
    setBusy(true); setErrors({});
    try {
      const r = await put<{ value: any }>(`/api/admin/settings/${settingKey}`, v);
      setV(r.value); setDirty(false);
      qc.invalidateQueries({ queryKey: ['site'] });
      toast.ok('Changes saved and live on the website.');
    } catch (e) { if (e instanceof ApiError && e.fieldErrors) setErrors(e.fieldErrors); toast.err(e); } finally { setBusy(false); }
  };
  return (
    <div className="pb-24">
      <PageHeader title={title} subtitle={subtitle} />
      <div className="space-y-6">{children(ctx)}</div>
      {extra}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur lg:left-64">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
          <p className="text-sm text-slate-500" aria-live="polite">{dirty ? <span className="font-medium text-amber-700">You have unsaved changes</span> : 'All changes saved'}</p>
          <button className="a-btn-primary" disabled={busy || !dirty} onClick={save}>{busy ? 'Saving…' : 'Save changes'}</button>
        </div>
      </div>
    </div>
  );
}

const Card = ({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) => (
  <section className="a-card p-5 sm:p-6"><h2 className="text-lg font-semibold text-slate-900">{title}</h2>{hint && <p className="mb-4 mt-1 text-sm text-slate-500">{hint}</p>}<div className={`grid grid-cols-1 gap-4 sm:grid-cols-2 ${hint ? '' : 'mt-4'}`}>{children}</div></section>
);
const Wide = ({ children }: { children: ReactNode }) => <div className="sm:col-span-2">{children}</div>;

function Txt({ label, value, onChange, hint, error, area, rows = 3, placeholder, type = 'text' }: { label: string; value: string; onChange: (v: string) => void; hint?: string; error?: string; area?: boolean; rows?: number; placeholder?: string; type?: string }) {
  return <Field label={label} hint={hint} error={error}>{area ? <textarea className="a-input" rows={rows} value={value ?? ''} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} /> : <input className="a-input" type={type} value={value ?? ''} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />}</Field>;
}
function MediaPick({ label, id, c, onId, hint }: { label: string; id: number | null | undefined; c: Ctx; onId: (id: number | null) => void; hint?: string }) {
  return <MediaField label={label} hint={hint} value={c.pickMedia(id)} onChange={(m) => onId(c.setMediaFor(m))} />;
}
function Mover({ i, n, move, remove, label }: { i: number; n: number; move: (from: number, to: number) => void; remove: () => void; label: string }) {
  return (
    <div className="flex gap-1.5">
      <button type="button" className="a-btn-light px-2.5" disabled={i === 0} aria-label={`Move ${label} up`} onClick={() => move(i, i - 1)}>↑</button>
      <button type="button" className="a-btn-light px-2.5" disabled={i === n - 1} aria-label={`Move ${label} down`} onClick={() => move(i, i + 1)}>↓</button>
      <button type="button" className="a-btn-light px-2.5 text-red-600" aria-label={`Remove ${label}`} onClick={remove}>✕</button>
    </div>
  );
}
const swap = (a: any[], from: number, to: number) => { const [x] = a.splice(from, 1); a.splice(to, 0, x); };

// ---------------------------------------------------------------- Homepage
const SECTION_NAMES: Record<string, string> = { welcome: 'Welcome', why: 'Why Choose Us', destinations: 'Featured Destinations', packages: 'Popular Packages', offers: 'Special Offers', gallery: 'Gallery', news: 'News & Updates', testimonials: 'Testimonials', cta: 'Plan Your Journey' };

export function HomepageEditor() {
  const lookups = useQuery({ queryKey: ['lookups'], queryFn: () => get<any>('/api/admin/lookups'), staleTime: 0 });
  return (
    <DocPage settingKey="homepage" title="Homepage" subtitle="Everything on the homepage is controlled here: the hero, which sections appear and in what order, featured items and banners.">
      {(c) => {
        const { v, upd } = c;
        const toggleId = (k: 'featuredPackageIds' | 'featuredDestinationIds', id: number) => upd((d) => { d[k] = d[k].includes(id) ? d[k].filter((x: number) => x !== id) : [...d[k], id]; });
        return (
          <>
            <section className="a-card p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-semibold">Hero slides</h2>
                <button className="a-btn-light" disabled={v.hero.slides.length >= 8} onClick={() => upd((d) => d.hero.slides.push({ mediaId: null, headline: '', subheadline: '', primaryLabel: 'Explore Bhutan', primaryUrl: '/destinations', secondaryLabel: 'Plan Your Journey', secondaryUrl: '/contact' }))}>+ Add slide</button></div>
              <p className="mb-4 mt-1 text-sm text-slate-500">The first slide carries the main headline. Use wide, high-resolution photos (at least 1600 px).</p>
              <div className="space-y-5">
                {v.hero.slides.map((s: any, i: number) => (
                  <div key={i} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <div className="mb-3 flex items-center justify-between"><h3 className="font-semibold text-slate-800">Slide {i + 1}</h3><Mover i={i} n={v.hero.slides.length} label={`slide ${i + 1}`} move={(a, b) => upd((d) => swap(d.hero.slides, a, b))} remove={() => upd((d) => d.hero.slides.splice(i, 1))} /></div>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <Wide><MediaPick label="Background photo" id={s.mediaId} c={c} onId={(id) => upd((d) => (d.hero.slides[i].mediaId = id))} /></Wide>
                      <Txt label="Headline" value={s.headline} onChange={(x) => upd((d) => (d.hero.slides[i].headline = x))} />
                      <Txt label="Sub-text" value={s.subheadline} area rows={2} onChange={(x) => upd((d) => (d.hero.slides[i].subheadline = x))} />
                      <Txt label="Primary button text" value={s.primaryLabel} onChange={(x) => upd((d) => (d.hero.slides[i].primaryLabel = x))} />
                      <Txt label="Primary button link" value={s.primaryUrl} onChange={(x) => upd((d) => (d.hero.slides[i].primaryUrl = x))} />
                      <Txt label="Secondary button text" value={s.secondaryLabel} onChange={(x) => upd((d) => (d.hero.slides[i].secondaryLabel = x))} />
                      <Txt label="Secondary button link" value={s.secondaryUrl} onChange={(x) => upd((d) => (d.hero.slides[i].secondaryUrl = x))} />
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-4 max-w-xs"><Field label="Seconds per slide"><input type="number" min={3} max={30} className="a-input" value={v.hero.intervalSeconds} onChange={(e) => upd((d) => (d.hero.intervalSeconds = Number(e.target.value)))} /></Field></div>
            </section>

            <section className="a-card p-5 sm:p-6">
              <h2 className="text-lg font-semibold">Sections: visibility & order</h2>
              <p className="mb-4 mt-1 text-sm text-slate-500">Hide a section or move it up and down. Leave a heading empty to use the default.</p>
              <ul className="space-y-3">
                {v.sections.map((s: any, i: number) => (
                  <li key={s.key} className="rounded-xl border border-slate-200 p-3 sm:p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3"><Toggle checked={s.visible} onChange={(x) => upd((d) => (d.sections[i].visible = x))} label={SECTION_NAMES[s.key] ?? s.key} />{!s.visible && <Badge tone="amber">Hidden</Badge>}</div>
                      <div className="flex gap-1.5"><button className="a-btn-light px-2.5" disabled={i === 0} aria-label={`Move ${SECTION_NAMES[s.key]} up`} onClick={() => upd((d) => swap(d.sections, i, i - 1))}>↑</button><button className="a-btn-light px-2.5" disabled={i === v.sections.length - 1} aria-label={`Move ${SECTION_NAMES[s.key]} down`} onClick={() => upd((d) => swap(d.sections, i, i + 1))}>↓</button></div>
                    </div>
                    <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <input className="a-input" aria-label={`${SECTION_NAMES[s.key]} heading`} placeholder="Section heading" value={s.title} onChange={(e) => upd((d) => (d.sections[i].title = e.target.value))} />
                      <input className="a-input" aria-label={`${SECTION_NAMES[s.key]} sub-heading`} placeholder="Sub-heading" value={s.subtitle} onChange={(e) => upd((d) => (d.sections[i].subtitle = e.target.value))} />
                    </div>
                  </li>
                ))}
              </ul>
            </section>

            <Card title="Welcome section">
              <Txt label="Heading" value={v.welcome.heading} onChange={(x) => upd((d) => (d.welcome.heading = x))} />
              <MediaPick label="Image" id={v.welcome.imageMediaId} c={c} onId={(id) => upd((d) => (d.welcome.imageMediaId = id))} />
              <Wide><Txt label="Text" area rows={5} value={v.welcome.body} onChange={(x) => upd((d) => (d.welcome.body = x))} /></Wide>
            </Card>

            <section className="a-card p-5 sm:p-6">
              <div className="flex items-center justify-between"><h2 className="text-lg font-semibold">Why choose us</h2><button className="a-btn-light" disabled={v.why.items.length >= 8} onClick={() => upd((d) => d.why.items.push({ title: '', text: '' }))}>+ Add point</button></div>
              <div className="mt-4 space-y-3">{v.why.items.map((it: any, i: number) => (
                <div key={i} className="grid gap-3 rounded-xl border border-slate-200 p-3 sm:grid-cols-[1fr_2fr_auto]">
                  <input className="a-input" aria-label={`Point ${i + 1} title`} placeholder="Title" value={it.title} onChange={(e) => upd((d) => (d.why.items[i].title = e.target.value))} />
                  <input className="a-input" aria-label={`Point ${i + 1} text`} placeholder="Short description" value={it.text} onChange={(e) => upd((d) => (d.why.items[i].text = e.target.value))} />
                  <Mover i={i} n={v.why.items.length} label={`point ${i + 1}`} move={(a, b) => upd((d) => swap(d.why.items, a, b))} remove={() => upd((d) => d.why.items.splice(i, 1))} />
                </div>))}</div>
            </section>

            <section className="a-card p-5 sm:p-6">
              <h2 className="text-lg font-semibold">Featured packages & destinations</h2>
              <p className="mb-4 mt-1 text-sm text-slate-500">Choose what appears in the homepage sections. If you pick none, packages marked “Featured” and the first destinations are used. The order shown follows the order you tick them.</p>
              {lookups.isLoading ? <Loading /> : (
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                  {([['featuredPackageIds', 'Packages', lookups.data?.packages.map((p: any) => ({ id: p.id, label: p.title + (p.published ? '' : ' (draft – hidden)') }))], ['featuredDestinationIds', 'Destinations', lookups.data?.destinations.map((p: any) => ({ id: p.id, label: p.name }))]] as const).map(([k, label, list]) => (
                    <fieldset key={k}><legend className="a-label">{label}</legend>
                      <div className="max-h-64 space-y-1 overflow-y-auto rounded-lg border border-slate-200 p-2">
                        {(list ?? []).map((o: any) => <label key={o.id} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-slate-50"><input type="checkbox" checked={v[k].includes(o.id)} onChange={() => toggleId(k, o.id)} />{v[k].includes(o.id) && <span className="text-xs font-semibold text-himalaya">{v[k].indexOf(o.id) + 1}.</span>}{o.label}</label>)}
                      </div>
                    </fieldset>
                  ))}
                </div>
              )}
            </section>

            <Card title="Announcement banner" hint="A thin strip across the top of the homepage – good for seasonal notices.">
              <Wide><Toggle checked={v.banner.enabled} onChange={(x) => upd((d) => (d.banner.enabled = x))} label="Show banner" /></Wide>
              <Wide><Txt label="Banner text" value={v.banner.text} onChange={(x) => upd((d) => (d.banner.text = x))} /></Wide>
              <Txt label="Link text" value={v.banner.linkLabel} onChange={(x) => upd((d) => (d.banner.linkLabel = x))} />
              <Txt label="Link address" value={v.banner.linkUrl} onChange={(x) => upd((d) => (d.banner.linkUrl = x))} placeholder="/offers" />
            </Card>

            <Card title="Plan Your Journey (call-to-action)">
              <Txt label="Heading" value={v.cta.heading} onChange={(x) => upd((d) => (d.cta.heading = x))} />
              <MediaPick label="Background image" id={v.cta.imageMediaId} c={c} onId={(id) => upd((d) => (d.cta.imageMediaId = id))} />
              <Wide><Txt label="Text" area rows={2} value={v.cta.body} onChange={(x) => upd((d) => (d.cta.body = x))} /></Wide>
              <Txt label="Button text" value={v.cta.buttonLabel} onChange={(x) => upd((d) => (d.cta.buttonLabel = x))} />
              <Txt label="Button link" value={v.cta.buttonUrl} onChange={(x) => upd((d) => (d.cta.buttonUrl = x))} />
            </Card>
          </>
        );
      }}
    </DocPage>
  );
}

// ---------------------------------------------------------------- About
export function AboutEditor() {
  return (
    <div>
      <DocPage settingKey="about" title="About Us" subtitle="Text in [square brackets] is placeholder wording – replace it with your real information. Do not publish facts you cannot verify."
        extra={<div className="mt-10"><h2 className="mb-1 text-xl font-semibold">Team members</h2><p className="mb-4 text-sm text-slate-500">Shown at the bottom of the About page. Add only real staff, with their consent.</p><ResourcePage embedded config={teamConfig} /></div>}>
        {(c) => {
          const { v, upd, errors } = c;
          return (
            <>
              <Card title="Page content">
                <Wide><MediaPick label="Page header photo" id={v.heroMediaId} c={c} onId={(id) => upd((d) => (d.heroMediaId = id))} /></Wide>
                <Wide><Txt label="Introduction" area rows={4} value={v.intro} onChange={(x) => upd((d) => (d.intro = x))} error={errors.intro} hint="Separate paragraphs with a blank line." /></Wide>
                <Wide><Txt label="Our story" area rows={6} value={v.story} onChange={(x) => upd((d) => (d.story = x))} /></Wide>
                <Wide><MediaPick label="Story image" id={v.storyImageMediaId} c={c} onId={(id) => upd((d) => (d.storyImageMediaId = id))} /></Wide>
                <Txt label="Mission" area rows={3} value={v.mission} onChange={(x) => upd((d) => (d.mission = x))} />
                <Txt label="Vision" area rows={3} value={v.vision} onChange={(x) => upd((d) => (d.vision = x))} />
                <Wide><Txt label="Travel philosophy" area rows={3} value={v.philosophy} onChange={(x) => upd((d) => (d.philosophy = x))} /></Wide>
                <Wide><Txt label="Team section introduction" area rows={2} value={v.teamIntro} onChange={(x) => upd((d) => (d.teamIntro = x))} /></Wide>
              </Card>
              <section className="a-card p-5 sm:p-6">
                <div className="flex items-center justify-between"><h2 className="text-lg font-semibold">Why choose us</h2><button className="a-btn-light" onClick={() => upd((d) => d.whyChoose.push({ title: '', text: '' }))}>+ Add point</button></div>
                <div className="mt-4 space-y-3">{v.whyChoose.map((it: any, i: number) => (
                  <div key={i} className="grid gap-3 rounded-xl border border-slate-200 p-3 sm:grid-cols-[1fr_2fr_auto]">
                    <input className="a-input" aria-label={`Point ${i + 1} title`} placeholder="Title" value={it.title} onChange={(e) => upd((d) => (d.whyChoose[i].title = e.target.value))} />
                    <input className="a-input" aria-label={`Point ${i + 1} text`} placeholder="Description" value={it.text} onChange={(e) => upd((d) => (d.whyChoose[i].text = e.target.value))} />
                    <Mover i={i} n={v.whyChoose.length} label={`point ${i + 1}`} move={(a, b) => upd((d) => swap(d.whyChoose, a, b))} remove={() => upd((d) => d.whyChoose.splice(i, 1))} />
                  </div>))}</div>
              </section>
            </>
          );
        }}
      </DocPage>
    </div>
  );
}

// ---------------------------------------------------------------- Contact
export function ContactEditor() {
  return (
    <DocPage settingKey="contact" title="Contact Information" subtitle="Shown on the Contact page, footer and in structured data. Fields in [square brackets] are placeholders – replace them with your real details. Empty fields are hidden.">
      {({ v, upd, errors }) => (
        <>
          <Card title="Office & phone">
            <Wide><Txt label="Office address" area rows={3} value={v.address} onChange={(x) => upd((d) => (d.address = x))} /></Wide>
            <Txt label="Telephone" value={v.phone} onChange={(x) => upd((d) => (d.phone = x))} />
            <Txt label="WhatsApp number" value={v.whatsapp} onChange={(x) => upd((d) => (d.whatsapp = x))} hint="International format, e.g. +975…" />
            <Txt label="Public email" type="email" value={v.email} onChange={(x) => upd((d) => (d.email = x))} error={errors.email} />
            <Txt label="Office hours" value={v.officeHours} onChange={(x) => upd((d) => (d.officeHours = x))} />
            <Wide><Txt label="Map location" value={v.mapQuery} onChange={(x) => upd((d) => (d.mapQuery = x))} hint="An address or place name that Google Maps can find. Leave empty to hide the map." /></Wide>
          </Card>
          <Card title="Social media" hint="Full web addresses (https://…). Empty fields are hidden.">
            {(['facebook', 'instagram', 'youtube', 'tripadvisor', 'x'] as const).map((k) => <Txt key={k} label={k === 'x' ? 'X (Twitter)' : k[0].toUpperCase() + k.slice(1)} value={v.social[k]} onChange={(x) => upd((d) => (d.social[k] = x))} placeholder="https://" />)}
          </Card>
        </>
      )}
    </DocPage>
  );
}

// ---------------------------------------------------------------- Website settings
export function SiteSettings() {
  const qc = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const demo = useQuery({ queryKey: ['demo-content'], queryFn: () => get<{ counts: Record<string, number> }>('/api/admin/demo-content'), staleTime: 0 });
  const total = demo.data ? Object.values(demo.data.counts).reduce((a, b) => a + b, 0) : 0;
  const removeDemo = async () => {
    if (!(await confirm({ title: 'Remove all sample content?', message: 'This deletes every destination, package, offer, article, gallery item and team member marked “Sample”, plus sample photos that are not used elsewhere. Content you created yourself is not touched. This cannot be undone.', confirmLabel: 'Remove sample content', danger: true }))) return;
    try { const r = await del<any>('/api/admin/demo-content'); toast.ok(`Sample content removed (${r.mediaRemoved} photos deleted).`); qc.invalidateQueries(); } catch (e) { toast.err(e); }
  };
  return (
    <DocPage settingKey="site" title="Website Settings" subtitle="Global settings. Only Super Admins can change these."
      extra={
        <section className="a-card mt-6 border-red-200 p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-slate-900">Sample content</h2>
          <p className="mt-1 text-sm text-slate-600">The site was installed with clearly labelled sample content so you can see how it looks. {demo.data ? (total ? `${total} sample items are still present.` : 'No sample content remains.') : ''}</p>
          <button className="a-btn-danger mt-4" disabled={!total} onClick={removeDemo}>Remove all sample content…</button>
        </section>
      }>
      {(c) => {
        const { v, upd } = c;
        return (
          <>
            <Card title="Identity">
              <Txt label="Site name" value={v.siteName} onChange={(x) => upd((d) => (d.siteName = x))} />
              <Txt label="Tagline" value={v.tagline} onChange={(x) => upd((d) => (d.tagline = x))} />
              <Txt label="Domain" value={v.domain} onChange={(x) => upd((d) => (d.domain = x))} placeholder="www.example.com" />
              <Txt label="Default currency" value={v.currency} onChange={(x) => upd((d) => (d.currency = x))} />
              <MediaPick label="Logo (optional)" id={v.logoMediaId} c={c} onId={(id) => upd((d) => (d.logoMediaId = id))} hint="Leave empty to use the text logo." />
              <Wide><Txt label="Footer blurb" area rows={2} value={v.footerBlurb} onChange={(x) => upd((d) => (d.footerBlurb = x))} /></Wide>
              <Wide><Txt label="Image licence note (footer)" value={v.licenceNote} onChange={(x) => upd((d) => (d.licenceNote = x))} hint="Shown in the footer – e.g. photo credits." /></Wide>
            </Card>
            <Card title="Privacy & analytics">
              <Wide><Toggle checked={v.analyticsEnabled} onChange={(x) => upd((d) => (d.analyticsEnabled = x))} label="Collect first-party visitor statistics" hint="Cookie-free page-view counting. No IP address is stored." /></Wide>
              <Wide><Toggle checked={v.consentBannerEnabled} onChange={(x) => upd((d) => (d.consentBannerEnabled = x))} label="Show the privacy notice banner" hint="Visitors who choose “No thanks” are not counted." /></Wide>
            </Card>
          </>
        );
      }}
    </DocPage>
  );
}

// ---------------------------------------------------------------- SEO
const PAGE_KEYS: [string, string][] = [['home', 'Home'], ['about', 'About Us'], ['destinations', 'Destinations'], ['packages', 'Tour Packages'], ['offers', 'Special Offers'], ['gallery', 'Gallery'], ['news', 'News & Updates'], ['contact', 'Contact Us']];
export function SeoSettings() {
  return (
    <DocPage settingKey="seo" title="SEO Settings" subtitle="Defaults for search engines and social sharing. Individual packages, destinations and articles can override these in their own SEO fields.">
      {(c) => {
        const { v, upd } = c;
        return (
          <>
            <Card title="Site-wide defaults">
              <Txt label="Title template" value={v.titleTemplate} onChange={(x) => upd((d) => (d.titleTemplate = x))} hint="Use %s where the page title goes, e.g. “%s | North Star Travel”." />
              <Txt label="Default page title" value={v.defaultTitle} onChange={(x) => upd((d) => (d.defaultTitle = x))} />
              <Wide><Txt label="Default meta description" area rows={2} value={v.defaultDescription} onChange={(x) => upd((d) => (d.defaultDescription = x))} hint="About 150–160 characters." /></Wide>
              <Wide><MediaPick label="Default social-sharing image (OG image)" id={v.ogImageMediaId} c={c} onId={(id) => upd((d) => (d.ogImageMediaId = id))} hint="Used when a page has no image. 1200×630 works best." /></Wide>
              <Wide><Txt label="Google Search Console verification code (optional)" value={v.googleSiteVerification} onChange={(x) => upd((d) => (d.googleSiteVerification = x))} /></Wide>
            </Card>
            <section className="a-card p-5 sm:p-6">
              <h2 className="text-lg font-semibold">Page-specific titles & descriptions</h2>
              <div className="mt-4 space-y-5">
                {PAGE_KEYS.map(([k, label]) => (
                  <div key={k} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <Field label={`${label} – title`}><input className="a-input" value={v.pages[k]?.title ?? ''} onChange={(e) => upd((d) => { d.pages[k] = { ...(d.pages[k] ?? { title: '', description: '' }), title: e.target.value }; })} /></Field>
                    <Field label={`${label} – description`}><input className="a-input" value={v.pages[k]?.description ?? ''} onChange={(e) => upd((d) => { d.pages[k] = { ...(d.pages[k] ?? { title: '', description: '' }), description: e.target.value }; })} /></Field>
                  </div>
                ))}
              </div>
            </section>
          </>
        );
      }}
    </DocPage>
  );
}
void StringList;
