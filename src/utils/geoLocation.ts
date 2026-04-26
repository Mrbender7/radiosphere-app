/**
 * Detect the user's country via IP-based geolocation (no permission required).
 * Caches the result in localStorage for 7 days to avoid hammering the APIs.
 *
 * Returns the country name in the format expected by the Radio-Browser API
 * (e.g. "The United States Of America", "Belgium", "France").
 */

const CACHE_KEY = "radiosphere_geo_country";
const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

interface CachedGeo {
  country: string;
  countryCode: string;
  timestamp: number;
}

/**
 * Mapping of common country names returned by IP services to the exact
 * value Radio-Browser indexes them under. Only entries that differ from
 * the raw IP-service name need to appear here.
 */
const COUNTRY_NAME_MAP: Record<string, string> = {
  "united states": "The United States Of America",
  "united states of america": "The United States Of America",
  "usa": "The United States Of America",
  "us": "The United States Of America",
  "united kingdom": "The United Kingdom Of Great Britain And Northern Ireland",
  "uk": "The United Kingdom Of Great Britain And Northern Ireland",
  "great britain": "The United Kingdom Of Great Britain And Northern Ireland",
  "england": "The United Kingdom Of Great Britain And Northern Ireland",
  "russia": "The Russian Federation",
  "russian federation": "The Russian Federation",
  "south korea": "Korea, Republic of",
  "korea": "Korea, Republic of",
  "north korea": "Korea, Democratic People's Republic of",
  "czech republic": "Czechia",
  "vietnam": "Viet Nam",
  "iran": "Iran, Islamic Republic of",
  "syria": "Syrian Arab Republic",
  "tanzania": "Tanzania, United Republic of",
  "venezuela": "Venezuela, Bolivarian Republic of",
  "bolivia": "Bolivia, Plurinational State of",
  "moldova": "Moldova, Republic of",
  "taiwan": "Taiwan, Province of China",
  "uae": "United Arab Emirates",
};

function normalizeCountry(name: string): string {
  const key = name.trim().toLowerCase();
  return COUNTRY_NAME_MAP[key] || name.trim();
}

function readCache(): CachedGeo | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedGeo;
    if (!parsed?.country || typeof parsed.timestamp !== "number") return null;
    if (Date.now() - parsed.timestamp > CACHE_TTL_MS) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeCache(entry: CachedGeo) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(entry));
  } catch {
    /* ignore */
  }
}

async function fetchWithTimeout(url: string, timeoutMs = 4000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function tryIpapiCo(): Promise<CachedGeo | null> {
  try {
    const res = await fetchWithTimeout("https://ipapi.co/json/");
    if (!res.ok) return null;
    const data = await res.json();
    const name = data?.country_name;
    const code = data?.country_code;
    if (!name) return null;
    return {
      country: normalizeCountry(String(name)),
      countryCode: String(code || "").toUpperCase(),
      timestamp: Date.now(),
    };
  } catch {
    return null;
  }
}

async function tryIpwhoIs(): Promise<CachedGeo | null> {
  try {
    const res = await fetchWithTimeout("https://ipwho.is/");
    if (!res.ok) return null;
    const data = await res.json();
    if (data?.success === false) return null;
    const name = data?.country;
    const code = data?.country_code;
    if (!name) return null;
    return {
      country: normalizeCountry(String(name)),
      countryCode: String(code || "").toUpperCase(),
      timestamp: Date.now(),
    };
  } catch {
    return null;
  }
}

/**
 * Detect the user's country. Returns null if all providers fail.
 * Result is cached for 7 days.
 */
export async function detectUserCountry(): Promise<{ country: string; countryCode: string } | null> {
  const cached = readCache();
  if (cached) return { country: cached.country, countryCode: cached.countryCode };

  const result = (await tryIpapiCo()) || (await tryIpwhoIs());
  if (!result) return null;

  writeCache(result);
  return { country: result.country, countryCode: result.countryCode };
}
