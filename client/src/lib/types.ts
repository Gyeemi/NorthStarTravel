export interface MediaView {
  id: number;
  kind: 'image' | 'video';
  name: string;
  url: string;
  srcset?: string;
  portraitUrl?: string;
  thumbUrl?: string;
  width: number | null;
  height: number | null;
  alt: string;
  mime: string;
  credit?: string;
  sizeBytes?: number;
  originalName?: string;
  createdAt?: string;
  inUse?: boolean;
  isDemo?: boolean;
}
export interface PackageCardData {
  id: number; slug: string; title: string; summary: string; durationDays: number; category: string;
  price: number | null; priceOnRequest: boolean; currency: string; priceNote: string; featured: boolean;
  destination: { name: string; slug: string } | null; cover: MediaView | null; isDemo: boolean;
}
export interface DestinationCardData { id: number; slug: string; name: string; tagline: string; cover: MediaView | null; bestTime: string; packageCount: number; isDemo: boolean }
export interface OfferData {
  id: number; slug: string; title: string; description: string; discountText: string; validFrom: string | null; validTo: string | null;
  image: MediaView | null; ctaLabel: string; ctaUrl: string; package: { title: string; slug: string } | null; isDemo: boolean;
}
export interface NewsCardData { id: number; slug: string; title: string; excerpt: string; cover: MediaView | null; publishedAt: string; isDemo: boolean }
export interface GalleryItemData {
  id: number; type: 'photo' | 'video'; category: string; title: string; caption: string;
  media: MediaView | null; poster: MediaView | null; embedUrl: string | null; isDemo: boolean;
}
export interface SiteInfo {
  site: { siteName: string; tagline: string; domain: string; footerBlurb: string; currency: string; consentBannerEnabled: boolean; analyticsEnabled: boolean; licenceNote: string; logo: MediaView | null };
  contact: { address: string; phone: string; whatsapp: string; email: string; officeHours: string; mapQuery: string; social: Record<string, string> };
  hasDemoContent: boolean;
  categories: string[];
  galleryCategories: string[];
}
export interface AuthUser { id: number; email: string; name: string; role: string; roleLabel: string; permissions: string[] }
