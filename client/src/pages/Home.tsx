import { ReactNode, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { get } from '../lib/api';
import Hero from '../components/Hero';
import { DestinationCard, NewsCard, OfferCard, PackageCard } from '../components/cards';
import { ErrorState, Img, Reveal, SectionHeading, Spinner } from '../components/ui';
import Lightbox, { fromGallery } from '../components/Lightbox';
import { usePageTitle } from '../lib/hooks';
import type { DestinationCardData, GalleryItemData, MediaView, NewsCardData, OfferData, PackageCardData } from '../lib/types';

interface HomeData {
  hero: { slides: any[]; intervalSeconds: number };
  sections: { key: string; visible: boolean; title: string; subtitle: string }[];
  welcome: { heading: string; body: string; image: MediaView | null };
  why: { items: { title: string; text: string }[] };
  banner: { text: string; linkLabel: string; linkUrl: string; image: MediaView | null } | null;
  cta: { heading: string; body: string; buttonLabel: string; buttonUrl: string; image: MediaView | null };
  packages: PackageCardData[];
  destinations: DestinationCardData[];
  offers: OfferData[];
  news: NewsCardData[];
  gallery: GalleryItemData[];
  testimonials: { id: number; guestName: string; country: string; quote: string; rating: number | null; photo: MediaView | null }[];
}

export default function Home() {
  const { data, error, isLoading, refetch } = useQuery({ queryKey: ['home'], queryFn: () => get<HomeData>('/api/public/home') });
  const [lb, setLb] = useState<number | null>(null);
  usePageTitle(undefined);
  if (isLoading) return <div className="min-h-screen bg-midnight pt-40"><Spinner label="Preparing your journey…" /></div>;
  if (error || !data) return <div className="pt-32"><ErrorState message={(error as Error)?.message ?? 'Unknown error'} onRetry={refetch} /></div>;

  const photos = data.gallery.filter((g) => g.type === 'photo');
  const sections: Record<string, (s: { title: string; subtitle: string }) => ReactNode> = {
    welcome: (s) => (
      <section className="py-20 sm:py-28">
        <div className="container-x grid items-center gap-12 lg:grid-cols-12 lg:gap-20">
          <Reveal className="lg:col-span-6">
            <p className="eyebrow mb-4">{s.title}</p>
            <h2 className="h-section">{data.welcome.heading}</h2>
            <div className="mt-6 space-y-4 text-lg leading-8 text-charcoal/75">{data.welcome.body.split(/\n\n+/).map((p, i) => <p key={i}>{p}</p>)}</div>
            <Link to="/about" className="btn-dark mt-8">About North Star Travel</Link>
          </Reveal>
          <Reveal className="lg:col-span-6" delay={150}>
            <div className="relative">
              <div className="absolute -bottom-5 -left-5 hidden h-full w-full rounded-2xl border border-gold/60 sm:block" />
              <Img media={data.welcome.image} sizes="(min-width:1024px) 50vw, 100vw" className="relative aspect-[5/4] w-full rounded-2xl shadow-card" />
            </div>
          </Reveal>
        </div>
      </section>
    ),
    why: (s) =>
      data.why.items.length === 0 ? null : (
        <section className="bg-midnight py-20 text-white sm:py-28">
          <div className="container-x">
            <SectionHeading eyebrow="North Star difference" title={s.title} subtitle={s.subtitle} light />
            <div className="grid gap-px overflow-hidden rounded-2xl bg-white/10 sm:grid-cols-2 lg:grid-cols-4">
              {data.why.items.map((w, i) => (
                <Reveal key={i} delay={i * 80} className="bg-midnight p-8 lg:p-10">
                  <span className="font-serif text-5xl text-gold/80">{String(i + 1).padStart(2, '0')}</span>
                  <h3 className="mt-5 font-serif text-2xl !text-white">{w.title}</h3>
                  <p className="mt-3 text-sm leading-7 text-white/70">{w.text}</p>
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      ),
    destinations: (s) =>
      data.destinations.length === 0 ? null : (
        <section className="py-20 sm:py-28">
          <div className="container-x">
            <SectionHeading eyebrow="Where to" title={s.title} subtitle={s.subtitle} action={{ to: '/destinations', label: 'All destinations' }} />
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {data.destinations.slice(0, 6).map((d, i) => <Reveal key={d.id} delay={(i % 3) * 90}><DestinationCard d={d} tall={i % 3 === 1} /></Reveal>)}
            </div>
          </div>
        </section>
      ),
    packages: (s) =>
      data.packages.length === 0 ? null : (
        <section className="bg-warm-200 py-20 sm:py-28">
          <div className="container-x">
            <SectionHeading eyebrow="Journeys" title={s.title} subtitle={s.subtitle} action={{ to: '/packages', label: 'All tour packages' }} />
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {data.packages.slice(0, 6).map((p, i) => <Reveal key={p.id} delay={(i % 3) * 90}><PackageCard p={p} /></Reveal>)}
            </div>
          </div>
        </section>
      ),
    offers: (s) =>
      data.offers.length === 0 ? null : (
        <section className="relative overflow-hidden bg-himalaya py-20 sm:py-28">
          <div className="container-x relative">
            <SectionHeading eyebrow="Limited time" title={s.title} subtitle={s.subtitle} light action={{ to: '/offers', label: 'All offers' }} />
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {data.offers.map((o, i) => <Reveal key={o.id} delay={i * 90}><OfferCard o={o} dark /></Reveal>)}
            </div>
          </div>
        </section>
      ),
    gallery: (s) =>
      photos.length < 3 ? null : (
        <section className="py-20 sm:py-28">
          <div className="container-x">
            <SectionHeading eyebrow="Gallery" title={s.title} subtitle={s.subtitle} action={{ to: '/gallery', label: 'Open full gallery' }} />
            <div className="grid auto-rows-[140px] grid-cols-2 gap-3 sm:auto-rows-[180px] md:grid-cols-4">
              {photos.slice(0, 7).map((g, i) => (
                <button key={g.id} onClick={() => setLb(data.gallery.indexOf(g))} className={`group relative overflow-hidden rounded-xl ${i === 0 ? 'col-span-2 row-span-2' : ''} ${i === 3 ? 'md:col-span-2' : ''}`} aria-label={`View ${g.title}`}>
                  <Img media={g.media} alt={g.title} sizes={i === 0 ? '50vw' : '25vw'} className="h-full w-full transition duration-[1200ms] group-hover:scale-105" />
                  <span className="absolute inset-0 bg-midnight/0 transition group-hover:bg-midnight/25" />
                </button>
              ))}
            </div>
          </div>
        </section>
      ),
    news: (s) =>
      data.news.length === 0 ? null : (
        <section className="bg-warm-200 py-20 sm:py-28">
          <div className="container-x">
            <SectionHeading eyebrow="Journal" title={s.title} subtitle={s.subtitle} action={{ to: '/news', label: 'All news' }} />
            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              {data.news.map((n, i) => <Reveal key={n.id} delay={i * 90}><NewsCard n={n} /></Reveal>)}
            </div>
          </div>
        </section>
      ),
    testimonials: (s) =>
      data.testimonials.length === 0 ? null : (
        <section className="py-20 sm:py-28">
          <div className="container-x">
            <SectionHeading eyebrow="Guest stories" title={s.title} subtitle={s.subtitle} align="center" />
            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              {data.testimonials.map((t) => (
                <figure key={t.id} className="rounded-2xl bg-white p-8 shadow-card">
                  {t.rating && <p className="text-gold" aria-label={`${t.rating} out of 5`}>{'★'.repeat(t.rating)}<span className="text-warm-300">{'★'.repeat(5 - t.rating)}</span></p>}
                  <blockquote className="mt-4 font-serif text-xl leading-8 text-midnight">“{t.quote}”</blockquote>
                  <figcaption className="mt-5 text-sm font-semibold text-himalaya">{t.guestName}{t.country && <span className="font-normal text-charcoal/60"> · {t.country}</span>}</figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>
      ),
    cta: (s) => (
      <section className="relative isolate overflow-hidden bg-midnight py-24 text-center text-white sm:py-32">
        {data.cta.image && <Img media={data.cta.image} sizes="100vw" className="absolute inset-0 -z-20 h-full w-full" />}
        <div className="absolute inset-0 -z-10 bg-midnight/70" />
        <div className="container-x max-w-3xl">
          <p className="eyebrow mb-4 !text-gold">{s.title}</p>
          <h2 className="h-section !text-white">{data.cta.heading}</h2>
          <p className="mx-auto mt-5 max-w-xl text-lg text-white/80">{data.cta.body || s.subtitle}</p>
          <Link to={data.cta.buttonUrl || '/contact'} className="btn-gold mt-9">{data.cta.buttonLabel}</Link>
        </div>
      </section>
    ),
  };

  return (
    <>
      <div className="relative">
        {data.banner && (
          <div className="absolute inset-x-0 top-20 z-30 bg-gold/95 px-4 py-2 text-center text-sm font-medium text-midnight backdrop-blur">
            {data.banner.text}{' '}
            {data.banner.linkUrl && <Link to={data.banner.linkUrl} className="ml-1 font-semibold underline underline-offset-4">{data.banner.linkLabel || 'Learn more'}</Link>}
          </div>
        )}
        <Hero slides={data.hero.slides} interval={data.hero.intervalSeconds} />
      </div>
      {data.sections.filter((s) => s.visible).map((s) => <div key={s.key}>{sections[s.key]?.(s)}</div>)}
      {lb !== null && <Lightbox items={data.gallery.map(fromGallery)} index={lb} onClose={() => setLb(null)} onIndex={setLb} />}
    </>
  );
}
