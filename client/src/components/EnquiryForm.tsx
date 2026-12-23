import { FormEvent, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ApiError, get, post } from '../lib/api';
import type { PackageCardData } from '../lib/types';

const base = 'w-full rounded-xl border border-midnight/15 bg-white px-4 py-3 text-[15px] text-charcoal placeholder:text-charcoal/40 focus:border-himalaya focus:outline-none focus:ring-2 focus:ring-himalaya/25';

export default function EnquiryForm({ initialPackage = '', initialMessage = '' }: { initialPackage?: string; initialMessage?: string }) {
  const { data } = useQuery({ queryKey: ['pkg-options'], queryFn: () => get<{ items: PackageCardData[] }>('/api/public/packages'), staleTime: 60_000 });
  const [state, setState] = useState<'idle' | 'sending' | 'done'>('idle');
  const [error, setError] = useState('');
  const [fields, setFields] = useState<Record<string, string>>({});

  const options = data?.items ?? [];
  const preselected = options.find((p) => p.slug === initialPackage);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    setFields({});
    setState('sending');
    const f = new FormData(e.currentTarget);
    const pkgId = Number(f.get('packageId')) || null;
    try {
      await post('/api/public/enquiries', {
        fullName: f.get('fullName'),
        email: f.get('email'),
        phone: f.get('phone'),
        country: f.get('country'),
        travelDates: f.get('travelDates'),
        travellers: f.get('travellers') ? Number(f.get('travellers')) : null,
        packageId: pkgId,
        message: f.get('message'),
        website: f.get('website'),
      });
      setState('done');
    } catch (err) {
      setState('idle');
      if (err instanceof ApiError) {
        setError(err.message);
        setFields(err.fieldErrors ?? {});
      } else setError('Something went wrong. Please try again.');
    }
  }

  if (state === 'done') {
    return (
      <div role="status" className="rounded-2xl bg-white p-10 text-center shadow-card">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-gold/20 text-2xl text-gold-600">✓</div>
        <h3 className="mt-5 font-serif text-3xl">Thank you – your enquiry is with us</h3>
        <p className="mt-3 text-charcoal/70">We will reply to the email address you provided as soon as we can.</p>
      </div>
    );
  }
  const Err = ({ k }: { k: string }) => (fields[k] ? <p className="mt-1 text-sm text-red-700">{fields[k]}</p> : null);
  const L = ({ id, children }: { id: string; children: string }) => <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-midnight">{children}</label>;
  return (
    <form onSubmit={submit} className="space-y-5 rounded-2xl bg-white p-6 shadow-card sm:p-9" noValidate>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <div><L id="fullName">Full name *</L><input id="fullName" name="fullName" required autoComplete="name" className={base} /><Err k="fullName" /></div>
        <div><L id="email">Email *</L><input id="email" name="email" type="email" required autoComplete="email" className={base} /><Err k="email" /></div>
        <div><L id="phone">Phone / WhatsApp</L><input id="phone" name="phone" type="tel" autoComplete="tel" className={base} placeholder="+country code" /></div>
        <div><L id="country">Country</L><input id="country" name="country" autoComplete="country-name" className={base} /></div>
        <div><L id="travelDates">Preferred travel dates</L><input id="travelDates" name="travelDates" className={base} placeholder="e.g. October 2026, flexible" /></div>
        <div><L id="travellers">Number of travellers</L><input id="travellers" name="travellers" type="number" min={1} max={200} className={base} /><Err k="travellers" /></div>
      </div>
      <div>
        <L id="packageId">Interested tour package</L>
        <select id="packageId" name="packageId" className={base} key={preselected?.id ?? 'none'} defaultValue={preselected?.id ?? ''}>
          <option value="">Not sure yet / customised journey</option>
          {options.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
        </select>
      </div>
      <div><L id="message">Your message *</L><textarea id="message" name="message" required rows={5} className={base} defaultValue={initialMessage} placeholder="Tell us what you would like to experience in Bhutan…" /><Err k="message" /></div>
      <div className="hidden" aria-hidden="true"><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
      {error && <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>}
      <button disabled={state === 'sending'} className="btn-dark w-full sm:w-auto">{state === 'sending' ? 'Sending…' : 'Send enquiry'}</button>
      <p className="text-xs text-charcoal/50">We only use your details to reply to this enquiry.</p>
    </form>
  );
}
