/**
 * Who handles playback when an Android Auto car is involved.
 *
 * `shouldForwardToPage` is the reference for `shouldForwardToJs()` in
 * `android-auto/RadioBrowserService.java`: change both together.
 */

export interface TransportContext {
  /** The phone page (WebView audio) was the one driving the sound. */
  mirrorMode: boolean;
  /** An Android Auto car is connected. */
  carConnected: boolean;
  /** The page is alive and can receive the command. */
  pageAlive: boolean;
}

/**
 * A play / pause / next / previous command goes to the page only while the phone drives
 * the sound, no car is connected and the page can answer. Otherwise the native player
 * handles it, so a command is never sent to a page that released its audio or was closed.
 */
export function shouldForwardToPage(ctx: TransportContext): boolean {
  return ctx.mirrorMode && !ctx.carConnected && ctx.pageAlive;
}

/** Where a station chosen in the app plays: Chromecast first, then the car, else the page. */
export function playTarget(ctx: { casting: boolean; carConnected: boolean }): "cast" | "car" | "page" {
  if (ctx.casting) return "cast";
  return ctx.carConnected ? "car" : "page";
}
