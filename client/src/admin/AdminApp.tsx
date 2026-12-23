import { ReactNode, useEffect, useState } from 'react';
import { Link, Navigate, NavLink, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './auth';
import { KitProvider, Loading, useConfirm } from './kit';
import { ForgotPassword, Login, ResetPassword } from './pages/Login';
import Dashboard from './pages/Dashboard';
import Enquiries from './pages/Enquiries';
import Users from './pages/Users';
import Account from './pages/Account';
import MediaManager from './pages/MediaManager';
import { AboutEditor, ContactEditor, HomepageEditor, SeoSettings, SiteSettings } from './pages/Settings';
import ResourcePage from './Resource';
import { destinationsConfig, newsConfig, offersConfig, packagesConfig, photoGalleryConfig, testimonialsConfig, videoGalleryConfig } from './configs';

const NAV: { to: string; label: string; perm?: string; group: string; end?: boolean }[] = [
  { to: '/admin', label: 'Dashboard', group: 'Overview', end: true },
  { to: '/admin/enquiries', label: 'Enquiries', perm: 'enquiries:manage', group: 'Overview' },
  { to: '/admin/homepage', label: 'Homepage', perm: 'homepage:manage', group: 'Content' },
  { to: '/admin/about', label: 'About Us', perm: 'about:manage', group: 'Content' },
  { to: '/admin/destinations', label: 'Destinations', perm: 'destinations:manage', group: 'Content' },
  { to: '/admin/packages', label: 'Tour Packages', perm: 'packages:manage', group: 'Content' },
  { to: '/admin/offers', label: 'Special Offers', perm: 'offers:manage', group: 'Content' },
  { to: '/admin/news', label: 'News & Updates', perm: 'news:manage', group: 'Content' },
  { to: '/admin/photos', label: 'Photo Gallery', perm: 'gallery:manage', group: 'Content' },
  { to: '/admin/videos', label: 'Video Gallery', perm: 'gallery:manage', group: 'Content' },
  { to: '/admin/testimonials', label: 'Testimonials', perm: 'testimonials:manage', group: 'Content' },
  { to: '/admin/media', label: 'Media Manager', perm: 'media:manage', group: 'Library' },
  { to: '/admin/contact-info', label: 'Contact Info', perm: 'contact:manage', group: 'Settings' },
  { to: '/admin/seo', label: 'SEO Settings', perm: 'settings:manage', group: 'Settings' },
  { to: '/admin/settings', label: 'Website Settings', perm: 'settings:manage', group: 'Settings' },
  { to: '/admin/users', label: 'Users', perm: 'users:manage', group: 'Settings' },
];

function Layout() {
  const { user, loading, logout, can } = useAuth();
  const loc = useLocation();
  const confirm = useConfirm();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [loc.pathname]);
  useEffect(() => { document.title = 'Admin | North Star Travel'; const m = document.createElement('meta'); m.name = 'robots'; m.content = 'noindex,nofollow'; document.head.appendChild(m); return () => m.remove(); }, []);
  if (loading) return <Loading text="Checking your session…" />;
  if (!user) return <Navigate to="/admin/login" replace state={{ from: loc.pathname + loc.search }} />;
  const items = NAV.filter((n) => !n.perm || can(n.perm));
  const groups = [...new Set(items.map((n) => n.group))];
  const signOut = async () => { if (await confirm({ title: 'Sign out?', message: 'You will need to sign in again to manage the website.', confirmLabel: 'Sign out' })) await logout(); };
  const nav = (
    <nav aria-label="Admin" className="flex-1 overflow-y-auto px-3 pb-6">
      {groups.map((g) => (
        <div key={g} className="mt-5">
          <p className="px-3 text-[11px] font-semibold uppercase tracking-widest text-white/40">{g}</p>
          <ul className="mt-1.5 space-y-0.5">{items.filter((n) => n.group === g).map((n) => (
            <li key={n.to}><NavLink to={n.to} end={n.end} className={({ isActive }) => `block rounded-lg px-3 py-2 text-sm font-medium ${isActive ? 'bg-white/12 text-gold' : 'text-white/75 hover:bg-white/8 hover:text-white'}`}>{n.label}</NavLink></li>
          ))}</ul>
        </div>
      ))}
    </nav>
  );
  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      <a href="#admin-main" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-[200] focus:rounded focus:bg-white focus:px-3 focus:py-2">Skip to content</a>
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col bg-midnight lg:flex">
        <Link to="/admin" className="px-6 py-6 font-serif text-2xl text-white">North Star <span className="text-gold">Travel</span><span className="block font-sans text-[11px] uppercase tracking-widest text-white/40">Admin</span></Link>
        {nav}
      </aside>
      {open && <div className="fixed inset-0 z-40 bg-slate-900/60 lg:hidden" onClick={() => setOpen(false)} aria-hidden />}
      <aside className={`fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col bg-midnight transition-transform lg:hidden ${open ? 'translate-x-0' : '-translate-x-full'}`} aria-hidden={!open} {...(!open ? { inert: '' as any } : {})}>
        <div className="flex items-center justify-between px-5 py-5"><span className="font-serif text-xl text-white">North Star <span className="text-gold">Travel</span></span><button onClick={() => setOpen(false)} aria-label="Close menu" className="p-2 text-white/70">✕</button></div>
        {nav}
      </aside>
      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur">
          <button className="rounded-lg p-2 text-slate-700 hover:bg-slate-100 lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu" aria-expanded={open}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
          </button>
          <Link to="/" target="_blank" className="text-sm font-medium text-himalaya hover:underline">View website ↗</Link>
          <div className="ml-auto flex items-center gap-2 sm:gap-4">
            <Link to="/admin/account" className="hidden text-right leading-tight sm:block"><span className="block text-sm font-semibold text-slate-800">{user.name}</span><span className="block text-xs text-slate-500">{user.roleLabel}</span></Link>
            <Link to="/admin/account" className="a-btn-light sm:hidden" aria-label="My account">Account</Link>
            <button className="a-btn-light" onClick={signOut}>Sign out</button>
          </div>
        </header>
        <main id="admin-main" className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8"><Outlet /></main>
      </div>
    </div>
  );
}

function Guard({ perm, children }: { perm: string; children: ReactNode }) {
  const { can } = useAuth();
  if (!can(perm)) return <div role="alert" className="a-card mx-auto mt-10 max-w-lg p-8 text-center"><h1 className="text-xl font-semibold">Access restricted</h1><p className="mt-2 text-sm text-slate-600">Your role does not include permission to open this page. Ask a Super Admin if you need access.</p><Link to="/admin" className="a-btn-primary mt-5">Back to dashboard</Link></div>;
  return <>{children}</>;
}
const G = (perm: string, el: ReactNode) => <Guard perm={perm}>{el}</Guard>;

export default function AdminApp() {
  return (
    <AuthProvider>
      <KitProvider>
        <Routes>
          <Route path="login" element={<Login />} />
          <Route path="forgot-password" element={<ForgotPassword />} />
          <Route path="reset-password" element={<ResetPassword />} />
          <Route element={<Layout />}>
            <Route index element={<Dashboard />} />
            <Route path="account" element={<Account />} />
            <Route path="enquiries" element={G('enquiries:manage', <Enquiries />)} />
            <Route path="homepage" element={G('homepage:manage', <HomepageEditor />)} />
            <Route path="about" element={G('about:manage', <AboutEditor />)} />
            <Route path="destinations" element={G('destinations:manage', <ResourcePage config={destinationsConfig} />)} />
            <Route path="packages" element={G('packages:manage', <ResourcePage config={packagesConfig} />)} />
            <Route path="offers" element={G('offers:manage', <ResourcePage config={offersConfig} />)} />
            <Route path="news" element={G('news:manage', <ResourcePage config={newsConfig} />)} />
            <Route path="photos" element={G('gallery:manage', <ResourcePage config={photoGalleryConfig} />)} />
            <Route path="videos" element={G('gallery:manage', <ResourcePage config={videoGalleryConfig} />)} />
            <Route path="testimonials" element={G('testimonials:manage', <ResourcePage config={testimonialsConfig} />)} />
            <Route path="media" element={G('media:manage', <MediaManager />)} />
            <Route path="contact-info" element={G('contact:manage', <ContactEditor />)} />
            <Route path="seo" element={G('settings:manage', <SeoSettings />)} />
            <Route path="settings" element={G('settings:manage', <SiteSettings />)} />
            <Route path="users" element={G('users:manage', <Users />)} />
            <Route path="*" element={<Navigate to="/admin" replace />} />
          </Route>
        </Routes>
      </KitProvider>
    </AuthProvider>
  );
}
