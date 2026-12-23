import { Link } from 'react-router-dom';
import { Img, SampleTag } from './ui';
import { dateLong, money } from '../lib/format';
import type { DestinationCardData, NewsCardData, OfferData, PackageCardData } from '../lib/types';

export function PackageCard({ p }: { p: PackageCardData }) {
  return (
    <Link to={`/packages/${p.slug}`} className="group flex h-full flex-col overflow-hidden rounded-2xl bg-white shadow-card transition duration-500 hover:-translate-y-1">
      <div className="relative aspect-[4/3] overflow-hidden">
        <Img media={p.cover} alt={p.title} sizes="(min-width:1024px) 33vw, (min-width:640px) 50vw, 100vw" className="h-full w-full transition duration-[1200ms] group-hover:scale-105" />
        <div className="absolute inset-x-0 top-0 flex items-start justify-between p-4">
          <span className="rounded-full bg-midnight/85 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-gold backdrop-blur">{p.category}</span>
          <SampleTag show={p.isDemo} />
        </div>
      </div>
      <div className="flex flex-1 flex-col p-6">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-himalaya">{p.destination?.name ?? 'Bhutan'} · {p.durationDays} {p.durationDays === 1 ? 'day' : 'days'}</p>
        <h3 className="mt-2 font-serif text-2xl leading-snug">{p.title}</h3>
        <p className="mt-2 line-clamp-2 text-sm text-charcoal/70">{p.summary}</p>
        <div className="mt-auto flex items-end justify-between pt-5">
          <div>
            <span className="block text-[11px] uppercase tracking-wider text-charcoal/50">{p.priceOnRequest ? 'Pricing' : 'From'}</span>
            <span className="font-serif text-2xl text-midnight">{p.priceOnRequest || p.price == null ? 'Price on Request' : money(p.price, p.currency)}</span>
          </div>
          <span className="text-sm font-semibold text-himalaya transition group-hover:translate-x-1">View →</span>
        </div>
      </div>
    </Link>
  );
}

export function DestinationCard({ d, tall = false }: { d: DestinationCardData; tall?: boolean }) {
  return (
    <Link to={`/destinations/${d.slug}`} className={`group relative block overflow-hidden rounded-2xl bg-midnight ${tall ? 'aspect-[3/4]' : 'aspect-[4/3]'}`}>
      <Img media={d.cover} alt={d.name} sizes="(min-width:1024px) 33vw, (min-width:640px) 50vw, 100vw" className="absolute inset-0 h-full w-full transition duration-[1400ms] group-hover:scale-105" />
      <div className="absolute inset-0 bg-gradient-to-t from-midnight/90 via-midnight/20 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 p-6 text-white">
        <div className="flex items-center gap-2"><SampleTag show={d.isDemo} /></div>
        <h3 className="mt-1 font-serif text-3xl !text-white">{d.name}</h3>
        <p className="mt-1 line-clamp-2 text-sm text-white/80">{d.tagline}</p>
        <span className="mt-3 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-gold">Discover <span aria-hidden className="transition group-hover:translate-x-1">→</span></span>
      </div>
    </Link>
  );
}

export function OfferCard({ o, dark = false }: { o: OfferData; dark?: boolean }) {
  const external = /^https?:/.test(o.ctaUrl);
  const cta = (
    <span className="btn-gold !py-2.5">{o.ctaLabel || 'Enquire'}</span>
  );
  return (
    <article className={`flex h-full flex-col overflow-hidden rounded-2xl ${dark ? 'bg-midnight-800 text-white ring-1 ring-white/10' : 'bg-white shadow-card'}`}>
      <div className="relative aspect-[16/10] overflow-hidden">
        <Img media={o.image} alt={o.title} sizes="(min-width:1024px) 33vw, 100vw" className="h-full w-full" />
        {o.discountText && <span className="absolute left-4 top-4 rounded-full bg-gold px-4 py-1.5 text-sm font-semibold text-midnight shadow">{o.discountText}</span>}
        <div className="absolute right-3 top-3"><SampleTag show={o.isDemo} /></div>
      </div>
      <div className="flex flex-1 flex-col p-6">
        <h3 className={`font-serif text-2xl ${dark ? '!text-white' : ''}`}>{o.title}</h3>
        <p className={`mt-2 line-clamp-3 text-sm ${dark ? 'text-white/70' : 'text-charcoal/70'}`}>{o.description}</p>
        {o.validTo && <p className={`mt-3 text-xs ${dark ? 'text-gold' : 'text-gold-600'}`}>Valid until {dateLong(o.validTo)}</p>}
        <div className="mt-auto pt-5">
          {external ? <a href={o.ctaUrl} target="_blank" rel="noopener noreferrer">{cta}</a> : <Link to={o.ctaUrl}>{cta}</Link>}
        </div>
      </div>
    </article>
  );
}

export function NewsCard({ n }: { n: NewsCardData }) {
  return (
    <Link to={`/news/${n.slug}`} className="group flex h-full flex-col overflow-hidden rounded-2xl bg-white shadow-card transition duration-500 hover:-translate-y-1">
      <div className="relative aspect-[16/10] overflow-hidden">
        <Img media={n.cover} alt={n.title} sizes="(min-width:1024px) 33vw, (min-width:640px) 50vw, 100vw" className="h-full w-full transition duration-[1200ms] group-hover:scale-105" />
        <div className="absolute right-3 top-3"><SampleTag show={n.isDemo} /></div>
      </div>
      <div className="flex flex-1 flex-col p-6">
        <time className="text-xs font-semibold uppercase tracking-[0.18em] text-himalaya" dateTime={n.publishedAt}>{dateLong(n.publishedAt)}</time>
        <h3 className="mt-2 font-serif text-2xl leading-snug">{n.title}</h3>
        <p className="mt-2 line-clamp-3 text-sm text-charcoal/70">{n.excerpt}</p>
        <span className="mt-auto pt-4 text-sm font-semibold text-himalaya">Read more →</span>
      </div>
    </Link>
  );
}
