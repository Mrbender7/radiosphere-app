import type { RadioStation } from "@/types/radio";

export interface SongHistoryEntry {
  id: string;
  artist: string;
  title: string;
  display: string;
  /** Epoch milliseconds when the song was first heard */
  at: number;
  /** Snapshot of the station, enough to play it again */
  station: RadioStation;
}

export const SONG_HISTORY_KEY = "radiosphere_song_history";
export const SONG_HISTORY_MAX = 200;

/**
 * Adds a song at the top of the history (newest first).
 * The same song heard again in a row on the same station is not added twice.
 * Returns the same array when nothing changed.
 */
export function addSongToHistory(
  history: SongHistoryEntry[],
  entry: SongHistoryEntry,
  max: number = SONG_HISTORY_MAX,
): SongHistoryEntry[] {
  const last = history[0];
  if (
    last &&
    last.station.id === entry.station.id &&
    last.display.toLowerCase() === entry.display.toLowerCase()
  ) {
    return history;
  }
  return [entry, ...history].slice(0, max);
}

export function loadSongHistory(): SongHistoryEntry[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(SONG_HISTORY_KEY) || "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(e => e && typeof e.display === "string" && e.station && typeof e.station.id === "string");
  } catch {
    return [];
  }
}

export function saveSongHistory(history: SongHistoryEntry[]): void {
  try {
    localStorage.setItem(SONG_HISTORY_KEY, JSON.stringify(history));
  } catch {
    // storage full or unavailable: the history simply is not kept
  }
}

/** Search text for the music services: "Artist Title". */
export function songSearchQuery(entry: Pick<SongHistoryEntry, "artist" | "title">): string {
  return [entry.artist, entry.title].filter(Boolean).join(" ");
}

export function youtubeSearchUrl(entry: Pick<SongHistoryEntry, "artist" | "title">): string {
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(songSearchQuery(entry))}`;
}

export function spotifySearchUrl(entry: Pick<SongHistoryEntry, "artist" | "title">): string {
  return `https://open.spotify.com/search/${encodeURIComponent(songSearchQuery(entry))}`;
}
