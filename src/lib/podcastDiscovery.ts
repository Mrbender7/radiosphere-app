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
export const PODCAST_CACHE_KEY = "radiosphere_podcast_cache_v2";
/** Answers kept under the first matching rules, which let strangers' podcasts through. */
const OLD_CACHE_KEYS = ["radiosphere_podcast_cache"];
export const PODCAST_CACHE_MS = 7 * 24 * 60 * 60 * 1000;
export const PODCAST_ALIVE_DAYS = 120;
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

const ARTICLES = new Set(["the", "le", "la", "les", "l", "el", "los", "las", "der", "die", "das"]);

/**
 * Words a publisher adds around the radio's name: "NRJ France", "ED92 Productions".
 * Not "podcast": a publisher called "Oasis Podcast" is a podcast, not the radio Oasis.
 */
const PUBLISHER_FILLER = new Set([
  "radio", "production", "productions", "media", "medias",
  "group", "groupe", "network", "audio", "sa", "ltd", "inc", "llc", "gmbh", "international",
]);

/** Country a publisher names itself after: "NRJ Norge" is not the French NRJ. */
const PUBLISHER_COUNTRY: Record<string, string> = {
  france: "fr", belgique: "be", belgie: "be", belgium: "be", belgien: "be", deutschland: "de",
  germany: "de", suisse: "ch", schweiz: "ch", switzerland: "ch", nederland: "nl", netherlands: "nl",
  espana: "es", spain: "es", italia: "it", italy: "it", uk: "gb", usa: "us", canada: "ca", norge: "no",
  sverige: "se", danmark: "dk", polska: "pl", portugal: "pt", brasil: "br", luxembourg: "lu",
  osterreich: "at", austria: "at", ireland: "ie", australia: "au",
};

/** Words that introduce the radio a show airs on: "Le Good Morning sur Radio Contact". */
const AIRS_ON = new Set(["sur", "on", "op", "auf", "bei", "van", "de", "du", "from", "at", "by", "avec", "with", "en", "in", "na", "par"]);

/** Feed hosts shared by thousands of unrelated podcasts: the same host proves nothing. */
const SHARED_HOSTS = new Set([
  "anchor.fm", "spreaker.com", "buzzsprout.com", "podbean.com", "libsyn.com", "megaphone.fm",
  "feedburner.com", "audiomeans.fr", "acast.com", "soundcloud.com", "ausha.co", "simplecast.com",
  "omnycontent.com", "rss.com", "podomatic.com", "transistor.fm", "captivate.fm", "art19.com",
  "facebook.com", "instagram.com", "twitter.com", "x.com", "youtube.com", "google.com", "wordpress.com",
  "blogspot.com", "wixsite.com", "github.io", "zeno.fm", "radio.net", "tunein.com", "mixcloud.com",
]);

function phraseWords(text: string): string[] {
  return normalize(text).split(" ").filter((w) => w && !ARTICLES.has(w) && !NOISE.has(w));
}

function brandWords(text: string): string[] {
  return phraseWords(text).filter((w) => !PUBLISHER_FILLER.has(w) && !PUBLISHER_COUNTRY[w]);
}

/** The publisher names another country than the station's. */
function fromAnotherCountry(author: string[], countryCode?: string): boolean {
  const cc = (countryCode || "").toLowerCase();
  if (!/^[a-z]{2}$/.test(cc)) return false;
  const named = author.map((w) => PUBLISHER_COUNTRY[w]).filter(Boolean);
  return named.length > 0 && !named.includes(cc);
}

/** Position of the phrase in the words, or -1. */
function phraseAt(hay: string[], needle: string[]): number {
  for (let i = 0; i + needle.length <= hay.length; i++) {
    if (needle.every((w, j) => hay[i + j] === w)) return i;
  }
  return -1;
}

function sameWords(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((w, i) => w === b[i]);
}

/** "https://www.ed92.org/x" → "ed92.org"; shared hosting platforms give "". */
export function siteOf(url: string | undefined): string {
  try {
    const host = new URL(/^https?:\/\//i.test(url || "") ? url! : `https://${url}`).hostname.toLowerCase();
    const labels = host.split(".").filter(Boolean);
    if (labels.length < 2) return "";
    const tld = labels[labels.length - 1];
    const second = labels[labels.length - 2];
    const three = tld.length === 2 && ["co", "com", "org", "net", "ac", "gov"].includes(second) && labels.length >= 3;
    const site = labels.slice(three ? -3 : -2).join(".");
    return SHARED_HOSTS.has(site) ? "" : site;
  } catch {
    return "";
  }
}

export type StationHints = { homepage?: string; countryCode?: string };

/**
 * How sure we are that a podcast belongs to the station; 0 = not shown. Showing nothing beats
 * showing a stranger's podcast.
 *  3 — the publisher is the radio itself ("NRJ France" for NRJ, "ED92 Productions" for ED92),
 *      unless it names another country than the station's ("NRJ Norge") or, for a one-word name,
 *      the show is simply published under its own title ("The Oasis Podcast" by "The Oasis Podcast");
 *  2 — the radio's full name, at least two words, appears as such in the title or author; a name
 *      that is only "radio" plus one word must be the publisher or follow "sur / on / op…"
 *      ("… sur Radio Contact" yes, "Utah Jazz Radio" no);
 *  0 — whatever the rest, a publisher naming another country than the station's;
 *  1 — a name of two or more identifying words, all present in the title or author.
 * A one-word name (Mint, Oasis…) is only trusted through its publisher, never through a title.
 * A feed hosted on the radio's own website adds one level (and is enough with the name present).
 */
export function matchStrength(
  clean: string,
  podcast: { title: string; author: string; feedUrl?: string },
  station: StationHints = {},
): number {
  const identifying = significantWords(clean);
  if (identifying.length === 0) return 0;
  const phrase = phraseWords(clean);
  const brand = brandWords(clean);
  const title = phraseWords(podcast.title);
  const author = phraseWords(podcast.author);
  const everywhere = new Set([...title, ...author]);
  const named = identifying.every((w) => everywhere.has(w));
  const selfTitled = sameWords(title, author);
  if (fromAnotherCountry(author, station.countryCode)) return 0;

  let strength = 0;
  if (
    brand.length > 0 && sameWords(brandWords(podcast.author), brand) && !(phrase.length === 1 && selfTitled)
  ) {
    strength = 3;
  } else if (phrase.length >= 2) {
    const distinctive = phrase.filter((w) => !GENERIC.has(w)).length >= 2;
    const inTitle = phraseAt(title, phrase);
    const inAuthor = phraseAt(author, phrase);
    if (!selfTitled && (inAuthor === 0 || (inAuthor > 0 && distinctive))) strength = 2;
    else if (inTitle >= 0 && (distinctive || (inTitle > 0 && AIRS_ON.has(title[inTitle - 1])))) strength = 2;
  }
  if (!strength && identifying.length >= 2 && named) strength = 1;

  const site = siteOf(station.homepage);
  if (named && site && site === siteOf(podcast.feedUrl)) strength = strength ? strength + 1 : 2;
  return strength;
}

export function isRelevant(clean: string, podcast: { title: string; author: string; feedUrl?: string }, station?: StationHints): boolean {
  return matchStrength(clean, podcast, station) > 0;
}

/** A show with a recent episode is preferred; an ended one is still a replay worth offering. */
export function isAlive(releaseDate: string | undefined, now: number): boolean {
  const at = releaseDate ? Date.parse(releaseDate) : NaN;
  if (Number.isNaN(at)) return false;
  return now - at <= PODCAST_ALIVE_DAYS * 24 * 60 * 60 * 1000;
}

/** Surest result with a feed; between equals, a show still publishing, then iTunes' own order. */
export function pickMatch(clean: string, results: ItunesPodcast[], now: number, station?: StationHints): PodcastMatch | null {
  let best: { match: PodcastMatch; strength: number; alive: boolean } | null = null;
  for (const raw of results || []) {
    const id = Number(raw?.collectionId || raw?.trackId || 0);
    const title = raw?.collectionName || raw?.trackName || "";
    const author = raw?.artistName || "";
    if (!id || !raw?.feedUrl || !title) continue;
    const strength = matchStrength(clean, { title, author, feedUrl: raw.feedUrl }, station);
    if (!strength) continue;
    const alive = isAlive(raw.releaseDate, now);
    if (best && (strength < best.strength || (strength === best.strength && (!alive || best.alive)))) continue;
    best = {
      match: { id, title, author, artwork: raw.artworkUrl600 || raw.artworkUrl100 || "", feedUrl: raw.feedUrl },
      strength,
      alive,
    };
  }
  return best ? best.match : null;
}

/**
 * Names to search, in order: the whole name, then what stands before a separator
 * ("Dpark Radio - Channel 1" → "dpark radio"). Two at most: iTunes limits requests per device.
 */
export function searchNames(name: string): string[] {
  const full = cleanStationName(name);
  const lead = cleanStationName((name || "").split(/\s+[-–—]\s+|\s*[|:•]\s*/)[0] || "");
  return [full, lead].filter((n, i, all) => n && isSearchable(n) && all.indexOf(n) === i).slice(0, 2);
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

export type PodcastStation = { id: string; name: string; countryCode?: string; homepage?: string };

/**
 * Replay / podcast for a station, or null. One station at a time, on demand only.
 * A network failure is not cached, so the next opening tries again.
 */
export function findPodcastForStation(station: PodcastStation): Promise<PodcastMatch | null> {
  try { OLD_CACHE_KEYS.forEach((key) => localStorage.removeItem(key)); } catch { /* unavailable */ }
  const cached = getCachedMatch(station.id, Date.now());
  if (cached !== undefined) return Promise.resolve(cached);
  const running = inFlight.get(station.id);
  if (running) return running;

  const names = searchNames(station.name);
  if (names.length === 0) {
    setCachedMatch(station.id, null, Date.now());
    return Promise.resolve(null);
  }
  const search = (async () => {
    for (const name of names) {
      const data = await jsonp<{ results?: ItunesPodcast[] }>(buildSearchUrl(name, station.countryCode));
      const match = pickMatch(name, data?.results || [], Date.now(), station);
      if (match) return match;
    }
    return null;
  })()
    .then((match) => {
      setCachedMatch(station.id, match, Date.now());
      return match;
    })
    .catch(() => null)
    .finally(() => inFlight.delete(station.id));
  inFlight.set(station.id, search);
  return search;
}
