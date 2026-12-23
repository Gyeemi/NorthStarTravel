import { useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { get } from '../lib/api';
import { usePageTitle, useSite } from '../lib/hooks';
import { EmptyState, ErrorState, Img, PageHero, Reveal, SampleTag, Spinner } from '../components/ui';
import { NewsCard, OfferCard } from '../components/cards';
import Lightbox, { fromGallery } from '../components/Lightbox';
import EnquiryForm from '../components/EnquiryForm';
import { dateLong, isPlaceholder, waLink } from '../lib/format';
import { NotFound, Query } from './Pages1';
import type { GalleryItemData, NewsCardData, OfferData } from '../lib/types';

export function Offers() {
  const q = useQuery({ queryKey: ['offers'], queryFn: () => get<{ items: OfferData[] }>('/api/public/offers') });
  usePageTitle('Special Offers');
  return (
    <>
      <PageHero eyebrow="Special offers" title="Exclusive travel offers" subtitle="Current promotions on selected journeys. Expired offers are removed automatically." image={q.data?.items[0]?.image} />
      <section className="py-16 sm:py-24">
        <div className="container-x">
          <Query q={q}>
            {({ items }) => items.length === 0 ? (
              <EmptyState title="No offers right now" text="New promotions will appear here as soon as they are published. Meanwhile, tell us about your plans and we’ll see what we can do." action={<Link to="/contact" className="btn-dark">Contact us</Link>} />
            ) : (
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">{items.map((o, i) => <Reveal key={o.id} delay={(i % 3) * 80}><OfferCard o={o} /></Reveal>)}</div>
            )}
          </Query>
        </div>
      </section>
    </>
  );
}

export function Gallery() {
  const q = useQuery({ queryKey: ['gallery'], queryFn: () => get<{ items: GalleryItemData[]; categories: string[] }>('/api/public/gallery') });
  const [cat, setCat] = useState('All');
  const [type, setType] = useState<'all' | 'photo' | 'video'>('all');
  const [lb, setLb] = useState<number | null>(null);
  usePageTitle('Gallery');
  const items = useMemo(() => (q.data?.items ?? []).filter((g) => (cat === 'All' || g.category === cat) && (type === 'all' || g.type === type)), [q.data, cat, type]);
  const pill = (active: boolean) => `rounded-full px-4 py-2 text-sm font-semibold transition ${active ? 'bg-midnight text-white' : 'bg-white text-midnight hover:bg-himalaya-100'}`;
  return (
    <>
      <PageHero eyebrow="Gallery" title="Bhutan through our lens" subtitle="Photographs and films from the valleys, monasteries and festivals of Bhutan." image={q.data?.items.find((g) => g.type === 'photo')?.media} />
      <section className="py-14 sm:py-20">
        <div className="container-x">
          <Query q={q}>
            {(d) => (
              <>
                <div className="mb-10 space-y-4">
                  <div className="flex flex-wrap gap-2" role="group" aria-label="Media type">
                    {(['all', 'photo', 'video'] as const).map((t) => <button key={t} className={pill(type === t)} onClick={() => setType(t)}>{t === 'all' ? 'Photos & videos' : t === 'photo' ? 'Photos' : 'Videos'}</button>)}
                  </div>
                  <div className="flex flex-wrap gap-2" role="group" aria-label="Category">
                    {['All', ...d.categories].map((c) => <button key={c} className={pill(cat === c)} onClick={() => setCat(c)}>{c}</button>)}
                  </div>
                </div>
                {items.length === 0 ? <EmptyState title="Nothing in this category yet" text="Try another category or filter." /> : (
                  <div className="columns-1 gap-4 sm:columns-2 lg:columns-3 [&>*]:mb-4">
                    {items.map((g) => (
                      <button key={g.id} onClick={() => setLb(items.indexOf(g))} className="group relative block w-full break-inside-avoid overflow-hidden rounded-xl bg-midnight text-left" aria-label={`${g.type === 'video' ? 'Play' : 'View'} ${g.title}`}>
                        <Img media={g.type === 'video' ? g.poster ?? g.media : g.media} alt={g.title} sizes="(min-width:1024px) 33vw, (min-width:640px) 50vw, 100vw" className="aspect-auto h-auto w-full transition duration-[1200ms] group-hover:scale-105" />
                        <span className="absolute inset-0 bg-gradient-to-t from-midnight/80 via-transparent to-transparent opacity-80 transition group-hover:opacity-100" />
                        {g.type === 'video' && <span className="absolute left-1/2 top-1/2 grid h-16 w-16 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-midnight shadow-lg"><svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg></span>}
                        <span className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 p-4 text-white"><span><span className="block text-[11px] uppercase tracking-widest text-gold">{g.category}</span><span className="font-serif text-lg leading-tight">{g.title}</span></span><SampleTag show={g.isDemo} /></span>
                      </button>
                    ))}
                  </div>
                )}
                {lb !== null && <Lightbox items={items.map(fromGallery)} index={lb} onClose={() => setLb(null)} onIndex={setLb} />}
              </>
            )}
          </Query>
        </div>
      </section>
    </>
  );
}

export function News() {
  const [page, setPage] = useState(1);
  const q = useQuery({ queryKey: ['news', page], queryFn: () => get<{ items: NewsCardData[]; total: number; pageSize: number }>(`/api/public/news?page=${page}`), placeholderData: (p) => p });
  usePageTitle('News & Updates');
  return (
    <>
      <PageHero eyebrow="News & updates" title="Travel news from Bhutan" subtitle="Announcements, seasonal guides and updates from North Star Travel." image={q.data?.items[0]?.cover} />
      <section className="py-16 sm:py-24">
        <div className="container-x">
          <Query q={q}>
            {({ items, total, pageSize }) => items.length === 0 ? <EmptyState title="No news published yet" text="Articles published in the admin panel will appear here." /> : (
              <>
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">{items.map((n) => <NewsCard key={n.id} n={n} />)}</div>
                {total > pageSize && (
                  <div className="mt-12 flex items-center justify-center gap-4">
                    <button className="btn-ghost-dark" disabled={page === 1} onClick={() => setPage(page - 1)}>← Newer</button>
                    <span className="text-sm text-charcoal/60">Page {page} of {Math.ceil(total / pageSize)}</span>
                    <button className="btn-ghost-dark" disabled={page * pageSize >= total} onClick={() => setPage(page + 1)}>Older →</button>
                  </div>
                )}
              </>
            )}
          </Query>
        </div>
      </section>
    </>
  );
}

export function NewsDetail() {
  const { slug } = useParams();
  const q = useQuery({ queryKey: ['news-item', slug], queryFn: () => get<any>(`/api/public/news/${slug}`), retry: false });
  usePageTitle(q.data?.item.title);
  if (q.error) return <NotFound what="article" />;
  return (
    <>
      <PageHero eyebrow={q.data ? dateLong(q.data.item.publishedAt) : ''} title={q.data?.item.title ?? 'Loading…'} image={q.data?.item.cover} />
      <Query q={q}>
        {({ item, more }) => (
          <section className="py-14 sm:py-20">
            <article className="container-x max-w-3xl">
              {item.excerpt && <p className="mb-8 font-serif text-2xl leading-9 text-himalaya">{item.excerpt}</p>}
              <SampleTag show={item.isDemo} />
              {/* bodyHtml is sanitised on the server (sanitize-html allow-list) before it is stored */}
              <div className="prose-nst" dangerouslySetInnerHTML={{ __html: item.bodyHtml }} />
              {item.embedUrl && <div className="mt-10 aspect-video overflow-hidden rounded-2xl bg-black"><iframe src={item.embedUrl} title="Embedded video" className="h-full w-full" loading="lazy" allow="encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" /></div>}
              <div className="mt-14 border-t border-midnight/10 pt-8"><Link to="/news" className="font-semibold text-himalaya">← Back to all news</Link></div>
            </article>
            {more.length > 0 && <div className="container-x mt-20"><h2 className="h-section mb-8">More from the journal</h2><div className="grid grid-cols-1 gap-6 md:grid-cols-3">{more.map((n: NewsCardData) => <NewsCard key={n.id} n={n} />)}</div></div>}
          </section>
        )}
      </Query>
    </>
  );
}

export function Contact() {
  const { data } = useSite();
  const [sp] = useSearchParams();
  usePageTitle('Contact Us');
  const c = data?.contact;
  const mapSrc = c?.mapQuery ? `https://www.google.com/maps?q=${encodeURIComponent(c.mapQuery)}&output=embed` : '';
  const Item = ({ label, value, href }: { label: string; value?: string; href?: string }) =>
    value ? (
      <div>
        <p className="eyebrow">{label}</p>
        {isPlaceholder(value) ? <p className="mt-1 italic text-charcoal/45">{value.replace(/[[\]]/g, '')}</p> : href ? <a className="mt-1 block text-lg text-midnight hover:text-gold-600" href={href}>{value}</a> : <p className="mt-1 whitespace-pre-line text-lg text-midnight">{value}</p>}
      </div>
    ) : null;
  const message = sp.get('message') || (sp.get('offer') ? `I'm interested in the offer: ${sp.get('offer')}. ` : '');
  return (
    <>
      <PageHero eyebrow="Contact us" title="Plan your journey with us" subtitle="Tell us what you imagine – we’ll help shape the rest." />
      <section className="py-14 sm:py-20">
        <div className="container-x grid grid-cols-1 gap-12 lg:grid-cols-12">
          <div className="lg:col-span-7"><EnquiryForm initialPackage={sp.get('package') ?? ''} initialMessage={message} /></div>
          <aside className="space-y-7 lg:col-span-5">
            <Item label="Office address" value={c?.address} />
            <Item label="Telephone" value={c?.phone} href={c && !isPlaceholder(c.phone) ? `tel:${c.phone.replace(/\s/g, '')}` : undefined} />
            {c?.whatsapp && <div><p className="eyebrow">WhatsApp</p><a className="btn-dark mt-2 !bg-[#1f7a4d] hover:!bg-[#17623d]" href={waLink(c.whatsapp)} target="_blank" rel="noopener noreferrer">Chat on WhatsApp · {c.whatsapp}</a></div>}
            <Item label="Email" value={c?.email} href={c?.email ? `mailto:${c.email}` : undefined} />
            <Item label="Office hours" value={c?.officeHours} />
            {c && Object.values(c.social).some(Boolean) && (
              <div><p className="eyebrow">Follow us</p><ul className="mt-2 flex flex-wrap gap-2">{Object.entries(c.social).filter(([, v]) => v).map(([k, v]) => <li key={k}><a href={v} target="_blank" rel="noopener noreferrer" className="rounded-full border border-midnight/20 px-4 py-1.5 text-sm capitalize hover:bg-midnight hover:text-white">{k === 'x' ? 'X' : k}</a></li>)}</ul></div>
            )}
            {mapSrc && <iframe title="Map showing our location" src={mapSrc} loading="lazy" referrerPolicy="no-referrer-when-downgrade" className="h-72 w-full rounded-2xl border-0 shadow-card" />}
          </aside>
        </div>
      </section>
    </>
  );
}
void ErrorState; void Spinner; void Img;
