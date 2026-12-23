import { ReactNode, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { MediaView } from '../lib/types';

export function Img({ media, alt, className = '', sizes = '100vw', eager = false, fit = 'cover', style }: {
  media: MediaView | null | undefined; alt?: string; className?: string; sizes?: string; eager?: boolean; fit?: 'cover' | 'contain'; style?: React.CSSProperties;
}) {
  if (!media) return <div className={`bg-gradient-to-br from-himalaya-100 to-warm-300 ${className}`} role="img" aria-label={alt || 'Image coming soon'} />;
  return (
    <img
      src={media.url}
      srcSet={media.srcset}
      sizes={media.srcset ? sizes : undefined}
      alt={media.alt || alt || ''}
      width={media.width ?? undefined}
      height={media.height ?? undefined}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      // @ts-expect-error fetchpriority is valid HTML but not yet in React's types
      fetchpriority={eager ? 'high' : undefined}
      className={`${fit === 'cover' ? 'object-cover' : 'object-contain'} ${className}`}
      style={style}
    />
  );
}

export function Reveal({ children, className = '', delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!('IntersectionObserver' in window)) return setShown(true);
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setShown(true);
          io.disconnect();
        }
      },
      { rootMargin: '0px 0px -8% 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} className={`reveal ${shown ? 'in' : ''} ${className}`} style={{ transitionDelay: `${delay}ms` }}>
      {children}
    </div>
  );
}

export function SectionHeading({ eyebrow, title, subtitle, align = 'left', light = false, action }: {
  eyebrow?: string; title: string; subtitle?: string; align?: 'left' | 'center'; light?: boolean; action?: { to: string; label: string };
}) {
  return (
    <div className={`mb-10 flex flex-col gap-4 sm:mb-14 ${align === 'center' ? 'items-center text-center' : 'sm:flex-row sm:items-end sm:justify-between'}`}>
      <div className={align === 'center' ? 'max-w-2xl' : 'max-w-2xl'}>
        {eyebrow && <p className={`eyebrow mb-3 ${light ? '!text-gold' : ''}`}>{eyebrow}</p>}
        <h2 className={`h-section ${light ? '!text-white' : ''}`}>{title}</h2>
        {subtitle && <p className={`mt-4 text-lg ${light ? 'text-white/75' : 'text-charcoal/70'}`}>{subtitle}</p>}
      </div>
      {action && (
        <Link to={action.to} className={`group inline-flex shrink-0 items-center gap-2 text-sm font-semibold ${light ? 'text-gold' : 'text-himalaya'}`}>
          {action.label} <span aria-hidden className="transition group-hover:translate-x-1">→</span>
        </Link>
      )}
    </div>
  );
}

export function Spinner({ label = 'Loading…' }: { label?: string }) {
  return (
    <div role="status" className="flex items-center justify-center gap-3 py-24 text-himalaya">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-himalaya/30 border-t-himalaya" />
      <span className="text-sm">{label}</span>
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="mx-auto my-16 max-w-md rounded-2xl border border-red-200 bg-red-50 p-8 text-center">
      <p className="font-serif text-2xl text-red-900">We couldn’t load this</p>
      <p className="mt-2 text-sm text-red-800">{message}</p>
      {onRetry && <button onClick={onRetry} className="btn-dark mt-5">Try again</button>}
    </div>
  );
}

export function EmptyState({ title, text, action }: { title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="mx-auto my-12 max-w-md rounded-2xl border border-dashed border-himalaya/30 bg-white/60 p-10 text-center">
      <p className="font-serif text-2xl text-midnight">{title}</p>
      {text && <p className="mt-2 text-sm text-charcoal/70">{text}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export const SampleTag = ({ show }: { show?: boolean }) =>
  show ? <span className="rounded-full bg-white/90 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-himalaya shadow-sm" title="Demonstration content – editable by the administrator">Sample</span> : null;

export function PageHero({ title, subtitle, image, eyebrow, children }: { title: string; subtitle?: string; image?: MediaView | null; eyebrow?: string; children?: ReactNode }) {
  return (
    <section className="relative isolate flex min-h-[46vh] items-end overflow-hidden bg-midnight pt-32 text-white sm:min-h-[52vh]">
      {image && <Img media={image} eager sizes="100vw" className="absolute inset-0 -z-20 h-full w-full" />}
      <div className="absolute inset-0 -z-10 bg-gradient-to-t from-midnight via-midnight/55 to-midnight/30" />
      <div className="container-x pb-12 sm:pb-16">
        {eyebrow && <p className="eyebrow mb-3 !text-gold">{eyebrow}</p>}
        <h1 className="h-display max-w-4xl !text-white">{title}</h1>
        {subtitle && <p className="mt-4 max-w-2xl text-lg text-white/80">{subtitle}</p>}
        {children}
      </div>
    </section>
  );
}
