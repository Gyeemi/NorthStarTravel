import { useCallback, useEffect, useRef } from 'react';
import type { GalleryItemData, MediaView } from '../lib/types';

export type LightboxItem = { type: 'photo' | 'video'; title?: string; caption?: string; media: MediaView | null; poster?: MediaView | null; embedUrl?: string | null };

export const fromGallery = (g: GalleryItemData): LightboxItem => ({ type: g.type, title: g.title, caption: g.caption, media: g.media, poster: g.poster, embedUrl: g.embedUrl });

export default function Lightbox({ items, index, onClose, onIndex }: { items: LightboxItem[]; index: number; onClose: () => void; onIndex: (i: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const item = items[index];
  const prev = useCallback(() => onIndex((index - 1 + items.length) % items.length), [index, items.length, onIndex]);
  const next = useCallback(() => onIndex((index + 1) % items.length), [index, items.length, onIndex]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') prev();
      if (e.key === 'ArrowRight') next();
    };
    window.addEventListener('keydown', key);
    document.body.style.overflow = 'hidden';
    ref.current?.focus();
    return () => {
      window.removeEventListener('keydown', key);
      document.body.style.overflow = '';
    };
  }, [onClose, prev, next]);
  const touch = useRef<number | null>(null);
  if (!item) return null;
  const btn = 'absolute grid h-12 w-12 place-items-center rounded-full bg-white/10 text-2xl text-white backdrop-blur transition hover:bg-white/25';
  return (
    <div
      ref={ref}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label={item.title || 'Gallery viewer'}
      className="fixed inset-0 z-[60] flex flex-col bg-black/95 outline-none"
      onTouchStart={(e) => (touch.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touch.current === null) return;
        const dx = e.changedTouches[0].clientX - touch.current;
        if (Math.abs(dx) > 60) (dx > 0 ? prev : next)();
        touch.current = null;
      }}
    >
      <div className="relative flex min-h-0 flex-1 items-center justify-center p-4 sm:p-10" onClick={onClose}>
        <div className="flex max-h-full w-full max-w-6xl items-center justify-center" onClick={(e) => e.stopPropagation()}>
          {item.type === 'photo' && item.media && <img src={item.media.url} srcSet={item.media.srcset} sizes="100vw" alt={item.media.alt || item.title || ''} className="max-h-[78vh] w-auto max-w-full rounded-lg object-contain" />}
          {item.type === 'video' && item.embedUrl && (
            <div className="aspect-video w-full max-w-4xl"><iframe src={item.embedUrl} title={item.title || 'Video'} className="h-full w-full rounded-lg" allow="accelerometer; autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" /></div>
          )}
          {item.type === 'video' && !item.embedUrl && item.media && (
            <video src={item.media.url} poster={item.poster?.url} controls autoPlay playsInline className="max-h-[78vh] w-auto max-w-full rounded-lg bg-black" />
          )}
          {item.type === 'video' && !item.embedUrl && !item.media && (
            <div className="max-w-md rounded-2xl bg-white/10 p-8 text-center text-white">
              <p className="font-serif text-2xl">Video coming soon</p>
              <p className="mt-2 text-sm text-white/70">This is a placeholder. The video will appear here once it has been added.</p>
            </div>
          )}
        </div>
        <button className={`${btn} right-3 top-3 sm:right-6 sm:top-6`} onClick={onClose} aria-label="Close viewer">×</button>
        {items.length > 1 && (
          <>
            <button className={`${btn} left-2 top-1/2 -translate-y-1/2 sm:left-6`} onClick={(e) => { e.stopPropagation(); prev(); }} aria-label="Previous">‹</button>
            <button className={`${btn} right-2 top-1/2 -translate-y-1/2 sm:right-6`} onClick={(e) => { e.stopPropagation(); next(); }} aria-label="Next">›</button>
          </>
        )}
      </div>
      <div className="px-6 pb-6 text-center text-white">
        {item.title && <p className="font-serif text-xl">{item.title}</p>}
        {item.caption && <p className="mt-1 text-sm text-white/70">{item.caption}</p>}
        <p className="mt-2 text-xs text-white/40">{index + 1} / {items.length}</p>
      </div>
    </div>
  );
}
