import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { MediaView } from '../lib/types';

export interface Slide { media: MediaView; headline: string; subheadline: string; primaryLabel: string; primaryUrl: string; secondaryLabel: string; secondaryUrl: string }

const Btn = ({ to, label, kind }: { to: string; label: string; kind: 'gold' | 'ghost' }) =>
  !label ? null : /^https?:/.test(to) ? (
    <a href={to} className={kind === 'gold' ? 'btn-gold' : 'btn-ghost-light'}>{label}</a>
  ) : (
    <Link to={to || '/'} className={kind === 'gold' ? 'btn-gold' : 'btn-ghost-light'}>{label}</Link>
  );

export default function Hero({ slides, interval }: { slides: Slide[]; interval: number }) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (slides.length < 2 || paused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = setInterval(() => setI((x) => (x + 1) % slides.length), Math.max(3, interval) * 1000);
    return () => clearInterval(t);
  }, [slides.length, interval, paused]);
  if (!slides.length) {
    return (
      <section className="grid min-h-[70vh] place-items-center bg-midnight px-6 text-center text-white">
        <div><h1 className="h-display !text-white">Discover Bhutan</h1><p className="mt-4 text-white/70">Add hero slides in Admin → Manage Homepage.</p></div>
      </section>
    );
  }
  return (
    <section className="relative isolate h-[100svh] min-h-[600px] overflow-hidden bg-midnight text-white" aria-roledescription="carousel" aria-label="Featured journeys" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      {slides.map((s, idx) => (
        <div key={idx} className={`absolute inset-0 transition-opacity duration-[1600ms] ${idx === i ? 'opacity-100' : 'opacity-0'}`} aria-hidden={idx !== i}>
          <picture>
            {s.media.portraitUrl && <source media="(max-width: 700px)" srcSet={s.media.portraitUrl} />}
            <img
              src={s.media.url}
              srcSet={s.media.srcset}
              sizes="100vw"
              alt={idx === i ? s.media.alt : ''}
              width={s.media.width ?? undefined}
              height={s.media.height ?? undefined}
              loading={idx === 0 ? 'eager' : 'lazy'}
              decoding="async"
              // @ts-expect-error fetchpriority attribute
              fetchpriority={idx === 0 ? 'high' : 'low'}
              className={`h-full w-full object-cover ${idx === i ? 'animate-kenburns' : ''}`}
            />
          </picture>
        </div>
      ))}
      <div className="absolute inset-0 bg-gradient-to-t from-midnight via-midnight/30 to-midnight/55" />
      <div className="absolute inset-0 bg-gradient-to-r from-midnight/60 via-transparent to-transparent" />
      <div className="container-x relative flex h-full flex-col justify-end pb-24 pt-32 sm:pb-28">
        {slides.map((s, idx) => (
          <div key={idx} className={idx === i ? 'block' : 'hidden'}>
            {idx === i && (
              <div className="max-w-3xl animate-fadeup">
                <p className="eyebrow mb-5 !text-gold">Bhutan · The Land of the Thunder Dragon</p>
                {idx === 0 ? <h1 className="h-display !text-white">{s.headline}</h1> : <h2 className="h-display !text-white">{s.headline}</h2>}
                <p className="mt-6 max-w-xl text-lg leading-8 text-white/85 sm:text-xl">{s.subheadline}</p>
                <div className="mt-9 flex flex-wrap gap-4">
                  <Btn to={s.primaryUrl} label={s.primaryLabel} kind="gold" />
                  <Btn to={s.secondaryUrl} label={s.secondaryLabel} kind="ghost" />
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
      {slides.length > 1 && (
        <div className="absolute bottom-8 left-0 right-0">
          <div className="container-x flex items-center gap-3" role="tablist" aria-label="Choose slide">
            {slides.map((_, idx) => (
              <button key={idx} role="tab" aria-selected={idx === i} aria-label={`Slide ${idx + 1}`} onClick={() => setI(idx)} className="group py-3">
                <span className={`block h-[3px] rounded-full transition-all duration-500 ${idx === i ? 'w-14 bg-gold' : 'w-8 bg-white/40 group-hover:bg-white/70'}`} />
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
