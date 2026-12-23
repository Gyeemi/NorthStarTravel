import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { get, qs } from '../../lib/api';
import { dateTime } from '../../lib/format';
import { Badge, Empty, ErrorBox, Loading, PageHeader } from '../kit';
import { useAuth } from '../auth';

const nf = new Intl.NumberFormat('en-GB');
const iso = (d: Date) => d.toISOString().slice(0, 10);
const GRAN = [['day', 'Daily'], ['week', 'Weekly'], ['month', 'Monthly'], ['year', 'Yearly']] as const;
const PRESET_DAYS: Record<string, number> = { day: 30, week: 84, month: 365, year: 365 * 5 };

function Stat({ label, value, to, tone }: { label: string; value: number | string; to?: string; tone?: string }) {
  const inner = (<><p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</p><p className={`mt-2 text-3xl font-semibold ${tone ?? 'text-slate-900'}`}>{typeof value === 'number' ? nf.format(value) : value}</p></>);
  return to ? <Link to={to} className="a-card block p-5 transition hover:border-himalaya hover:shadow">{inner}</Link> : <div className="a-card p-5">{inner}</div>;
}

function Table({ title, rows, cols }: { title: string; rows: any[]; cols: [string, string][] }) {
  return (
    <section className="a-card p-5">
      <h3 className="font-semibold text-slate-900">{title}</h3>
      {rows.length === 0 ? <p className="mt-3 text-sm text-slate-500">No data in this period yet.</p> : (
        <table className="mt-3 w-full text-sm"><thead><tr className="text-left text-xs uppercase text-slate-500">{cols.map(([, l], i) => <th key={l} className={`pb-2 font-medium ${i ? 'text-right' : ''}`}>{l}</th>)}</tr></thead>
          <tbody>{rows.map((r, i) => <tr key={i} className="border-t border-slate-100">{cols.map(([k], j) => <td key={k} className={`py-2 ${j ? 'text-right tabular-nums' : 'max-w-[14rem] truncate pr-2'}`}>{typeof r[k] === 'number' || /^\d+$/.test(String(r[k])) && j ? nf.format(Number(r[k])) : String(r[k])}</td>)}</tr>)}</tbody></table>
      )}
    </section>
  );
}

export default function Dashboard() {
  const { can, user } = useAuth();
  const base = useQuery({ queryKey: ['dashboard'], queryFn: () => get<any>('/api/admin/dashboard'), staleTime: 0 });
  const [gran, setGran] = useState<'day' | 'week' | 'month' | 'year'>('day');
  const [to, setTo] = useState(iso(new Date()));
  const [from, setFrom] = useState(iso(new Date(Date.now() - 29 * 864e5)));
  const showAnalytics = can('analytics:view');
  const an = useQuery({ queryKey: ['analytics', gran, from, to], queryFn: () => get<any>('/api/admin/analytics' + qs({ granularity: gran, from, to })), enabled: showAnalytics, placeholderData: (p) => p, staleTime: 0 });
  const pick = (g: typeof gran) => { setGran(g); setTo(iso(new Date())); setFrom(iso(new Date(Date.now() - (PRESET_DAYS[g] - 1) * 864e5))); };
  const fmtBucket = useMemo(() => (b: string) => {
    const d = new Date(b + 'T00:00:00');
    if (gran === 'year') return String(d.getFullYear());
    if (gran === 'month') return d.toLocaleDateString('en-GB', { month: 'short', year: '2-digit' });
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  }, [gran]);

  if (base.isLoading) return <Loading />;
  if (base.error) return <ErrorBox error={base.error} retry={() => base.refetch()} />;
  const c = base.data.counts;
  const a = an.data;
  const noViews = a && a.cards.totalViews === 0;
  return (
    <div>
      <PageHeader title={`Welcome back, ${user?.name.split(' ')[0]}`} subtitle="A live summary of your website. Every number comes from your own database – nothing is estimated or sample data." />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        {showAnalytics && (
          <>
            <Stat label="Total visits (page views)" value={a ? a.cards.totalViews : '…'} />
            <Stat label="Unique visitors" value={a ? a.cards.uniqueVisitors : '…'} />
            <Stat label="Visitors today" value={a ? a.cards.visitorsToday : '…'} />
            <Stat label="Visitors this month" value={a ? a.cards.visitorsThisMonth : '…'} />
          </>
        )}
        <Stat label="Total packages" value={c.packagesTotal} to="/admin/packages" />
        <Stat label="Active offers" value={c.activeOffers} to="/admin/offers" />
        <Stat label="Published news" value={c.newsPublished} to="/admin/news" />
        <Stat label="Total enquiries" value={c.enquiriesTotal} to="/admin/enquiries" />
        <Stat label="New enquiries" value={c.enquiriesNew} to="/admin/enquiries?status=new" tone={c.enquiriesNew ? 'text-gold-600' : undefined} />
      </div>

      {showAnalytics ? (
        <>
          <section className="a-card mt-8 p-5">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <h2 className="text-lg font-semibold">Visits over time</h2>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <div role="tablist" aria-label="Chart period" className="inline-flex rounded-lg bg-slate-100 p-1">
                  {GRAN.map(([g, l]) => <button key={g} role="tab" aria-selected={gran === g} onClick={() => pick(g)} className={`rounded-md px-3 py-1.5 text-sm font-medium ${gran === g ? 'bg-white text-midnight shadow' : 'text-slate-600'}`}>{l}</button>)}
                </div>
                <div className="flex items-center gap-2 text-sm">
                  <label className="sr-only" htmlFor="from">From</label><input id="from" type="date" className="a-input !w-auto" value={from} max={to} onChange={(e) => setFrom(e.target.value)} />
                  <span aria-hidden>→</span>
                  <label className="sr-only" htmlFor="to">To</label><input id="to" type="date" className="a-input !w-auto" value={to} min={from} max={iso(new Date())} onChange={(e) => setTo(e.target.value)} />
                </div>
              </div>
            </div>
            {a && <p className="mt-3 text-sm text-slate-500">In this period: <strong className="text-slate-800">{nf.format(a.range.views)}</strong> page views · <strong className="text-slate-800">{nf.format(a.range.visitors)}</strong> unique visitors <span className="text-slate-400">(times in {a.timezone})</span></p>}
            <div className="mt-4 h-72" role="img" aria-label="Chart of page views and unique visitors over time">
              {an.isLoading ? <Loading /> : an.error ? <ErrorBox error={an.error} /> : (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={a.series} margin={{ left: -15, right: 8, top: 8 }}>
                    <defs><linearGradient id="gv" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#315B76" stopOpacity={0.35} /><stop offset="95%" stopColor="#315B76" stopOpacity={0} /></linearGradient></defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="bucket" tickFormatter={fmtBucket} tick={{ fontSize: 12 }} minTickGap={24} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                    <Tooltip labelFormatter={(l) => fmtBucket(String(l))} />
                    <Legend />
                    <Area type="monotone" dataKey="views" name="Page views" stroke="#315B76" fill="url(#gv)" strokeWidth={2} />
                    <Area type="monotone" dataKey="visitors" name="Unique visitors" stroke="#C5A46D" fill="none" strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>
            {noViews && <p className="mt-3 rounded-lg bg-slate-50 p-3 text-sm text-slate-600">No visits have been recorded yet. Statistics start counting as soon as real visitors browse the public site (visitors who decline the privacy notice, or who use Do Not Track, are not counted).</p>}
          </section>
          {a && (
            <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
              <Table title="Top pages" rows={a.topPages} cols={[['path', 'Page'], ['views', 'Views'], ['visitors', 'Visitors']]} />
              <Table title="Popular packages" rows={a.topPackages} cols={[['title', 'Package'], ['views', 'Views']]} />
              <Table title="Traffic sources" rows={a.referrers} cols={[['source', 'Referrer'], ['views', 'Views']]} />
              <section className="a-card p-5">
                <h3 className="font-semibold text-slate-900">Devices</h3>
                {a.devices.length === 0 ? <p className="mt-3 text-sm text-slate-500">No data in this period yet.</p> : (
                  <div className="mt-3 h-48"><ResponsiveContainer width="100%" height="100%"><BarChart data={a.devices.map((d: any) => ({ ...d, visitors: Number(d.visitors) }))} layout="vertical" margin={{ left: 10 }}><XAxis type="number" allowDecimals={false} hide /><YAxis type="category" dataKey="device" width={70} tick={{ fontSize: 13 }} /><Tooltip /><Bar dataKey="visitors" name="Visitors" fill="#315B76" radius={4} /></BarChart></ResponsiveContainer></div>
                )}
              </section>
              <Table title="Countries" rows={a.countries} cols={[['country', 'Country'], ['visitors', 'Visitors']]} />
              <section className="a-card p-5">
                <h3 className="font-semibold text-slate-900">Latest enquiries</h3>
                {base.data.recentEnquiries.length === 0 ? <p className="mt-3 text-sm text-slate-500">No enquiries yet.</p> : (
                  <ul className="mt-3 divide-y divide-slate-100 text-sm">{base.data.recentEnquiries.map((e: any) => <li key={e.id} className="flex items-center justify-between gap-3 py-2"><span className="min-w-0"><Link to="/admin/enquiries" className="font-medium hover:text-himalaya">{e.fullName}</Link><span className="block truncate text-xs text-slate-500">{e.packageTitle || 'General enquiry'} · {dateTime(e.createdAt)}</span></span>{e.status === 'new' && <Badge tone="gold">New</Badge>}</li>)}</ul>
                )}
              </section>
            </div>
          )}
          <p className="mt-6 text-xs text-slate-500">Privacy note: visits are counted without cookies or stored IP addresses. Unique visitors are an anonymous, daily-rotating fingerprint; a visitor returning on another day counts once per day. Country is shown only where your hosting/CDN provides it.</p>
        </>
      ) : (
        <p className="mt-8 rounded-lg bg-slate-100 p-4 text-sm text-slate-600">Visitor statistics are available to Super Admins.</p>
      )}
      {!showAnalytics && base.data.recentEnquiries.length === 0 && <Empty title="No enquiries yet" />}
    </div>
  );
}
