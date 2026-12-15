import { registerPlugin } from '@capacitor/core';
import { buildPodcastSphereLink, PODCAST_SPHERE_STORE_URL, type PodcastMatch } from '@/lib/podcastDiscovery';
import { RadioStation } from '@/types/radio';

/**
 * RadioAutoPlugin — Capacitor plugin interface for Android Auto integration.
 * Syncs favorites, recents, and playback state from the WebView to native SharedPreferences
 * so the native MediaBrowserService can read them.
 *
 * v1.1.3: Added stopService() for clean service termination.
 */

export interface VehicleDisconnectedEvent {
  stationId?: string;
  name?: string;
  logo?: string;
  streamUrl?: string;
  tags?: string;
  country?: string;
  isPlaying: boolean;
}

export interface RadioAutoPluginInterface {
  syncFavorites(options: { stations: string }): Promise<void>;
  syncAllFavorites(options: { stations: string }): Promise<void>;
  syncRecents(options: { stations: string }): Promise<void>;
  setDiscoveriesCountry(options: { country: string }): Promise<void>;
  clearAppData(): Promise<void>;
  stopService(): Promise<void>;
  playStationNative(options: {
    stationId: string;
    name: string;
    logo: string;
    streamUrl: string;
    country: string;
    tags: string;
  }): Promise<void>;
  notifyPlaybackState(options: {
    stationId: string;
    name: string;
    logo: string;
    streamUrl: string;
    isPlaying: boolean;
    tags: string;
    country: string;
  }): Promise<void>;
  /** Tells whether the app runs on a television (Google TV / Android TV) */
  getDeviceInfo(): Promise<{ isTv: boolean }>;
  /** Google TV: whether the television keyboard is on screen (null before Android 11) */
  getKeyboardState(): Promise<{ visible: boolean | null }>;
  /** Switches the reading of the song title sent by the station on or off */
  setNowPlayingEnabled(options: { enabled: boolean }): Promise<void>;
  /** v1.7.8: whether an Android Auto car is connected right now. */
  getCarState(): Promise<{ connected: boolean }>;
  /** v1.7.9: opens Podcast Sphere on a podcast, or its Google Play page when it cannot. */
  openPodcastSphere(options: { url: string }): Promise<{ opened: boolean }>;
  /** v1.8.1: consumes the one-shot action left by an Android home-screen widget. */
  consumeWidgetAction(): Promise<import('@/lib/widgetLaunch').WidgetLaunch>;
  addListener(event: 'nowPlaying', callback: (data: { raw: string; stationId: string; streamUrl: string }) => void): Promise<{ remove: () => void }>;
  addListener(event: 'mediaToggle', callback: () => void): Promise<{ remove: () => void }>;
  /** A widget opened the alarm card while the activity was already running. */
  addListener(event: 'widgetAction', callback: (data: import('@/lib/widgetLaunch').WidgetLaunch) => void): Promise<{ remove: () => void }>;
  addListener(event: 'vehicleDisconnected', callback: (data: VehicleDisconnectedEvent) => void): Promise<{ remove: () => void }>;
  addListener(event: 'mediaCommand', callback: (data: { command: 'play' | 'pause' | 'next' | 'previous' | 'dismiss' }) => void): Promise<{ remove: () => void }>;
  /** Google TV: Android saw the remote's OK key, even when the page did not */
  addListener(event: 'tvOk', callback: () => void): Promise<{ remove: () => void }>;
  addListener(event: 'androidAutoConnection', callback: (data: { connected: boolean }) => void): Promise<{ remove: () => void }>;
}

export const RadioAutoPlugin = registerPlugin<RadioAutoPluginInterface>('RadioAutoPlugin');

/**
 * Check if we're running inside Capacitor on Android
 */
function isCapacitorAndroid(): boolean {
  try {
    return !!(window as any).Capacitor?.isNativePlatform?.() &&
           (window as any).Capacitor?.getPlatform?.() === 'android';
  } catch {
    return false;
  }
}

/**
 * Sync favorites list to native SharedPreferences for Android Auto browsing
 */
export async function syncFavoritesToNative(stations: RadioStation[]): Promise<void> {
  if (!isCapacitorAndroid()) return;
  try {
    await RadioAutoPlugin.syncFavorites({
      stations: JSON.stringify(stations.map(s => ({
        id: s.id,
        name: s.name,
        streamUrl: s.streamUrl,
        logo: s.logo,
        country: s.country,
        countryCode: s.countryCode,
        tags: s.tags,
        language: s.language,
        codec: s.codec,
        bitrate: s.bitrate,
        votes: s.votes,
        homepage: s.homepage,
      }))),
    });
    console.log('[RadioAuto] Favorites synced to native:', stations.length);
  } catch (e) {
    console.log('[RadioAuto] syncFavorites not available (expected in browser)', e);
  }
}

/**
 * Sync recent stations to native SharedPreferences for Android Auto browsing
 */
export async function syncRecentsToNative(stations: RadioStation[]): Promise<void> {
  if (!isCapacitorAndroid()) return;
  try {
    await RadioAutoPlugin.syncRecents({
      stations: JSON.stringify(stations.map(s => ({
        id: s.id,
        name: s.name,
        streamUrl: s.streamUrl,
        logo: s.logo,
        country: s.country,
        countryCode: s.countryCode,
        tags: s.tags,
        language: s.language,
        codec: s.codec,
        bitrate: s.bitrate,
        votes: s.votes,
        homepage: s.homepage,
      }))),
    });
    console.log('[RadioAuto] Recents synced to native:', stations.length);
  } catch (e) {
    console.log('[RadioAuto] syncRecents not available (expected in browser)', e);
  }
}

/**
 * Clear native persisted app data used by Android integration
 */
export async function clearNativeAppData(): Promise<void> {
  if (!isCapacitorAndroid()) return;
  try {
    await RadioAutoPlugin.clearAppData();
    console.log('[RadioAuto] Native app data cleared');
  } catch (e) {
    console.log('[RadioAuto] clearAppData not available (expected in browser)', e);
  }
}

/**
 * Notify native layer of playback state changes for MediaSession updates
 */
export async function notifyNativePlaybackState(
  station: RadioStation | null,
  isPlaying: boolean
): Promise<void> {
  if (!isCapacitorAndroid() || !station) return;
  try {
    await RadioAutoPlugin.notifyPlaybackState({
      stationId: station.id,
      name: station.name,
      logo: station.logo || '',
      streamUrl: station.streamUrl,
      isPlaying,
      tags: (station.tags || []).join(','),
      country: station.country || '',
    });
    console.log('[RadioAuto] Playback state notified:', station.name, isPlaying);
  } catch (e) {
    console.log('[RadioAuto] notifyPlaybackState not available (expected in browser)', e);
  }
}

/**
 * Stop the native RadioBrowserService cleanly
 */
export async function stopNativeService(): Promise<void> {
  if (!isCapacitorAndroid()) return;
  try {
    await RadioAutoPlugin.stopService();
    console.log('[RadioAuto] Native service stopped');
  } catch (e) {
    console.log('[RadioAuto] stopService not available (expected in browser)', e);
  }
}

/**
 * v1.3.2: Set the country used for the Android Auto "Discoveries" menu.
 * Pass an empty string to fall back to global top-voted stations.
 */
export async function setDiscoveriesCountryNative(country: string): Promise<void> {
  if (!isCapacitorAndroid()) return;
  try {
    await RadioAutoPlugin.setDiscoveriesCountry({ country: country || '' });
    console.log('[RadioAuto] Discoveries country set to:', country || '(worldwide)');
  } catch (e) {
    console.log('[RadioAuto] setDiscoveriesCountry not available (expected in browser)', e);
  }
}

/**
 * v1.4.x: Sync the FULL favorites list (no AA filter) for the native Skip queue.
 */
export async function syncAllFavoritesToNative(stations: RadioStation[]): Promise<void> {
  if (!isCapacitorAndroid()) return;
  try {
    await RadioAutoPlugin.syncAllFavorites({
      stations: JSON.stringify(stations.map(s => ({
        id: s.id, name: s.name, streamUrl: s.streamUrl, logo: s.logo,
        country: s.country, countryCode: s.countryCode, tags: s.tags,
        language: s.language, codec: s.codec, bitrate: s.bitrate,
        votes: s.votes, homepage: s.homepage,
      }))),
    });
  } catch (e) {
    console.log('[RadioAuto] syncAllFavorites not available', e);
  }
}

/**
 * v1.4.x: Ask the native service to play a station via ExoPlayer.
 * Used when Android Auto is connected, to avoid WebView <audio> vs ExoPlayer focus war.
 */
export async function playStationNative(station: RadioStation): Promise<void> {
  if (!isCapacitorAndroid()) return;
  try {
    await RadioAutoPlugin.playStationNative({
      stationId: station.id,
      name: station.name,
      logo: station.logo || '',
      streamUrl: station.streamUrl,
      country: station.country || '',
      tags: (station.tags || []).join(','),
    });
  } catch (e) {
    console.log('[RadioAuto] playStationNative not available', e);
  }
}

/**
 * Tell the native playback service whether it may read the song title of the station
 * (off when the user disabled it, or while listening in the past with the TimeBack Machine).
 */
export async function setNativeNowPlayingEnabled(enabled: boolean): Promise<void> {
  if (!isCapacitorAndroid()) return;
  try {
    await RadioAutoPlugin.setNowPlayingEnabled({ enabled });
  } catch (e) {
    console.log('[RadioAuto] setNowPlayingEnabled not available', e);
  }
}

/** Reads and clears a pending Android widget action. Browser and older native builds are no-ops. */
export async function consumeWidgetLaunch(): Promise<import('@/lib/widgetLaunch').WidgetLaunch> {
  if (!isCapacitorAndroid()) return { action: "" };
  try {
    return await RadioAutoPlugin.consumeWidgetAction();
  } catch {
    return { action: "" };
  }
}

/**
 * v1.7.9: opens the podcast in Podcast Sphere (Android, when installed and able to),
 * otherwise its Google Play page. Windows, Linux and the web always get the store page.
 */
export async function openPodcastSphere(match: PodcastMatch): Promise<void> {
  if (isCapacitorAndroid()) {
    try {
      await RadioAutoPlugin.openPodcastSphere({ url: buildPodcastSphereLink(match) });
      return;
    } catch (e) {
      console.warn('[RadioAutoPlugin] openPodcastSphere failed:', e);
    }
  }
  window.open(PODCAST_SPHERE_STORE_URL, '_blank', 'noopener,noreferrer');
}
