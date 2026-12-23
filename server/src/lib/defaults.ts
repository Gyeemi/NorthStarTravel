/** Default content for the JSON "settings" documents. Everything here is editable in /admin. */
export const PLACEHOLDER = '[Placeholder – replace in Admin]';

export const DEFAULT_SITE = {
  siteName: 'North Star Travel',
  tagline: 'Journeys through the Land of the Thunder Dragon',
  domain: 'www.northstartravel.com',
  logoMediaId: null as number | null,
  footerBlurb:
    'North Star Travel designs thoughtful journeys through Bhutan – from sacred monasteries and fortress-dzongs to high Himalayan passes.',
  currency: 'USD',
  analyticsEnabled: true,
  consentBannerEnabled: true,
  licenceNote: '', // e.g. tour operator licence number - leave blank until genuine details are supplied
};

export const DEFAULT_CONTACT = {
  address: '[Office address – to be supplied]',
  phone: '[Telephone – to be supplied]',
  whatsapp: '',
  email: '',
  officeHours: '',
  mapQuery: 'Bhutan',
  social: { facebook: '', instagram: '', youtube: '', tripadvisor: '', x: '' },
};

export const DEFAULT_HOMEPAGE = {
  hero: {
    slides: [] as { mediaId: number | null; headline: string; subheadline: string; primaryLabel: string; primaryUrl: string; secondaryLabel: string; secondaryUrl: string }[],
    intervalSeconds: 7,
  },
  sections: [
    { key: 'welcome', visible: true, title: 'Welcome to North Star Travel', subtitle: '' },
    { key: 'why', visible: true, title: 'Why Travel With Us?', subtitle: '' },
    { key: 'destinations', visible: true, title: 'Featured Destinations', subtitle: 'From the Paro valley to the far east.' },
    { key: 'packages', visible: true, title: 'Popular Tour Packages', subtitle: 'Journeys shaped around culture, nature and comfort.' },
    { key: 'offers', visible: true, title: 'Exclusive Travel Offers', subtitle: 'Limited-time offers on selected journeys.' },
    { key: 'gallery', visible: true, title: 'Explore Bhutan Through Our Gallery', subtitle: '' },
    { key: 'news', visible: true, title: 'Latest News & Travel Updates', subtitle: '' },
    { key: 'testimonials', visible: true, title: 'What Our Guests Say', subtitle: '' },
    { key: 'cta', visible: true, title: 'Plan Your Next Journey', subtitle: '' },
  ] as { key: string; visible: boolean; title: string; subtitle: string }[],
  welcome: { heading: 'A warm welcome to Bhutan', body: '', imageMediaId: null as number | null },
  why: { items: [] as { title: string; text: string }[] },
  featuredPackageIds: [] as number[],
  featuredDestinationIds: [] as number[],
  banner: { enabled: false, text: '', linkLabel: '', linkUrl: '', imageMediaId: null as number | null },
  cta: { heading: 'Plan your next journey', body: '', buttonLabel: 'Plan Your Journey', buttonUrl: '/contact', imageMediaId: null as number | null },
};

export const DEFAULT_ABOUT = {
  heroMediaId: null as number | null,
  intro: PLACEHOLDER,
  story: PLACEHOLDER,
  storyImageMediaId: null as number | null,
  mission: PLACEHOLDER,
  vision: PLACEHOLDER,
  philosophy: PLACEHOLDER,
  whyChoose: [] as { title: string; text: string }[],
  teamIntro: '',
};

export const DEFAULT_SEO = {
  titleTemplate: '%s | North Star Travel',
  defaultTitle: 'North Star Travel – Tours & Travel in Bhutan',
  defaultDescription:
    'Plan your journey to Bhutan with North Star Travel: cultural tours, treks, festivals and tailor-made itineraries across the Himalayan Kingdom.',
  ogImageMediaId: null as number | null,
  googleSiteVerification: '',
  pages: {
    home: { title: '', description: '' },
    about: { title: 'About Us', description: '' },
    destinations: { title: 'Destinations in Bhutan', description: '' },
    packages: { title: 'Bhutan Tour Packages', description: '' },
    offers: { title: 'Special Offers', description: '' },
    gallery: { title: 'Gallery', description: '' },
    news: { title: 'News & Updates', description: '' },
    contact: { title: 'Contact Us', description: '' },
  } as Record<string, { title: string; description: string }>,
};

export const SETTING_DEFAULTS = {
  site: DEFAULT_SITE,
  contact: DEFAULT_CONTACT,
  homepage: DEFAULT_HOMEPAGE,
  about: DEFAULT_ABOUT,
  seo: DEFAULT_SEO,
} as const;
export type SettingKey = keyof typeof SETTING_DEFAULTS;
