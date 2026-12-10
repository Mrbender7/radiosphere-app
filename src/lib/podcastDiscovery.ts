// Radio Sphere → Podcast Sphere bridge: is there a replay / podcast for this radio station?
// Pure rules (tested) + one iTunes Search call (JSONP, no key), kept 7 days per station on the device.

export interface PodcastMatch {
  id: number;
  title: string;
  author: string;
  artwork: string;
  feedUrl: string;
}

export interface ItunesPodcast {
  collectionId?: number;
  trackId?: number;
  collectionName?: string;
  trackName?: string;
  artistName?: string;
  artworkUrl100?: string;
  artworkUrl600?: string;
  feedUrl?: string;
  releaseDate?: string;
}

export const PODCAST_SPHERE_PACKAGE = "com.fhm.podcastsphere";
export const PODCAST_SPHERE_STORE_URL = `https://play.google.com/store/apps/details?id=${PODCAST_SPHERE_PACKAGE}`;
export const PODCAST_CACHE_KEY = "radiosphere_podcast_cache";
export const PODCAST_CACHE_MS = 7 * 24 * 60 * 60 * 1000;
export const PODCAST_MAX_AGE_DAYS = 120;
const CACHE_MAX_ENTRIES = 200;
const JSONP_TIMEOUT_MS = 10_000;

/** Technical words a station adds to its name; they never belong to a podcast's name. */
const NOISE = new Set([
  "fm", "am", "dab", "hd", "hq", "live", "stream", "streaming", "online", "webradio", "official",
  "officiel", "direct", "mp3", "aac", "ogg", "opus", "kbps", "kbit", "mhz", "khz", "stereo",
]);

/** Words too common to identify a station on their own. */
const GENERIC = new Set([
  "radio", "the", "le", "la", "les", "de", "du", "des", "el", "los", "las", "der", "die", "das",
  "and", "et", "music", "musique", "musik", "musica", "hits", "hit", "channel", "station", "web",
  "main", "one", "top", "best", "mix", "news", "info", "plus",
]);

function normalize(text: string): string {
  return (text || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/** Station name without its technical clutter: "NRJ 100.3 FM (128k MP3) - Live" → "nrj". */
export function cleanStationName(name: string): string {
  const withoutBrackets = (name || "").replace(/\([^)]*\)|\[[^\]]*\]/g, " ");
  const withoutNumbers = withoutBrackets
    .replace(/\b\d{1,3}\s?k(?:bps|bit\/s|b)?\b/gi, " ")
    .replace(/\b\d{2,3}[.,]\d{1,2}\b/g, " ")
    .replace(/\bdab\s?\+/gi, " ")
    .replace(/\baac\s?\+/gi, " ");
  return normalize(withoutNumbers)
    .split(" ")
    .filter((w) => w && !NOISE.has(w))
    .join(" ");
}

/** The words that identify the station: neither generic nor a bare number. */
export function significantWords(clean: string): string[] {
  return clean.split(" ").filter((w) => w.length >= 2 && !GENERIC.has(w) && !/^\d+$/.test(w));
}

/** Too short or too generic a name gives random podcasts: do not search at all. */
export function isSearchable(clean: string): boolean {
  const words = significantWords(clean);
  return words.join("").length >= 3;
}

/**
 * The podcast must carry the radio's name: every identifying word, as a whole word, in its title
 * or author. A one-word name must be the author or open the title.
 */
export function isRelevant(clean: string, podcast: { title: string; author: string }): boolean {
  const words = significantWords(clean);
  if (words.length === 0) return false;
  const title = normalize(podcast.title).split(" ");
  const author = normalize(podcast.author).split(" ");
  if (words.length === 1) return author.includes(words[0]) || title[0] === words[0];
  const all = new Set([...title, ...author]);
  return words.every((w) => all.has(w));
}

/** Abandoned shows are ignored: the last episode must be at most 120 days old. */
export function isFresh(releaseDate: string | undefined, now: number): boolean {
  const at = releaseDate ? Date.parse(releaseDate) : NaN;
  if (Number.isNaN(at)) return false;
  return now - at <= PODCAST_MAX_AGE_DAYS * 24 * 60 * 60 * 1000;
}

/** First iTunes result that is about this station, still alive and has a feed. */
export function pickMatch(clean: string, results: ItunesPodcast[], now: number): PodcastMatch | null {
  for (const raw of results || []) {
    const id = Number(raw?.collectionId || raw?.trackId || 0);
    const title = raw?.collectionName || raw?.trackName || "";
    const author = raw?.artistName || "";
    if (!id || !raw?.feedUrl || !title) continue;
    if (!isRelevant(clean, { title, author })) continue;
    if (!isFresh(raw.releaseDate, now)) continue;
    return { id, title, author, artwork: raw.artworkUrl600 || raw.artworkUrl100 || "", feedUrl: raw.feedUrl };
  }
  return null;
}

/** Link Podcast Sphere opens on the podcast. */
export function buildPodcastSphereLink(match: PodcastMatch): string {
  return `podcastsphere://podcast?id=${match.id}&feed=${encodeURIComponent(match.feedUrl)}`;
}

// ─── 7-day cache, per station ─────────────────────────────

type CacheEntry = { at: number; match: PodcastMatch | null };
type Cache = Record<string, CacheEntry>;

function readCache(): Cache {
  try {
    const parsed = JSON.parse(localStorage.getItem(PODCAST_CACHE_KEY) || "{}");
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

/** undefined = never searched or expired; null = searched, nothing found. */
export function getCachedMatch(stationId: string, now: number): PodcastMatch | null | undefined {
  const entry = readCache()[stationId];
  if (!entry || typeof entry.at !== "number" || now - entry.at > PODCAST_CACHE_MS) return undefined;
  return entry.match ?? null;
}

export function setCachedMatch(stationId: string, match: PodcastMatch | null, now: number): void {
  try {
    const cache = readCache();
    cache[stationId] = { at: now, match };
    const ids = Object.keys(cache);
    if (ids.length > CACHE_MAX_ENTRIES) {
      ids.sort((a, b) => cache[a].at - cache[b].at)
        .slice(0, ids.length - CACHE_MAX_ENTRIES)
        .forEach((id) => delete cache[id]);
    }
    localStorage.setItem(PODCAST_CACHE_KEY, JSON.stringify(cache));
  } catch {
    /* storage full or unavailable: search again next time */
  }
}

// ─── iTunes Search (JSONP, same method as Podcast Sphere) ──

let jsonpCounter = 0;

function jsonp<T>(url: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const callbackName = `rsItunes${Date.now()}x${jsonpCounter++}`;
    const script = document.createElement("script");
    const w = window as unknown as Record<string, unknown>;
    const cleanup = () => {
      clearTimeout(timer);
      // A late answer must find a function: keep a no-op instead of deleting.
      w[callbackName] = () => { delete w[callbackName]; };
      script.remove();
    };
    const timer = setTimeout(() => { cleanup(); reject(new Error("iTunes Search: timeout")); }, JSONP_TIMEOUT_MS);
    w[callbackName] = (data: T) => { cleanup(); delete w[callbackName]; resolve(data); };
    script.onerror = () => { cleanup(); reject(new Error("iTunes Search: request failed")); };
    script.src = `${url}&callback=${callbackName}`;
    script.async = true;
    document.head.appendChild(script);
  });
}

export function buildSearchUrl(clean: string, countryCode?: string): string {
  const country = /^[a-z]{2}$/i.test(countryCode || "") ? `&country=${countryCode!.toLowerCase()}` : "";
  return `https://itunes.apple.com/search?term=${encodeURIComponent(clean)}&media=podcast&entity=podcast&limit=15${country}`;
}

const inFlight = new Map<string, Promise<PodcastMatch | null>>();

/**
 * Replay / podcast for a station, or null. One station at a time, on demand only.
 * A network failure is not cached, so the next opening tries again.
 */
export function findPodcastForStation(station: { id: string; name: string; countryCode?: string }): Promise<PodcastMatch | null> {
  const cached = getCachedMatch(station.id, Date.now());
  if (cached !== undefined) return Promise.resolve(cached);
  const running = inFlight.get(station.id);
  if (running) return running;

  const clean = cleanStationName(station.name);
  if (!isSearchable(clean)) {
    setCachedMatch(station.id, null, Date.now());
    return Promise.resolve(null);
  }
  const search = jsonp<{ results?: ItunesPodcast[] }>(buildSearchUrl(clean, station.countryCode))
    .then((data) => {
      const match = pickMatch(clean, data?.results || [], Date.now());
      setCachedMatch(station.id, match, Date.now());
      return match;
    })
    .catch(() => null)
    .finally(() => inFlight.delete(station.id));
  inFlight.set(station.id, search);
  return search;
}
