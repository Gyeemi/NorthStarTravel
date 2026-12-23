import { Badge } from './kit';
import type { ResourceConfig } from './Resource';
import { dateLong, money } from '../lib/format';

export const TOUR_CATEGORIES = ['Cultural Tours', 'Adventure Tours', 'Trekking', 'Festival Tours', 'Family Tours', 'Honeymoon Packages', 'Luxury Tours', 'Customized Tours'];
export const GALLERY_CATEGORIES = ['Landscapes', 'Culture', 'Festivals', 'Monasteries', 'Adventures', 'Tour Experiences'];

const today = () => new Date().toISOString().slice(0, 10);
const pubBadge = (on: boolean, yes = 'Published', no = 'Draft') => <Badge tone={on ? 'green' : 'amber'}>{on ? yes : no}</Badge>;
const trunc = (s: string, n = 70) => (s.length > n ? s.slice(0, n) + '…' : s);

export const destinationsConfig: ResourceConfig = {
  title: 'Destinations', noun: 'Destination', endpoint: '/api/admin/destinations', sortable: true,
  subtitle: 'The places shown on the Destinations page and the homepage. Use the arrows to change the display order.',
  heading: (i) => i.name, thumb: (i) => i.cover, publicUrl: (i) => `/destinations/${i.slug}`,
  statusBadge: (i) => pubBadge(i.published), meta: (i) => <span>{trunc(i.tagline ?? '', 60)}</span>,
  defaults: { name: '', slug: '', tagline: '', coverMediaId: null, cover: null, intro: '', experiences: [], bestTime: '', altitude: '', published: true, seoTitle: '', seoDescription: '', isDemo: false },
  fields: [
    { key: 'name', label: 'Name', type: 'text', required: true, section: 'Content' },
    { key: 'tagline', label: 'Short tagline', type: 'text', maxLength: 200 },
    { key: 'coverMediaId', view: 'cover', label: 'Cover photo', type: 'media', hint: 'Use a real photo of this destination.' },
    { key: 'intro', label: 'Introduction', type: 'textarea', rows: 7 },
    { key: 'experiences', label: 'Things to experience', type: 'strlist', placeholder: 'e.g. Hike to Tiger’s Nest Monastery' },
    { key: 'bestTime', label: 'Best time to visit', type: 'text' },
    { key: 'altitude', label: 'Altitude', type: 'text', placeholder: 'e.g. 2,200 m' },
    { key: 'published', label: 'Published', type: 'bool', hint: 'Unpublished destinations are hidden from the public site.' },
    { key: 'slug', label: 'URL slug', type: 'text', section: 'Search engines', hint: 'Leave unchanged unless you need a different web address.' },
    { key: 'seoTitle', label: 'SEO title', type: 'text', maxLength: 120, hint: 'Leave blank to use the destination name.' },
    { key: 'seoDescription', label: 'SEO description', type: 'textarea', rows: 2, maxLength: 300 },
  ],
};

export const packagesConfig: ResourceConfig = {
  title: 'Tour Packages', noun: 'Package', endpoint: '/api/admin/packages',
  subtitle: 'Create and publish tour packages. Draft packages never appear on the public site.',
  heading: (i) => i.title, thumb: (i) => i.cover, publicUrl: (i) => (i.published ? `/packages/${i.slug}` : null),
  filters: [{ key: 'category', label: 'Category', options: TOUR_CATEGORIES }, { key: 'published', label: 'Status', options: ['true', 'false'] }],
  statusBadge: (i) => <>{pubBadge(i.published)}{i.featured && <Badge tone="gold">Featured</Badge>}</>,
  meta: (i) => <span>{i.destinationName ?? 'No destination'} · {i.durationDays} days · {i.category} · {i.priceOnRequest || i.price == null ? 'Price on Request' : money(i.price, i.currency)}</span>,
  defaults: { title: '', slug: '', destinationId: null, durationDays: 5, category: 'Cultural Tours', price: null, priceOnRequest: false, currency: 'USD', priceNote: 'per person, based on twin sharing', coverMediaId: null, cover: null, gallery: [], galleryMedia: [], summary: '', description: '', itinerary: [], included: [], excluded: [], travelInfo: '', featured: false, published: false, seoTitle: '', seoDescription: '', isDemo: false },
  fields: [
    { key: 'title', label: 'Package title', type: 'text', required: true, section: 'Overview' },
    { key: 'destinationId', label: 'Main destination', type: 'lookup', lookup: 'destinations' },
    { key: 'category', label: 'Category', type: 'select', options: TOUR_CATEGORIES },
    { key: 'durationDays', label: 'Duration (days)', type: 'number' },
    { key: 'summary', label: 'Short summary', type: 'textarea', rows: 2, maxLength: 600, hint: 'Shown on package cards.' },
    { key: 'coverMediaId', view: 'cover', label: 'Cover photo', type: 'media' },
    { key: 'gallery', view: 'galleryMedia', label: 'Gallery photos', type: 'mediaMulti' },
    { key: 'priceOnRequest', label: 'Price on Request', type: 'bool', hint: 'Shows “Price on Request” instead of a price.', section: 'Pricing' },
    { key: 'price', label: 'Price from', type: 'number', showIf: (v) => !v.priceOnRequest },
    { key: 'currency', label: 'Currency', type: 'text', maxLength: 6, showIf: (v) => !v.priceOnRequest },
    { key: 'priceNote', label: 'Price note', type: 'text', maxLength: 200, showIf: (v) => !v.priceOnRequest },
    { key: 'description', label: 'Description', type: 'textarea', rows: 7, section: 'Details' },
    { key: 'itinerary', label: 'Itinerary', type: 'itinerary' },
    { key: 'included', label: 'Inclusions', type: 'strlist' },
    { key: 'excluded', label: 'Exclusions', type: 'strlist' },
    { key: 'travelInfo', label: 'Travel information', type: 'textarea', rows: 4, hint: 'Visa, best season, fitness level, what to pack…' },
    { key: 'featured', label: 'Featured on homepage', type: 'bool', section: 'Visibility' },
    { key: 'published', label: 'Published', type: 'bool', hint: 'Drafts are only visible here in the admin.' },
    { key: 'slug', label: 'URL slug', type: 'text', section: 'Search engines' },
    { key: 'seoTitle', label: 'SEO title', type: 'text', maxLength: 120 },
    { key: 'seoDescription', label: 'SEO description', type: 'textarea', rows: 2, maxLength: 300 },
  ],
};

const offerStatus = (i: any) => {
  const t = today();
  if (!i.active) return <Badge tone="amber">Inactive</Badge>;
  if (i.validTo && i.validTo < t) return <Badge tone="red">Expired – hidden</Badge>;
  if (i.validFrom && i.validFrom > t) return <Badge tone="blue">Scheduled</Badge>;
  return <Badge tone="green">Live</Badge>;
};
export const offersConfig: ResourceConfig = {
  title: 'Special Offers', noun: 'Offer', endpoint: '/api/admin/offers',
  subtitle: 'Offers are shown only while active and between their valid-from and valid-to dates; expired offers disappear automatically.',
  heading: (i) => i.title, thumb: (i) => i.image, statusBadge: offerStatus,
  meta: (i) => <span>{i.discountText}{i.validTo ? ` · until ${dateLong(i.validTo)}` : ''}{i.packageTitle ? ` · ${i.packageTitle}` : ''}</span>,
  defaults: { title: '', description: '', discountText: '', validFrom: today(), validTo: null, imageMediaId: null, image: null, packageId: null, ctaLabel: 'Enquire about this offer', ctaUrl: '', active: true, isDemo: false },
  fields: [
    { key: 'title', label: 'Offer title', type: 'text', required: true },
    { key: 'discountText', label: 'Discount / highlight', type: 'text', placeholder: 'e.g. 10% off, Free night', maxLength: 120 },
    { key: 'description', label: 'Description', type: 'textarea', rows: 4 },
    { key: 'imageMediaId', view: 'image', label: 'Offer image', type: 'media' },
    { key: 'validFrom', label: 'Valid from', type: 'date' },
    { key: 'validTo', label: 'Valid until', type: 'date', hint: 'Leave empty for no expiry. The offer is hidden after this date.' },
    { key: 'packageId', label: 'Related package', type: 'lookup', lookup: 'packages' },
    { key: 'ctaLabel', label: 'Button text', type: 'text' },
    { key: 'ctaUrl', label: 'Button link (optional)', type: 'text', hint: 'Leave empty to open the enquiry form.' },
    { key: 'active', label: 'Active', type: 'bool' },
  ],
};

export const newsConfig: ResourceConfig = {
  title: 'News & Updates', noun: 'Article', endpoint: '/api/admin/news',
  subtitle: 'Write articles in Markdown. Drafts stay private until you publish them.',
  heading: (i) => i.title, thumb: (i) => i.cover, publicUrl: (i) => (i.status === 'published' ? `/news/${i.slug}` : null),
  filters: [{ key: 'status', label: 'Status', options: ['draft', 'published'] }],
  statusBadge: (i) => pubBadge(i.status === 'published'),
  meta: (i) => <span>{i.status === 'published' && i.publishedAt ? dateLong(i.publishedAt) : 'Not published'}{i.videoUrl ? ' · video' : ''}</span>,
  defaults: { title: '', slug: '', excerpt: '', bodyMd: '', coverMediaId: null, cover: null, videoUrl: '', status: 'draft', publishedAt: null, seoTitle: '', seoDescription: '', isDemo: false },
  fields: [
    { key: 'title', label: 'Headline', type: 'text', required: true, section: 'Article' },
    { key: 'excerpt', label: 'Excerpt', type: 'textarea', rows: 2, maxLength: 500, hint: 'Shown in listings and search results.' },
    { key: 'coverMediaId', view: 'cover', label: 'Cover image', type: 'media' },
    { key: 'bodyMd', label: 'Article body', type: 'markdown' },
    { key: 'videoUrl', label: 'Embedded video (optional)', type: 'text', placeholder: 'https://www.youtube.com/watch?v=…', hint: 'YouTube or Vimeo link.' },
    { key: 'status', label: 'Status', type: 'select', options: [{ value: 'draft', label: 'Draft (private)' }, { value: 'published', label: 'Published' }], section: 'Publishing' },
    { key: 'publishedAt', label: 'Publish date', type: 'datetime', hint: 'Leave empty to publish now. A future date schedules the article.' },
    { key: 'slug', label: 'URL slug', type: 'text', section: 'Search engines' },
    { key: 'seoTitle', label: 'SEO title', type: 'text', maxLength: 120 },
    { key: 'seoDescription', label: 'SEO description', type: 'textarea', rows: 2, maxLength: 300 },
  ],
};

const galleryBase = {
  endpoint: '/api/admin/gallery', sortable: true, noun: 'Item',
  heading: (i: any) => i.title || '(untitled)',
  filters: [{ key: 'category', label: 'Category', options: GALLERY_CATEGORIES }],
  statusBadge: (i: any) => <>{pubBadge(i.published, 'Visible', 'Hidden')}<Badge tone="blue">{i.category}</Badge></>,
};
export const photoGalleryConfig: ResourceConfig = {
  ...galleryBase, title: 'Photo Gallery', noun: 'Photo', fixed: { type: 'photo' },
  subtitle: 'Photos shown in the public gallery. Reorder with the arrows; replace a photo by choosing a different file.',
  thumb: (i) => i.media,
  defaults: { type: 'photo', category: 'Landscapes', title: '', caption: '', mediaId: null, media: null, posterMediaId: null, videoUrl: '', published: true, isDemo: false },
  fields: [
    { key: 'mediaId', view: 'media', label: 'Photo', type: 'media' },
    { key: 'title', label: 'Title', type: 'text', required: true },
    { key: 'category', label: 'Category', type: 'select', options: GALLERY_CATEGORIES },
    { key: 'caption', label: 'Caption', type: 'textarea', rows: 2, maxLength: 1000 },
    { key: 'published', label: 'Visible on the public gallery', type: 'bool' },
  ],
};
export const videoGalleryConfig: ResourceConfig = {
  ...galleryBase, title: 'Video Gallery', noun: 'Video', fixed: { type: 'video' },
  subtitle: 'Upload an MP4/WEBM or link a YouTube/Vimeo video. Items without a video file or link show as placeholders.',
  thumb: (i) => i.poster ?? i.media,
  defaults: { type: 'video', category: 'Tour Experiences', title: '', caption: '', mediaId: null, media: null, posterMediaId: null, poster: null, videoUrl: '', published: true, isDemo: false },
  fields: [
    { key: 'title', label: 'Title', type: 'text', required: true },
    { key: 'category', label: 'Category', type: 'select', options: GALLERY_CATEGORIES },
    { key: 'mediaId', view: 'media', label: 'Video file (MP4 / WEBM)', type: 'mediaVideo', hint: 'Or use a YouTube / Vimeo link below.' },
    { key: 'videoUrl', label: 'YouTube / Vimeo link', type: 'text', placeholder: 'https://www.youtube.com/watch?v=…' },
    { key: 'posterMediaId', view: 'poster', label: 'Poster image', type: 'media', hint: 'Thumbnail shown before the video plays.' },
    { key: 'caption', label: 'Caption', type: 'textarea', rows: 2, maxLength: 1000 },
    { key: 'published', label: 'Visible on the public gallery', type: 'bool' },
  ],
};

export const testimonialsConfig: ResourceConfig = {
  title: 'Testimonials', noun: 'Testimonial', endpoint: '/api/admin/testimonials', sortable: true,
  subtitle: 'Only add real feedback that guests have given you permission to publish. No sample reviews are provided.',
  heading: (i) => i.guestName, thumb: (i) => i.photo, statusBadge: (i) => pubBadge(i.published, 'Visible', 'Hidden'),
  meta: (i) => <span>{i.country}{i.rating ? ` · ${'★'.repeat(i.rating)}` : ''} · “{trunc(i.quote, 60)}”</span>,
  defaults: { guestName: '', country: '', quote: '', rating: null, photoMediaId: null, photo: null, published: true },
  fields: [
    { key: 'guestName', label: 'Guest name', type: 'text', required: true },
    { key: 'country', label: 'Country', type: 'text' },
    { key: 'quote', label: 'Testimonial', type: 'textarea', rows: 5, maxLength: 2000 },
    { key: 'rating', label: 'Rating (1–5, optional)', type: 'number' },
    { key: 'photoMediaId', view: 'photo', label: 'Guest photo (optional)', type: 'media' },
    { key: 'published', label: 'Visible on the website', type: 'bool' },
  ],
};

export const teamConfig: ResourceConfig = {
  title: 'Team members', noun: 'Team member', endpoint: '/api/admin/team', sortable: true,
  heading: (i) => i.name, thumb: (i) => i.photo, statusBadge: (i) => pubBadge(i.published, 'Visible', 'Hidden'), meta: (i) => <span>{i.roleTitle}</span>,
  defaults: { name: '', roleTitle: '', bio: '', photoMediaId: null, photo: null, published: true, isDemo: false },
  fields: [
    { key: 'name', label: 'Name', type: 'text', required: true },
    { key: 'roleTitle', label: 'Role / title', type: 'text' },
    { key: 'bio', label: 'Short bio', type: 'textarea', rows: 4, maxLength: 2000 },
    { key: 'photoMediaId', view: 'photo', label: 'Photo', type: 'media' },
    { key: 'published', label: 'Visible on the About page', type: 'bool' },
  ],
};
