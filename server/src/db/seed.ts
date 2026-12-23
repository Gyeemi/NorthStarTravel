import fs from 'node:fs';
import path from 'node:path';
import { pool, query } from './pool.js';
import { migrate } from './migrate.js';
import { SERVER_ROOT } from '../config.js';
import { storeFromPath } from '../lib/media.js';
import { renderMarkdown } from '../lib/markdown.js';
import { slugify } from '../lib/util.js';
import { setSetting } from '../lib/settings.js';
import { DEFAULT_HOMEPAGE, DEFAULT_ABOUT, PLACEHOLDER } from '../lib/defaults.js';
import { DESTINATIONS, GALLERY, IMAGES, NEWS, OFFERS, PACKAGES, TEAM, VIDEO_PLACEHOLDERS } from './seedData.js';
import { logger } from '../lib/logger.js';

const IMG_DIR = path.join(SERVER_ROOT, 'seed', 'images');

export async function seedDemo(opts: { force?: boolean } = {}): Promise<boolean> {
  await migrate();
  const existing = (await query('SELECT (SELECT count(*) FROM destinations) + (SELECT count(*) FROM packages) AS n')).rows[0].n;
  if (existing > 0 && !opts.force) return false;

  // 1. photos -> through the real upload/optimisation pipeline
  const media: Record<string, number> = {};
  for (const img of IMAGES) {
    const file = path.join(IMG_DIR, img.file + '.jpg');
    if (!fs.existsSync(file)) throw new Error(`Missing seed image ${file}`);
    const s = await storeFromPath(file);
    const { rows } = await query(
      `INSERT INTO media (kind,name,original_name,mime,size_bytes,width,height,storage_key,variants,alt_text,credit,source_url,is_demo)
       VALUES ('image',$1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9,$10,$11,true) RETURNING id`,
      [img.name, img.file + '.jpg', s.mime, s.sizeBytes, s.width, s.height, s.storageKey, JSON.stringify(s.variants), img.alt, img.credit, img.source],
    );
    media[img.file] = rows[0].id;
  }

  // 2. destinations
  const dest: Record<string, number> = {};
  let order = 1;
  for (const d of DESTINATIONS) {
    const { rows } = await query(
      `INSERT INTO destinations (slug,name,tagline,cover_media_id,intro,experiences,best_time,altitude,sort_order,published,is_demo)
       VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7,$8,$9,true,true) RETURNING id`,
      [slugify(d.name), d.name, d.tagline, media[d.cover], d.intro, JSON.stringify(d.experiences), d.bestTime, d.altitude, order++],
    );
    dest[d.name] = rows[0].id;
  }

  // 3. packages
  const pkg: Record<string, number> = {};
  for (const p of PACKAGES) {
    const { rows } = await query(
      `INSERT INTO packages (slug,title,destination_id,duration_days,category,price,price_on_request,currency,price_note,cover_media_id,gallery,summary,description,itinerary,included,excluded,travel_info,featured,published,is_demo)
       VALUES ($1,$2,$3,$4,$5,$6,$7,'USD',$8,$9,$10::jsonb,$11,$12,$13::jsonb,$14::jsonb,$15::jsonb,$16,$17,true,true) RETURNING id`,
      [
        slugify(p.title), p.title, dest[p.dest], p.days, p.cat, p.price, p.price === null,
        p.price === null ? '' : 'Sample price per person, twin share',
        media[p.cover], JSON.stringify(p.gallery.map((g) => media[g])), p.summary, p.description,
        JSON.stringify(p.itinerary), JSON.stringify(p.included), JSON.stringify(p.excluded), p.travelInfo, p.featured,
      ],
    );
    pkg[p.title] = rows[0].id;
  }

  // 4. offers (dates relative to install day)
  const day = (offset: number) => new Date(Date.now() + offset * 86400_000).toISOString().slice(0, 10);
  for (const o of OFFERS) {
    await query(
      `INSERT INTO offers (slug,title,description,discount_text,valid_from,valid_to,image_media_id,package_id,cta_label,active,is_demo)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'Enquire about this offer',true,true)`,
      [slugify(o.title), o.title, o.description, o.discount, day(o.fromDays), day(o.toDays), media[o.image], pkg[o.pkg]],
    );
  }

  // 5. news
  for (const n of NEWS) {
    const at = new Date(Date.now() - n.daysAgo * 86400_000).toISOString();
    await query(
      `INSERT INTO news (slug,title,excerpt,body_md,body_html,cover_media_id,status,published_at,is_demo)
       VALUES ($1,$2,$3,$4,$5,$6,'published',$7,true)`,
      [slugify(n.title), n.title, n.excerpt, n.md, renderMarkdown(n.md), media[n.cover], at],
    );
  }

  // 6. gallery
  let g = 1;
  for (const it of GALLERY) {
    await query(
      `INSERT INTO gallery_items (type,category,title,media_id,sort_order,published,is_demo) VALUES ('photo',$1,$2,$3,$4,true,true)`,
      [it.cat, it.title, media[it.file], g++],
    );
  }
  for (const v of VIDEO_PLACEHOLDERS) {
    await query(
      `INSERT INTO gallery_items (type,category,title,caption,poster_media_id,sort_order,published,is_demo)
       VALUES ('video',$1,$2,'Placeholder – upload a video in the Media Manager or paste a YouTube/Vimeo link, then select it here.',$3,$4,true,true)`,
      [v.cat, v.title, media[v.poster], g++],
    );
  }

  // 7. team placeholders
  let t = 1;
  for (const m of TEAM) {
    await query(`INSERT INTO team_members (name,role_title,bio,sort_order,published,is_demo) VALUES ($1,$2,$3,$4,true,true)`, [m.name, m.role, PLACEHOLDER + ' Add a short, genuine biography.', t++]);
  }

  // 8. homepage + about documents
  const hp = structuredClone(DEFAULT_HOMEPAGE);
  hp.hero.slides = [
    { mediaId: media['tigers-nest-taktsang'], headline: 'Discover Bhutan. Experience the Extraordinary.', subheadline: 'Journey through the breathtaking landscapes, rich traditions, and timeless beauty of the Himalayan Kingdom.', primaryLabel: 'Explore Bhutan', primaryUrl: '/destinations', secondaryLabel: 'Plan Your Journey', secondaryUrl: '/contact' },
    { mediaId: media['dochula-pass-108-chortens'], headline: 'Where prayer flags meet the Himalaya', subheadline: 'Cross Dochula Pass, walk among 108 memorial chortens and look out over the eastern Himalaya.', primaryLabel: 'View Tour Packages', primaryUrl: '/packages', secondaryLabel: 'Plan Your Journey', secondaryUrl: '/contact' },
    { mediaId: media['punakha-dzong'], headline: 'Fortress-monasteries of the Dragon Kingdom', subheadline: 'From Punakha’s river-side dzong to the high valleys of Bumthang – culture at every turn.', primaryLabel: 'Explore Destinations', primaryUrl: '/destinations', secondaryLabel: 'Special Offers', secondaryUrl: '/offers' },
  ];
  hp.welcome = {
    heading: 'A warm welcome to Bhutan',
    body: 'North Star Travel plans journeys across Bhutan – from the monasteries and valleys of the west to the quiet far east. This text is sample content: replace it from Admin → Manage Homepage with your own welcome message.',
    imageMediaId: media['bhutanese-architecture'],
  };
  hp.why.items = [
    { title: 'Local knowledge', text: 'Itineraries shaped around Bhutan’s valleys, festivals and seasons. (Sample text)' },
    { title: 'Tailor-made journeys', text: 'Every package can be adapted to your pace, interests and group. (Sample text)' },
    { title: 'Responsible travel', text: 'Travel that respects local communities, culture and the environment. (Sample text)' },
    { title: 'Personal support', text: 'A real person to answer your questions before, during and after your trip. (Sample text)' },
  ];
  hp.featuredPackageIds = [];
  hp.featuredDestinationIds = ['Paro', 'Thimphu', 'Punakha', 'Phobjikha', 'Bumthang', 'Haa'].map((n) => dest[n]);
  hp.cta = { heading: 'Plan your next journey', body: 'Tell us when you would like to travel and what you hope to experience. We will help you shape the rest.', buttonLabel: 'Plan Your Journey', buttonUrl: '/contact', imageMediaId: media['prayer-flags-paro'] };
  await setSetting('homepage', hp);

  const about = structuredClone(DEFAULT_ABOUT);
  about.heroMediaId = media['paro-valley-rinpung-dzong'];
  about.storyImageMediaId = media['bhutanese-architecture'];
  about.whyChoose = [
    { title: 'Personal planning', text: 'Replace with the reasons guests choose your company. (Placeholder)' },
    { title: 'Experienced guides', text: 'Replace with genuine details about your guides. (Placeholder)' },
    { title: 'Flexible itineraries', text: 'Replace with how you adapt journeys. (Placeholder)' },
  ];
  about.teamIntro = 'Meet the people who will plan and guide your journey. (Placeholder)';
  await setSetting('about', about);

  const seo = (await import('../lib/settings.js')).getSetting;
  const s = await seo('seo');
  s.ogImageMediaId = media['tigers-nest-taktsang'];
  await setSetting('seo', s);

  logger.info('demo content seeded');
  return true;
}

if (process.argv[1]?.match(/seed\.(ts|js)$/)) {
  seedDemo({ force: process.argv.includes('--force') })
    .then((did) => {
      console.log(did ? 'Demo content installed.' : 'Content already exists – nothing seeded (use --force to add demo content anyway).');
      return pool.end();
    })
    .catch((e) => {
      console.error(e);
      process.exit(1);
    });
}
