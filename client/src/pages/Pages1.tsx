import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { get, qs } from '../lib/api';
import { usePageTitle, useSite } from '../lib/hooks';
import { EmptyState, ErrorState, Img, PageHero, Reveal, SampleTag, SectionHeading, Spinner } from '../components/ui';
import { DestinationCard, PackageCard } from '../components/cards';
import type { DestinationCardData, MediaView, PackageCardData } from '../lib/types';
import { isPlaceholder, money } from '../lib/format';
import { useState } from 'react';
import Lightbox from '../components/Lightbox';

function Query<T>({ q, children }: { q: { data?: T; error: unknown; isLoading: boolean; refetch: () => void }; children: (d: T) => JSX.Element }) {
  if (q.isLoading) return <Spinner />;
  if (q.error || !q.data) return <ErrorState message={(q.error as Error)?.message ?? 'Unknown error'} onRetry={q.refetch} />;
  return children(q.data);
}
export { Query };

// ------------------------------------------------------------------ About
export function About() {
  const q = useQuery({ queryKey: ['about'], queryFn: () => get<any>('/api/public/about') });
  usePageTitle('About Us');
  return (
    <>
      <PageHero eyebrow="About us" title="Travel designed around Bhutan" image={q.data?.about.hero} />
      <Query q={q}>
        {({ about, team }) => {
          const ph = (s: string) => (isPlaceholder(s) ? <span className="italic text-charcoal/45">{s.replace(/[[\]]/g, '')}</span> : s);
          const para = (s: string) => s.split(/\n\n+/).map((t, i) => <p key={i}>{ph(t)}</p>);
          return (
            <>
              <section className="py-20 sm:py-24">
                <div className="container-x grid grid-cols-1 gap-12 lg:grid-cols-12">
                  <Reveal className="lg:col-span-5"><p className="eyebrow mb-3">Introduction</p><h2 className="h-section">Welcome to North Star Travel</h2></Reveal>
                  <Reveal className="space-y-4 text-lg leading-8 text-charcoal/80 lg:col-span-7" delay={100}>{para(about.intro)}</Reveal>
                </div>
              </section>
              <section className="bg-warm-200 py-20 sm:py-24">
                <div className="container-x grid items-center gap-12 lg:grid-cols-2 lg:gap-20">
                  <Reveal><Img media={about.storyImage} sizes="(min-width:1024px) 50vw, 100vw" className="aspect-[4/3] w-full rounded-2xl shadow-card" /></Reveal>
                  <Reveal delay={100}><p className="eyebrow mb-3">Our story</p><h2 className="h-section">How we began</h2><div className="mt-6 space-y-4 text-lg leading-8 text-charcoal/80">{para(about.story)}</div></Reveal>
                </div>
              </section>
              <section className="py-20 sm:py-24">
                <div className="container-x grid grid-cols-1 gap-6 md:grid-cols-2">
                  {[['Our mission', about.mission], ['Our vision', about.vision]].map(([t, b]) => (
                    <Reveal key={t} className="rounded-2xl border border-midnight/10 bg-white p-10 shadow-card"><p className="eyebrow mb-3">{t}</p><div className="space-y-3 font-serif text-2xl leading-9 text-midnight">{para(b)}</div></Reveal>
                  ))}
                </div>
              </section>
              {about.whyChoose.length > 0 && (
                <section className="bg-midnight py-20 text-white sm:py-24">
                  <div className="container-x">
                    <SectionHeading eyebrow="Why choose us" title="Why choose North Star Travel?" light />
                    <div className="grid gap-px overflow-hidden rounded-2xl bg-white/10 md:grid-cols-3">
                      {about.whyChoose.map((w: any, i: number) => <div key={i} className="bg-midnight p-8"><h3 className="font-serif text-2xl !text-white">{w.title}</h3><p className="mt-3 text-sm leading-7 text-white/70">{ph(w.text)}</p></div>)}
                    </div>
                  </div>
                </section>
              )}
              <section className="py-20 sm:py-24">
                <div className="container-x max-w-4xl text-center"><p className="eyebrow mb-3">Our travel philosophy</p><div className="space-y-4 font-serif text-3xl leading-[1.35] text-midnight">{para(about.philosophy)}</div></div>
              </section>
              {team.length > 0 && (
                <section className="bg-warm-200 py-20 sm:py-24">
                  <div className="container-x">
                    <SectionHeading eyebrow="The team" title="Meet our professionals" subtitle={about.teamIntro} />
                    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                      {team.map((m: any) => (
                        <Reveal key={m.id} className="overflow-hidden rounded-2xl bg-white shadow-card">
                          <div className="relative aspect-[4/3] bg-himalaya-100">{m.photo ? <Img media={m.photo} alt={m.name} sizes="(min-width:1024px) 33vw, 100vw" className="h-full w-full" /> : <div className="grid h-full place-items-center font-serif text-6xl text-himalaya/40">{m.name.slice(0, 1)}</div>}<div className="absolute right-3 top-3"><SampleTag show={m.isDemo} /></div></div>
                          <div className="p-6"><h3 className="font-serif text-2xl">{m.name}</h3><p className="text-sm font-semibold text-himalaya">{m.roleTitle}</p><p className="mt-3 text-sm text-charcoal/70">{ph(m.bio)}</p></div>
                        </Reveal>
                      ))}
                    </div>
                  </div>
                </section>
              )}
            </>
          );
        }}
      </Query>
    </>
  );
}

// ------------------------------------------------------------------ Destinations
export function Destinations() {
  const q = useQuery({ queryKey: ['destinations'], queryFn: () => get<{ items: DestinationCardData[] }>('/api/public/destinations') });
  usePageTitle('Destinations in Bhutan');
  return (
    <>
      <PageHero eyebrow="Destinations" title="Valleys, dzongs and high passes" subtitle="Ten places that shape every journey through the Himalayan Kingdom." image={q.data?.items[0]?.cover} />
      <section className="py-16 sm:py-24">
        <div className="container-x">
          <Query q={q}>
            {({ items }) =>
              items.length === 0 ? <EmptyState title="No destinations yet" text="Destinations added in the admin panel will appear here." /> : (
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">{items.map((d, i) => <Reveal key={d.id} delay={(i % 3) * 80}><DestinationCard d={d} /></Reveal>)}</div>
              )
            }
          </Query>
        </div>
      </section>
    </>
  );
}

export function DestinationDetail() {
  const { slug } = useParams();
  const q = useQuery({ queryKey: ['destination', slug], queryFn: () => get<any>(`/api/public/destinations/${slug}`), retry: false });
  usePageTitle(q.data?.item.name);
  if (q.error) return <NotFound what="destination" />;
  return (
    <>
      <PageHero eyebrow={q.data?.item.altitude ? `Altitude ${q.data.item.altitude}` : 'Destination'} title={q.data?.item.name ?? 'Loading…'} subtitle={q.data?.item.tagline} image={q.data?.item.cover} />
      <Query q={q}>
        {({ item, packages, others }) => (
          <>
            <section className="py-16 sm:py-24">
              <div className="container-x grid grid-cols-1 gap-12 lg:grid-cols-12">
                <div className="lg:col-span-7">
                  <p className="eyebrow mb-3">Introduction</p>
                  <div className="prose-nst whitespace-pre-line">{item.intro}</div>
                  {item.experiences.length > 0 && (
                    <>
                      <h2 className="h-section mb-6 mt-14">Things to experience</h2>
                      <ul className="space-y-4">{item.experiences.map((e: string, i: number) => <li key={i} className="flex gap-4"><span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-gold" /><span className="text-lg text-charcoal/85">{e}</span></li>)}</ul>
                    </>
                  )}
                </div>
                <aside className="lg:col-span-4 lg:col-start-9">
                  <div className="sticky top-28 rounded-2xl bg-midnight p-8 text-white">
                    <p className="eyebrow !text-gold">Best time to visit</p>
                    <p className="mt-3 font-serif text-2xl leading-snug">{item.bestTime || 'Ask us for the best season for your interests.'}</p>
                    {item.altitude && <p className="mt-4 text-sm text-white/70">Altitude: {item.altitude}</p>}
                    <Link to={`/contact?message=${encodeURIComponent(`I'd like to visit ${item.name}. `)}`} className="btn-gold mt-7 w-full">Enquire about {item.name}</Link>
                  </div>
                </aside>
              </div>
            </section>
            <section className="bg-warm-200 py-16 sm:py-24">
              <div className="container-x">
                <SectionHeading eyebrow="Related journeys" title={`Tour packages in ${item.name}`} />
                {packages.length ? <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">{packages.map((p: PackageCardData) => <PackageCard key={p.id} p={p} />)}</div> : <EmptyState title="No packages for this destination yet" text="We can still design a journey for you." action={<Link to="/contact" className="btn-dark">Plan a custom trip</Link>} />}
              </div>
            </section>
            {others.length > 0 && (
              <section className="py-16 sm:py-24"><div className="container-x"><SectionHeading eyebrow="Keep exploring" title="More destinations" action={{ to: '/destinations', label: 'All destinations' }} /><div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">{others.map((d: DestinationCardData) => <DestinationCard key={d.id} d={d} />)}</div></div></section>
            )}
          </>
        )}
      </Query>
    </>
  );
}

// ------------------------------------------------------------------ Packages
const selectCls = 'w-full rounded-full border border-midnight/15 bg-white px-5 py-3 text-sm font-medium text-midnight focus:border-himalaya focus:outline-none focus:ring-2 focus:ring-himalaya/25 sm:w-auto';
const DUR_LABEL: Record<string, string> = { '1-4': '1–4 days', '5-7': '5–7 days', '8-10': '8–10 days', '11+': '11+ days' };

export function Packages() {
  const [sp, setSp] = useSearchParams();
  const f = { destination: sp.get('destination') ?? '', category: sp.get('category') ?? '', duration: sp.get('duration') ?? '' };
  const q = useQuery({ queryKey: ['packages', f], queryFn: () => get<any>('/api/public/packages' + qs(f)), placeholderData: (p) => p });
  usePageTitle('Bhutan Tour Packages');
  const set = (k: string, v: string) => {
    const n = new URLSearchParams(sp);
    v ? n.set(k, v) : n.delete(k);
    setSp(n, { replace: true });
  };
  const active = Object.values(f).some(Boolean);
  return (
    <>
      <PageHero eyebrow="Tour packages" title="Journeys through the Dragon Kingdom" subtitle="Cultural journeys, treks, festivals and honeymoons – or let us tailor something new." image={q.data?.items[0]?.cover} />
      <section className="py-14 sm:py-20">
        <div className="container-x">
          <div className="mb-10 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center" role="group" aria-label="Filter tour packages">
            <select aria-label="Destination" className={selectCls} value={f.destination} onChange={(e) => set('destination', e.target.value)}>
              <option value="">All destinations</option>
              {q.data?.filters.destinations.map((d: any) => <option key={d.slug} value={d.slug}>{d.name}</option>)}
            </select>
            <select aria-label="Category" className={selectCls} value={f.category} onChange={(e) => set('category', e.target.value)}>
              <option value="">All categories</option>
              {q.data?.filters.categories.map((c: string) => <option key={c}>{c}</option>)}
            </select>
            <select aria-label="Duration" className={selectCls} value={f.duration} onChange={(e) => set('duration', e.target.value)}>
              <option value="">Any duration</option>
              {q.data?.filters.durations.map((d: string) => <option key={d} value={d}>{DUR_LABEL[d] ?? d}</option>)}
            </select>
            {active && <button className="text-sm font-semibold text-himalaya underline underline-offset-4" onClick={() => setSp({}, { replace: true })}>Clear filters</button>}
            {q.data && <p className="text-sm text-charcoal/60 sm:ml-auto" aria-live="polite">{q.data.items.length} {q.data.items.length === 1 ? 'package' : 'packages'}</p>}
          </div>
          <Query q={q}>
            {({ items }: any) =>
              items.length === 0 ? (
                <EmptyState title={active ? 'No packages match these filters' : 'No tour packages published yet'} text={active ? 'Try removing a filter – or tell us what you have in mind and we will design it.' : 'Packages published in the admin panel appear here automatically.'} action={<Link to="/contact" className="btn-dark">Request a custom journey</Link>} />
              ) : (
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">{items.map((p: PackageCardData) => <PackageCard key={p.id} p={p} />)}</div>
              )
            }
          </Query>
        </div>
      </section>
    </>
  );
}

export function PackageDetail() {
  const { slug } = useParams();
  const q = useQuery({ queryKey: ['package', slug], queryFn: () => get<any>(`/api/public/packages/${slug}`), retry: false });
  const [lb, setLb] = useState<number | null>(null);
  const { data: site } = useSite();
  usePageTitle(q.data?.item.seoTitle || q.data?.item.title);
  if (q.error) return <NotFound what="tour package" />;
  const d = q.data;
  return (
    <>
      <PageHero eyebrow={d ? `${d.item.category} · ${d.item.durationDays} days` : ''} title={d?.item.title ?? 'Loading…'} subtitle={d?.item.summary} image={d?.item.cover} />
      <Query q={q}>
        {({ item, offers, related }) => {
          const all: MediaView[] = item.gallery;
          return (
            <>
              <section className="py-14 sm:py-20">
                <div className="container-x grid grid-cols-1 gap-12 lg:grid-cols-12">
                  <div className="min-w-0 lg:col-span-8">
                    <div className="mb-10 flex flex-wrap gap-3 text-sm">
                      {item.destination && <Link to={`/destinations/${item.destination.slug}`} className="rounded-full bg-himalaya-100 px-4 py-1.5 font-semibold text-himalaya">{item.destination.name}</Link>}
                      <span className="rounded-full bg-gold/20 px-4 py-1.5 font-semibold text-gold-600">{item.category}</span>
                      <span className="rounded-full bg-warm-300 px-4 py-1.5 font-semibold text-charcoal/70">{item.durationDays} days</span>
                      <SampleTag show={item.isDemo} />
                    </div>
                    {item.description && <div className="prose-nst whitespace-pre-line [&_strong]:text-midnight">{item.description.replace(/\*\*(.+?)\*\*/g, '$1')}</div>}
                    {all.length > 0 && (
                      <div className="mt-12 grid grid-cols-2 gap-3 sm:grid-cols-3">
                        {all.map((m, i) => (
                          <button key={m.id} onClick={() => setLb(i)} className="group overflow-hidden rounded-xl" aria-label={`Open photo ${i + 1}`}>
                            <Img media={m} alt={item.title} sizes="(min-width:1024px) 22vw, 50vw" className="aspect-[4/3] w-full transition duration-700 group-hover:scale-105" />
                          </button>
                        ))}
                      </div>
                    )}
                    {item.itinerary.length > 0 && (
                      <div className="mt-16">
                        <h2 className="h-section mb-8">Itinerary</h2>
                        <ol className="relative space-y-8 border-l border-gold/50 pl-8">
                          {item.itinerary.map((day: any) => (
                            <li key={day.day} className="relative">
                              <span className="absolute -left-[2.9rem] grid h-9 w-9 place-items-center rounded-full bg-midnight text-sm font-semibold text-gold">{day.day}</span>
                              <h3 className="font-serif text-2xl">{day.title}</h3>
                              <p className="mt-1 leading-7 text-charcoal/75">{day.description}</p>
                            </li>
                          ))}
                        </ol>
                      </div>
                    )}
                    {(item.included.length > 0 || item.excluded.length > 0) && (
                      <div className="mt-16 grid grid-cols-1 gap-6 sm:grid-cols-2">
                        {[['Included', item.included, '✓', 'text-himalaya'], ['Not included', item.excluded, '–', 'text-charcoal/40']].map(([t, list, mark, cls]: any) => list.length > 0 && (
                          <div key={t} className="rounded-2xl bg-white p-7 shadow-card"><h3 className="font-serif text-2xl">{t}</h3><ul className="mt-4 space-y-2.5 text-sm">{list.map((x: string, i: number) => <li key={i} className="flex gap-3"><span className={`font-bold ${cls}`}>{mark}</span><span>{x}</span></li>)}</ul></div>
                        ))}
                      </div>
                    )}
                    {item.travelInfo && <div className="mt-12 rounded-2xl border border-gold/40 bg-gold-100/50 p-7"><h3 className="font-serif text-2xl">Travel information</h3><p className="mt-3 whitespace-pre-line leading-7 text-charcoal/80">{item.travelInfo}</p></div>}
                  </div>
                  <aside className="lg:col-span-4">
                    <div className="sticky top-28 space-y-5">
                      <div className="rounded-2xl bg-midnight p-8 text-white">
                        <p className="eyebrow !text-gold">{item.priceOnRequest ? 'Pricing' : 'From'}</p>
                        <p className="mt-2 font-serif text-4xl">{item.priceOnRequest ? 'Price on Request' : money(item.price, item.currency)}</p>
                        {item.priceNote && <p className="mt-1 text-sm text-white/60">{item.priceNote}</p>}
                        <Link to={`/contact?package=${item.slug}`} className="btn-gold mt-7 w-full">Enquire about this tour</Link>
                        {site && !isPlaceholder(site.contact.phone) && site.contact.phone && <a href={`tel:${site.contact.phone.replace(/\s/g, '')}`} className="mt-3 block text-center text-sm text-white/70 hover:text-gold">or call {site.contact.phone}</a>}
                      </div>
                      {offers.map((o: any) => <div key={o.id} className="rounded-2xl border border-gold bg-gold-100/60 p-6"><p className="eyebrow">Special offer</p><p className="mt-1 font-serif text-xl">{o.title}</p><p className="text-sm text-charcoal/70">{o.discountText}</p></div>)}
                    </div>
                  </aside>
                </div>
              </section>
              {related.length > 0 && <section className="bg-warm-200 py-16 sm:py-24"><div className="container-x"><SectionHeading eyebrow="You may also like" title="Related journeys" /><div className="grid grid-cols-1 gap-6 md:grid-cols-3">{related.map((p: PackageCardData) => <PackageCard key={p.id} p={p} />)}</div></div></section>}
              {lb !== null && <Lightbox items={all.map((m) => ({ type: 'photo' as const, media: m, title: item.title }))} index={lb} onClose={() => setLb(null)} onIndex={setLb} />}
            </>
          );
        }}
      </Query>
    </>
  );
}

export function NotFound({ what = 'page' }: { what?: string }) {
  usePageTitle('Page not found');
  return (
    <section className="grid min-h-[70vh] place-items-center bg-midnight px-6 pt-24 text-center text-white">
      <div>
        <p className="eyebrow !text-gold">404</p>
        <h1 className="mt-3 font-serif text-5xl !text-white">We can’t find that {what}</h1>
        <p className="mx-auto mt-4 max-w-md text-white/70">It may have been unpublished or moved. Let’s get you back on the trail.</p>
        <div className="mt-8 flex justify-center gap-4"><Link to="/" className="btn-gold">Home</Link><Link to="/packages" className="btn-ghost-light">Tour packages</Link></div>
      </div>
    </section>
  );
}
