import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useSite } from '../lib/hooks';
import { getConsent, setConsent, trackPageView } from '../lib/analytics';
import { isPlaceholder, waLink } from '../lib/format';
import { Img } from './ui';

const NAV = [
  ['/', 'Home'],
  ['/about', 'About Us'],
  ['/destinations', 'Destinations'],
  ['/packages', 'Tour Packages'],
  ['/offers', 'Special Offers'],
  ['/gallery', 'Gallery'],
  ['/news', 'News & Updates'],
  ['/contact', 'Contact Us'],
] as const;

function Logo({ light = true }: { light?: boolean }) {
  const { data } = useSite();
  if (data?.site.logo) return <Img media={data.site.logo} alt={data.site.siteName} className="h-10 w-auto" fit="contain" eager />;
  return (
    <span className="flex items-center gap-2.5">
      <svg viewBox="0 0 64 64" className="h-8 w-8" aria-hidden><path d="M32 6l6.2 19H58L42 36.8 48.2 56 32 44.2 15.8 56 22 36.8 6 25h19.8z" fill="#C5A46D" /></svg>
      <span className={`leading-none ${light ? 'text-white' : 'text-midnight'}`}>
        <span className="block font-serif text-2xl font-semibold tracking-[0.12em]">NORTH STAR</span>
        <span className="mt-0.5 block text-[10px] font-semibold uppercase tracking-[0.5em] text-gold">Travel</span>
      </span>
    </span>
  );
}

function Header() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { pathname } = useLocation();
  const overHero = pathname === '/' && !scrolled && !open;
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 40);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    return () => void (document.body.style.overflow = '');
  }, [open]);
  return (
    <header className={`fixed inset-x-0 top-0 z-40 transition duration-500 ${overHero ? 'bg-gradient-to-b from-midnight/70 to-transparent' : 'bg-midnight/95 shadow-lg backdrop-blur'}`}>
      <div className="container-x flex h-20 items-center justify-between gap-6">
        <Link to="/" aria-label="North Star Travel – home"><Logo /></Link>
        <nav aria-label="Main" className="hidden items-center gap-6 xl:flex">
          {NAV.map(([to, label]) => (
            <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => `relative text-[13px] font-medium tracking-wide transition hover:text-gold ${isActive ? 'text-gold' : 'text-white/90'}`}>
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="flex items-center gap-3">
          <Link to="/contact" className="btn-gold hidden !px-5 !py-2.5 sm:inline-flex">Plan Your Trip</Link>
          <button className="grid h-11 w-11 place-items-center rounded-full text-white xl:hidden" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">{open ? <path d="M5 5l14 14M19 5L5 19" /> : <path d="M4 7h16M4 12h16M4 17h16" />}</svg>
          </button>
        </div>
      </div>
      {open && (
        <div className="fixed inset-x-0 bottom-0 top-20 overflow-y-auto bg-midnight xl:hidden">
          <nav aria-label="Mobile" className="container-x flex flex-col py-6">
            {NAV.map(([to, label]) => (
              <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => `border-b border-white/10 py-4 font-serif text-2xl ${isActive ? 'text-gold' : 'text-white'}`}>{label}</NavLink>
            ))}
            <Link to="/contact" className="btn-gold mt-8">Plan Your Trip</Link>
          </nav>
        </div>
      )}
    </header>
  );
}

function Footer() {
  const { data } = useSite();
  const c = data?.contact;
  const social = Object.entries(c?.social ?? {}).filter(([, v]) => v);
  const Row = ({ label, value, href }: { label: string; value?: string; href?: string }) =>
    value ? (
      <li>
        <span className="block text-[11px] uppercase tracking-widest text-gold">{label}</span>
        {isPlaceholder(value) ? <span className="text-white/45">{value.replace(/[[\]]/g, '')}</span> : href ? <a href={href} className="hover:text-gold">{value}</a> : <span>{value}</span>}
      </li>
    ) : null;
  return (
    <footer className="bg-midnight-900 text-white/80">
      <div className="container-x grid gap-12 py-16 md:grid-cols-12">
        <div className="md:col-span-4">
          <Logo />
          <p className="mt-6 max-w-sm text-sm leading-7 text-white/65">{data?.site.footerBlurb}</p>
          {data?.site.licenceNote && <p className="mt-4 text-xs text-white/50">{data.site.licenceNote}</p>}
          {social.length > 0 && (
            <ul className="mt-6 flex flex-wrap gap-3">
              {social.map(([k, v]) => (
                <li key={k}><a href={v} target="_blank" rel="noopener noreferrer" className="rounded-full border border-white/25 px-3.5 py-1.5 text-xs capitalize transition hover:border-gold hover:text-gold">{k === 'x' ? 'X' : k}</a></li>
              ))}
            </ul>
          )}
        </div>
        <div className="md:col-span-3 md:col-start-6">
          <h3 className="!font-sans text-xs font-semibold uppercase tracking-[0.25em] !text-gold">Explore</h3>
          <ul className="mt-5 space-y-3 text-sm">
            {NAV.slice(1).map(([to, label]) => <li key={to}><Link to={to} className="hover:text-gold">{label}</Link></li>)}
          </ul>
        </div>
        <div className="md:col-span-4">
          <h3 className="!font-sans text-xs font-semibold uppercase tracking-[0.25em] !text-gold">Contact</h3>
          <ul className="mt-5 space-y-4 text-sm">
            <Row label="Office" value={c?.address} />
            <Row label="Telephone" value={c?.phone} href={c && !isPlaceholder(c.phone) ? `tel:${c.phone.replace(/\s/g, '')}` : undefined} />
            <Row label="WhatsApp" value={c?.whatsapp} href={c?.whatsapp ? waLink(c.whatsapp) : undefined} />
            <Row label="Email" value={c?.email} href={c?.email ? `mailto:${c.email}` : undefined} />
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="container-x flex flex-col gap-2 py-6 text-xs text-white/50 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} {data?.site.siteName ?? 'North Star Travel'}. All rights reserved.</p>
          {data?.hasDemoContent && <p>Photographs, packages and offers shown are editable demonstration content.</p>}
          <Link to="/admin" className="hover:text-gold">Staff login</Link>
        </div>
      </div>
    </footer>
  );
}

function ConsentBanner() {
  const { data } = useSite();
  const [choice, setChoice] = useState(getConsent());
  if (!data?.site.consentBannerEnabled || choice) return null;
  const pick = (v: 'granted' | 'declined') => {
    setConsent(v);
    setChoice(v);
  };
  return (
    <div role="dialog" aria-label="Privacy notice" className="fixed inset-x-3 bottom-3 z-50 mx-auto max-w-2xl rounded-2xl bg-white p-5 shadow-2xl ring-1 ring-black/10 sm:bottom-6">
      <p className="text-sm leading-6 text-charcoal/80">
        We use simple, privacy-friendly visitor statistics to see which pages are useful. <strong>No cookies, no advertising trackers, and your IP address is never stored.</strong> You can decline and the site works exactly the same.
      </p>
      <div className="mt-4 flex flex-wrap gap-3">
        <button className="btn-dark !py-2" onClick={() => pick('granted')}>That’s fine</button>
        <button className="btn-ghost-dark !py-2" onClick={() => pick('declined')}>No thanks</button>
      </div>
    </div>
  );
}

export default function PublicLayout() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    trackPageView(pathname); // cookie-free; skipped automatically if the visitor declined or sends DNT/GPC
  }, [pathname]);
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:bg-white focus:px-4 focus:py-2">Skip to content</a>
      <Header />
      <main id="main"><Outlet /></main>
      <Footer />
      <ConsentBanner />
    </>
  );
}
