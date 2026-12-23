import { query } from '../db/pool.js';
import { SETTING_DEFAULTS, SettingKey } from './defaults.js';

function deepMerge<T>(base: T, over: any): T {
  if (Array.isArray(base) || base === null || typeof base !== 'object') return (over === undefined ? base : over) as T;
  const out: any = { ...base };
  if (over && typeof over === 'object' && !Array.isArray(over)) {
    for (const [k, v] of Object.entries(over)) {
      out[k] = k in (base as any) ? deepMerge((base as any)[k], v) : v;
    }
  }
  return out;
}

let cache: { at: number; data: Map<string, any> } | null = null;
const TTL = 5_000;

export function invalidateSettingsCache() {
  cache = null;
}

async function loadAll() {
  if (cache && Date.now() - cache.at < TTL) return cache.data;
  const { rows } = await query('SELECT key, value FROM settings');
  const data = new Map<string, any>(rows.map((r) => [r.key, r.value]));
  cache = { at: Date.now(), data };
  return data;
}

export async function getSetting<K extends SettingKey>(key: K): Promise<(typeof SETTING_DEFAULTS)[K]> {
  const all = await loadAll();
  return deepMerge(SETTING_DEFAULTS[key], all.get(key)) as any;
}

export async function setSetting(key: SettingKey, value: unknown) {
  await query(
    `INSERT INTO settings(key, value, updated_at) VALUES ($1, $2::jsonb, now())
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
    [key, JSON.stringify(value)],
  );
  invalidateSettingsCache();
}
