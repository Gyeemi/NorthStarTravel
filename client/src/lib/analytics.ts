import { post } from './api';

const KEY = 'nst-consent';
export type Consent = 'granted' | 'declined' | null;
export const getConsent = (): Consent => (localStorage.getItem(KEY) as Consent) || null;
export const setConsent = (v: 'granted' | 'declined') => localStorage.setItem(KEY, v);

/**
 * First-party, cookie-free page-view beacon. Nothing is sent if the visitor declined
 * or has Do-Not-Track / Global Privacy Control enabled. The server stores no IP address.
 */
export function trackPageView(path: string) {
  if (getConsent() === 'declined') return;
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  if (nav.doNotTrack === '1' || nav.globalPrivacyControl) return;
  if (path.startsWith('/admin')) return;
  const first = !sessionStorage.getItem('nst-landed');
  sessionStorage.setItem('nst-landed', '1');
  // the referrer is only meaningful for the landing page of a visit
  post('/api/public/hit', { path, referrer: first ? document.referrer : '' }).catch(() => undefined);
}
