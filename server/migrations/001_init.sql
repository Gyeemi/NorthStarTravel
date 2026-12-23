-- North Star Travel: initial schema -------------------------------------------------

CREATE TABLE users (
  id            serial PRIMARY KEY,
  email         text NOT NULL,
  name          text NOT NULL,
  password_hash text NOT NULL,
  role          text NOT NULL DEFAULT 'content_admin',
  active        boolean NOT NULL DEFAULT true,
  failed_logins int NOT NULL DEFAULT 0,
  locked_until  timestamptz,
  last_login_at timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX users_email_lower_idx ON users (lower(email));

CREATE TABLE password_resets (
  id         serial PRIMARY KEY,
  user_id    int NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  used_at    timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- express-session store (connect-pg-simple schema)
CREATE TABLE user_sessions (
  sid    varchar NOT NULL PRIMARY KEY,
  sess   json NOT NULL,
  expire timestamp(6) NOT NULL
);
CREATE INDEX user_sessions_expire_idx ON user_sessions (expire);

-- Media library: files live on disk / S3, never in the database ------------------
CREATE TABLE media (
  id            serial PRIMARY KEY,
  kind          text NOT NULL CHECK (kind IN ('image','video')),
  name          text NOT NULL,              -- display / rename-able name
  original_name text NOT NULL,
  mime          text NOT NULL,
  size_bytes    bigint NOT NULL,
  width         int,
  height        int,
  storage_key   text NOT NULL,              -- main file key
  variants      jsonb NOT NULL DEFAULT '{}'::jsonb, -- {"480":"key",...,"portrait":"key","thumb":"key"}
  alt_text      text NOT NULL DEFAULT '',
  credit        text NOT NULL DEFAULT '',   -- photographer / licence note
  source_url    text NOT NULL DEFAULT '',
  is_demo       boolean NOT NULL DEFAULT false,
  uploaded_by   int REFERENCES users(id) ON DELETE SET NULL,
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX media_kind_idx ON media(kind);

-- Free-form site configuration documents (site, contact, homepage, about, seo) -----
CREATE TABLE settings (
  key        text PRIMARY KEY,
  value      jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE destinations (
  id              serial PRIMARY KEY,
  slug            text NOT NULL UNIQUE,
  name            text NOT NULL,
  tagline         text NOT NULL DEFAULT '',
  cover_media_id  int REFERENCES media(id) ON DELETE SET NULL,
  intro           text NOT NULL DEFAULT '',
  experiences     jsonb NOT NULL DEFAULT '[]'::jsonb,   -- string[]
  best_time       text NOT NULL DEFAULT '',
  altitude        text NOT NULL DEFAULT '',
  sort_order      int NOT NULL DEFAULT 0,
  published       boolean NOT NULL DEFAULT true,
  seo_title       text NOT NULL DEFAULT '',
  seo_description text NOT NULL DEFAULT '',
  is_demo         boolean NOT NULL DEFAULT false,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE packages (
  id               serial PRIMARY KEY,
  slug             text NOT NULL UNIQUE,
  title            text NOT NULL,
  destination_id   int REFERENCES destinations(id) ON DELETE SET NULL,
  duration_days    int NOT NULL CHECK (duration_days > 0),
  category         text NOT NULL,
  price            numeric(12,2),
  price_on_request boolean NOT NULL DEFAULT false,
  currency         text NOT NULL DEFAULT 'USD',
  price_note       text NOT NULL DEFAULT '',
  cover_media_id   int REFERENCES media(id) ON DELETE SET NULL,
  gallery          jsonb NOT NULL DEFAULT '[]'::jsonb,    -- media id[]
  summary          text NOT NULL DEFAULT '',
  description      text NOT NULL DEFAULT '',
  itinerary        jsonb NOT NULL DEFAULT '[]'::jsonb,    -- [{day,title,description}]
  included         jsonb NOT NULL DEFAULT '[]'::jsonb,
  excluded         jsonb NOT NULL DEFAULT '[]'::jsonb,
  travel_info      text NOT NULL DEFAULT '',
  featured         boolean NOT NULL DEFAULT false,
  published        boolean NOT NULL DEFAULT false,
  seo_title        text NOT NULL DEFAULT '',
  seo_description  text NOT NULL DEFAULT '',
  is_demo          boolean NOT NULL DEFAULT false,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX packages_dest_idx ON packages(destination_id);

CREATE TABLE offers (
  id             serial PRIMARY KEY,
  slug           text NOT NULL UNIQUE,
  title          text NOT NULL,
  description    text NOT NULL DEFAULT '',
  discount_text  text NOT NULL DEFAULT '',
  valid_from     date,
  valid_to       date,
  image_media_id int REFERENCES media(id) ON DELETE SET NULL,
  package_id     int REFERENCES packages(id) ON DELETE SET NULL,
  cta_label      text NOT NULL DEFAULT 'Enquire about this offer',
  cta_url        text NOT NULL DEFAULT '',
  active         boolean NOT NULL DEFAULT true,
  is_demo        boolean NOT NULL DEFAULT false,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE news (
  id              serial PRIMARY KEY,
  slug            text NOT NULL UNIQUE,
  title           text NOT NULL,
  excerpt         text NOT NULL DEFAULT '',
  body_md         text NOT NULL DEFAULT '',
  body_html       text NOT NULL DEFAULT '',
  cover_media_id  int REFERENCES media(id) ON DELETE SET NULL,
  video_url       text NOT NULL DEFAULT '',
  status          text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published')),
  published_at    timestamptz,
  seo_title       text NOT NULL DEFAULT '',
  seo_description text NOT NULL DEFAULT '',
  is_demo         boolean NOT NULL DEFAULT false,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE gallery_items (
  id              serial PRIMARY KEY,
  type            text NOT NULL CHECK (type IN ('photo','video')),
  category        text NOT NULL,
  title           text NOT NULL DEFAULT '',
  caption         text NOT NULL DEFAULT '',
  media_id        int REFERENCES media(id) ON DELETE SET NULL,   -- photo, or uploaded video file
  poster_media_id int REFERENCES media(id) ON DELETE SET NULL,   -- video poster image
  video_url       text NOT NULL DEFAULT '',                      -- optional YouTube/Vimeo URL
  sort_order      int NOT NULL DEFAULT 0,
  published       boolean NOT NULL DEFAULT true,
  is_demo         boolean NOT NULL DEFAULT false,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE testimonials (
  id              serial PRIMARY KEY,
  guest_name      text NOT NULL,
  country         text NOT NULL DEFAULT '',
  quote           text NOT NULL,
  rating          int CHECK (rating BETWEEN 1 AND 5),
  photo_media_id  int REFERENCES media(id) ON DELETE SET NULL,
  sort_order      int NOT NULL DEFAULT 0,
  published       boolean NOT NULL DEFAULT false,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE team_members (
  id              serial PRIMARY KEY,
  name            text NOT NULL,
  role_title      text NOT NULL DEFAULT '',
  bio             text NOT NULL DEFAULT '',
  photo_media_id  int REFERENCES media(id) ON DELETE SET NULL,
  sort_order      int NOT NULL DEFAULT 0,
  published       boolean NOT NULL DEFAULT true,
  is_demo         boolean NOT NULL DEFAULT false,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE enquiries (
  id            serial PRIMARY KEY,
  full_name     text NOT NULL,
  email         text NOT NULL,
  phone         text NOT NULL DEFAULT '',
  country       text NOT NULL DEFAULT '',
  travel_dates  text NOT NULL DEFAULT '',
  travellers    int,
  package_id    int REFERENCES packages(id) ON DELETE SET NULL,
  package_title text NOT NULL DEFAULT '',
  message       text NOT NULL DEFAULT '',
  status        text NOT NULL DEFAULT 'new' CHECK (status IN ('new','contacted','in_progress','completed')),
  admin_notes   text NOT NULL DEFAULT '',
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX enquiries_status_idx ON enquiries(status, created_at DESC);

-- Privacy-conscious first-party analytics: no IP address, no raw user-agent, no cookies.
-- visitor_hash = HMAC(daily-rotating salt, ip|user-agent), so it cannot be linked across days.
CREATE TABLE pageviews (
  id            bigserial PRIMARY KEY,
  ts            timestamptz NOT NULL DEFAULT now(),
  day           date NOT NULL DEFAULT (now() AT TIME ZONE 'UTC')::date,
  path          text NOT NULL,
  page_type     text NOT NULL DEFAULT 'page',  -- home|package|destination|news|offers|gallery|about|contact|page
  ref_id        int,                           -- package/destination/news id where relevant
  ref_title     text,
  visitor_hash  text NOT NULL,
  referrer_host text,                          -- null = direct
  device        text NOT NULL DEFAULT 'desktop',
  country       text
);
CREATE INDEX pageviews_ts_idx ON pageviews(ts);
CREATE INDEX pageviews_day_visitor_idx ON pageviews(day, visitor_hash);
CREATE INDEX pageviews_path_idx ON pageviews(path);
