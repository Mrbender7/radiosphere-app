import { RadioStation, RadioProvider, SearchParams } from "@/types/radio";
import { filterStationList, isStationSafe } from "@/services/contentFilter";

const FALLBACK_MIRRORS = [
  "https://all.api.radio-browser.info",
  "https://de1.api.radio-browser.info",
  "https://fr1.api.radio-browser.info",
  "https://at1.api.radio-browser.info",
  "https://nl1.api.radio-browser.info",
  "https://fi1.api.radio-browser.info",
];

const GITHUB_FALLBACK_URL =
  "https://raw.githubusercontent.com/Mrbender7/RadioBrowserAPIBackup/refs/heads/main/data/stations.json";

const USER_AGENT = "RadioSphere/1.0";
const REQUEST_TIMEOUT_MS = 5000;
const MAX_MIRROR_ATTEMPTS = 6;

// Session-level mirror state
let cachedWorkingMirror: string | null = null;
let dynamicMirrors: string[] | null = null;
let mirrorFetchPromise: Promise<string[]> | null = null;
const blacklistedMirrors = new Map<string, number>();
const BLACKLIST_DURATION_MS = 60_000;

// GitHub fallback cache
let cachedFallbackStations: RadioStation[] | null = null;
let fallbackFetchPromise: Promise<RadioStation[]> | null = null;

function isBlacklisted(mirror: string): boolean {
  const expiry = blacklistedMirrors.get(mirror);
  if (!expiry) return false;
  if (Date.now() > expiry) {
    blacklistedMirrors.delete(mirror);
    return false;
  }
  return true;
}

function blacklistMirror(mirror: string) {
  blacklistedMirrors.set(mirror, Date.now() + BLACKLIST_DURATION_MS);
}

/** Safe JSON fetch: validates content-type, detects HTML error pages, ensures array response */
async function fetchJsonArray<T = any>(url: string, options?: RequestInit): Promise<T[]> {
  const res = await fetch(url, options);

  if (!res.ok) {
    throw new Error(`HTTP ${res.status} from ${url}`);
  }

  const contentType = res.headers.get("content-type") || "";

  if (!contentType.includes("application/json") && !contentType.includes("text/json")) {
    const text = await res.text();
    if (text.trim().startsWith("<!") || text.includes("<html")) {
      throw new Error(`[RadioService] HTML response instead of JSON from ${url} (Cloudflare/auth wall)`);
    }
    try {
      const parsed = JSON.parse(text);
      if (!Array.isArray(parsed)) throw new Error("Not an array");
      return parsed;
    } catch {
      throw new Error(`[RadioService] Unexpected format from ${url}: ${contentType}`);
    }
  }

  const data = await res.json();
  if (!Array.isArray(data)) {
    throw new Error(`[RadioService] Expected array but got ${typeof data} from ${url}`);
  }
  return data;
}

/** Create a timeout-compatible AbortSignal, merging with an optional external signal */
function createTimeoutSignal(externalSignal?: AbortSignal): AbortSignal {
  const controller = new AbortController();

  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener("abort", () => controller.abort(), { once: true });
    }
  }

  controller.signal.addEventListener("abort", () => clearTimeout(timer), { once: true });

  return controller.signal;
}

/** Fetch dynamic mirror list from Radio Browser */
async function fetchDynamicMirrors(): Promise<string[]> {
  try {
    const signal = createTimeoutSignal();
    const data = await fetchJsonArray<{ name: string; ip: string }>(
      "https://all.api.radio-browser.info/json/servers",
      { signal }
    );
    const urls = data
      .map((s: any) => `https://${s.name}`)
      .filter((u: string) => u.includes("api.radio-browser.info"));

    const merged = [...FALLBACK_MIRRORS, ...urls.filter((u: string) => !FALLBACK_MIRRORS.includes(u))];
    return merged;
  } catch (e) {
    console.warn("[RadioService] Dynamic mirror fetch failed, using fallbacks:", e);
    return FALLBACK_MIRRORS;
  }
}

/** Get mirrors, fetching dynamic list once per session */
async function getMirrors(): Promise<string[]> {
  if (dynamicMirrors) return dynamicMirrors;
  if (!mirrorFetchPromise) {
    mirrorFetchPromise = fetchDynamicMirrors().then(mirrors => {
      dynamicMirrors = mirrors;
      return mirrors;
    });
  }
  return mirrorFetchPromise;
}

/** Fetch from mirrors with prioritization, blacklisting, and bounded attempts */
async function fetchWithMirrors(path: string, params?: Record<string, string>, externalSignal?: AbortSignal): Promise<any[]> {
  const query = params ? "?" + new URLSearchParams(params).toString() : "";
  const allMirrors = await getMirrors();

  const available = allMirrors.filter(m => !isBlacklisted(m));
  if (available.length === 0) {
    blacklistedMirrors.clear();
    available.push(...allMirrors);
  }

  const mirrors = cachedWorkingMirror && available.includes(cachedWorkingMirror)
    ? [cachedWorkingMirror, ...available.filter(m => m !== cachedWorkingMirror)]
    : available;

  const toTry = mirrors.slice(0, Math.min(MAX_MIRROR_ATTEMPTS, mirrors.length));

  let lastError: Error | null = null;
  for (const mirror of toTry) {
    if (externalSignal?.aborted) {
      throw new DOMException("Aborted", "AbortError");
    }

    try {
      const signal = createTimeoutSignal(externalSignal);
      const url = `${mirror}/json/${path}${query}`;
      const data = await fetchJsonArray(url, {
        headers: { "User-Agent": USER_AGENT },
        signal,
      });
      cachedWorkingMirror = mirror;
      console.debug(`[RadioService] ✓ ${mirror} for ${path}`);
      return data;
    } catch (e) {
      const err = e instanceof Error ? e : new Error(String(e));
      if (err.name === "AbortError" && externalSignal?.aborted) {
        throw err;
      }
      console.warn(`[RadioService] ✗ ${mirror} for ${path}:`, err.message);
      blacklistMirror(mirror);
      lastError = err;
    }
  }

  throw lastError || new Error("[RadioService] All mirrors failed");
}

function normalizeStation(raw: any): RadioStation {
  return {
    id: raw.stationuuid || raw.id || "",
    name: raw.name || "Unknown",
    streamUrl: raw.url_resolved || raw.url || "",
    logo: raw.favicon || "",
    country: raw.country || "",
    countryCode: raw.countrycode || "",
    tags: raw.tags ? raw.tags.split(",").map((t: string) => t.trim()).filter(Boolean) : [],
    language: raw.language || "",
    codec: raw.codec || "",
    bitrate: raw.bitrate || 0,
    votes: raw.votes || 0,
    homepage: raw.homepage || "",
  };
}

// ─── GitHub Fallback ───────────────────────────────────────────────

/** Fetch and cache the full static station list from GitHub */
async function getFallbackStations(): Promise<RadioStation[]> {
  if (cachedFallbackStations) return cachedFallbackStations;

  if (!fallbackFetchPromise) {
    fallbackFetchPromise = (async () => {
      console.warn("[RadioService] ⚠ API offline — loading GitHub fallback database…");
      const res = await fetch(GITHUB_FALLBACK_URL);
      if (!res.ok) throw new Error(`GitHub fallback HTTP ${res.status}`);
      const raw: any[] = await res.json();
      const stations = (Array.isArray(raw) ? raw : []).map(normalizeStation);
      cachedFallbackStations = stations;
      console.info(`[RadioService] ✓ Fallback loaded: ${stations.length} stations`);
      return stations;
    })();
  }

  return fallbackFetchPromise;
}

/** Client-side search/filter on the static fallback data */
function filterFallbackStations(
  stations: RadioStation[],
  params: {
    name?: string;
    tag?: string;
    tagList?: string;
    country?: string;
    language?: string;
    limit?: number;
    offset?: number;
    order?: string;
    reverse?: string;
  }
): RadioStation[] {
  let results = stations.filter(s => s.streamUrl); // only playable

  if (params.name) {
    const q = params.name.trim().toLowerCase();
    results = results.filter(s => s.name.toLowerCase().includes(q));
  }

  if (params.tag) {
    const t = params.tag.trim().toLowerCase();
    results = results.filter(s => s.tags.some(st => st.toLowerCase().includes(t)));
  }

  if (params.tagList) {
    const tags = params.tagList.split(",").map(t => t.trim().toLowerCase()).filter(Boolean);
    if (tags.length > 0) {
      results = results.filter(s =>
        tags.some(t => s.tags.some(st => st.toLowerCase().includes(t)))
      );
    }
  }

  if (params.country) {
    const c = params.country.trim().toLowerCase();
    results = results.filter(s => s.country.toLowerCase() === c);
  }

  if (params.language) {
    const l = params.language.trim().toLowerCase();
    results = results.filter(s => s.language.toLowerCase().includes(l));
  }

  // Sort
  const order = params.order || "votes";
  const desc = params.reverse !== "false";
  results.sort((a, b) => {
    let va: any = (a as any)[order];
    let vb: any = (b as any)[order];
    if (typeof va === "string") va = va.toLowerCase();
    if (typeof vb === "string") vb = vb.toLowerCase();
    if (va < vb) return desc ? 1 : -1;
    if (va > vb) return desc ? -1 : 1;
    return 0;
  });

  const offset = params.offset || 0;
  const limit = params.limit || 30;
  return results.slice(offset, offset + limit);
}

/** Get top stations from fallback (sorted by votes) */
function fallbackTopStations(stations: RadioStation[], limit: number): RadioStation[] {
  return filterFallbackStations(stations, { order: "votes", reverse: "true", limit });
}

/** Get stations by tag from fallback */
function fallbackByTag(stations: RadioStation[], tag: string, limit: number): RadioStation[] {
  return filterFallbackStations(stations, { tag, order: "votes", reverse: "true", limit });
}

/** Get stations by country from fallback */
function fallbackByCountry(stations: RadioStation[], country: string, limit: number): RadioStation[] {
  return filterFallbackStations(stations, { country, order: "votes", reverse: "true", limit });
}

// ─── Public API ────────────────────────────────────────────────────

/** Search station by exact stream URL */
export async function searchStationByUrl(streamUrl: string): Promise<RadioStation | null> {
  const filterOne = (s: RadioStation | null) => (s && isStationSafe(s) ? s : null);
  try {
    const data = await fetchWithMirrors("stations/byurl", { url: streamUrl, limit: "1" });
    if (data.length > 0) return filterOne(normalizeStation(data[0]));
    const data2 = await fetchWithMirrors("stations/search", { url: streamUrl, limit: "1" });
    if (data2.length > 0) return filterOne(normalizeStation(data2[0]));
    return null;
  } catch {
    // Fallback: search in static DB
    try {
      const fb = await getFallbackStations();
      return filterOne(fb.find(s => s.streamUrl === streamUrl) || null);
    } catch {
      return null;
    }
  }
}

/** Notify Radio Browser that a station was clicked */
export async function reportStationClick(stationuuid: string): Promise<void> {
  if (!stationuuid) return;
  try {
    const mirror = cachedWorkingMirror || FALLBACK_MIRRORS[0];
    await fetch(`${mirror}/json/url/${stationuuid}`, {
      headers: { "User-Agent": USER_AGENT },
    });
  } catch {
    // Best-effort
  }
}

export interface CountryInfo {
  name: string;
  iso_3166_1: string;
  stationcount: number;
}

export async function getCountries(signal?: AbortSignal): Promise<CountryInfo[]> {
  try {
    const data = await fetchWithMirrors("countries", { order: "name", reverse: "false" }, signal);
    return data
      .filter((c: any) => c.name && c.iso_3166_1 && c.stationcount > 0)
      .map((c: any) => ({ name: c.name, iso_3166_1: c.iso_3166_1, stationcount: c.stationcount }))
      .sort((a: CountryInfo, b: CountryInfo) => a.name.localeCompare(b.name));
  } catch (apiErr) {
    // Fallback: extract unique countries from static DB
    console.warn("[RadioService] getCountries API failed, using fallback", apiErr);
    try {
      const fb = await getFallbackStations();
      const countMap = new Map<string, { name: string; code: string; count: number }>();
      for (const s of fb) {
        if (!s.country) continue;
        const existing = countMap.get(s.country);
        if (existing) {
          existing.count++;
        } else {
          countMap.set(s.country, { name: s.country, code: s.countryCode || "", count: 1 });
        }
      }
      return Array.from(countMap.values())
        .map(c => ({ name: c.name, iso_3166_1: c.code, stationcount: c.count }))
        .sort((a, b) => a.name.localeCompare(b.name));
    } catch {
      return [];
    }
  }
}

export const radioBrowserProvider: RadioProvider = {
  async searchStations(params: SearchParams): Promise<RadioStation[]> {
    try {
      const query: Record<string, string> = {
        limit: String(params.limit || 30),
        offset: String(params.offset || 0),
        order: params.order || "votes",
        reverse: params.reverse ?? "true",
        hidebroken: "true",
      };
      if (params.name) query.name = params.name.trim();
      if (params.country) query.country = params.country;
      if (params.tag) query.tag = params.tag.trim().toLowerCase();
      if (params.tagList) query.tagList = params.tagList.trim().toLowerCase();
      if (params.language) query.language = params.language;

      const data = await fetchWithMirrors("stations/search", query, params.signal);
      return filterStationList(data.map(normalizeStation));
    } catch (apiErr) {
      if (apiErr instanceof DOMException && apiErr.name === "AbortError") throw apiErr;
      console.warn("[RadioService] searchStations API failed, using fallback", apiErr);
      const fb = await getFallbackStations();
      return filterStationList(filterFallbackStations(fb, {
        name: params.name,
        tag: params.tag,
        tagList: params.tagList,
        country: params.country,
        language: params.language,
        limit: params.limit,
        offset: params.offset,
        order: params.order,
        reverse: params.reverse,
      }));
    }
  },

  async getTopStations(limit = 20): Promise<RadioStation[]> {
    try {
      const data = await fetchWithMirrors("stations/topvote", { limit: String(limit), hidebroken: "true" });
      return filterStationList(data.map(normalizeStation));
    } catch (apiErr) {
      console.warn("[RadioService] getTopStations API failed, using fallback", apiErr);
      const fb = await getFallbackStations();
      return filterStationList(fallbackTopStations(fb, limit));
    }
  },

  async getStationsByTag(tag: string, limit = 20): Promise<RadioStation[]> {
    try {
      const data = await fetchWithMirrors("stations/bytag/" + encodeURIComponent(tag), { limit: String(limit), order: "votes", reverse: "true", hidebroken: "true" });
      return filterStationList(data.map(normalizeStation));
    } catch (apiErr) {
      console.warn("[RadioService] getStationsByTag API failed, using fallback", apiErr);
      const fb = await getFallbackStations();
      return filterStationList(fallbackByTag(fb, tag, limit));
    }
  },

  async getStationsByCountry(country: string, limit = 20): Promise<RadioStation[]> {
    try {
      const data = await fetchWithMirrors("stations/bycountry/" + encodeURIComponent(country), { limit: String(limit), order: "votes", reverse: "true", hidebroken: "true" });
      return filterStationList(data.map(normalizeStation));
    } catch (apiErr) {
      console.warn("[RadioService] getStationsByCountry API failed, using fallback", apiErr);
      const fb = await getFallbackStations();
      return filterStationList(fallbackByCountry(fb, country, limit));
    }
  },
};

/** Fetch the live total station count from Radio Browser /json/stats across mirrors. */
export async function fetchStationCount(externalSignal?: AbortSignal): Promise<number | null> {
  const allMirrors = await getMirrors();
  const available = allMirrors.filter(m => !isBlacklisted(m));
  const pool = available.length > 0 ? available : allMirrors;
  const mirrors = cachedWorkingMirror && pool.includes(cachedWorkingMirror)
    ? [cachedWorkingMirror, ...pool.filter(m => m !== cachedWorkingMirror)]
    : pool;

  for (const mirror of mirrors.slice(0, Math.min(MAX_MIRROR_ATTEMPTS, mirrors.length))) {
    if (externalSignal?.aborted) return null;
    try {
      const signal = createTimeoutSignal(externalSignal);
      const res = await fetch(`${mirror}/json/stats`, {
        headers: { "User-Agent": USER_AGENT },
        signal,
      });
      if (!res.ok) continue;
      const data = await res.json();
      const count = typeof data?.stations === "number" ? Math.round(data.stations) : NaN;
      if (Number.isFinite(count) && count > 0) {
        cachedWorkingMirror = mirror;
        return count;
      }
    } catch {
      // Try next mirror silently
    }
  }
  return null;
}

/** Load the full public record on demand; never include another station's data. */
export async function fetchStationDetails(id: string, signal?: AbortSignal): Promise<Record<string, unknown> | null> {
  if (!id) return null;
  const records = await fetchWithMirrors(`stations/byuuid/${encodeURIComponent(id)}`, undefined, signal);
  return records.find(record => record.stationuuid === id) ?? null;
}
