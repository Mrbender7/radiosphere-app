/** Kept referenced so the browser holds the decoded pictures ready. */
const warmed = new Map<string, HTMLImageElement>();
const MAX_WARMED = 80;

/** Loads pictures ahead of their first display (bundled artwork, logos of favourites and recents). */
export function preloadImages(urls: Array<string | undefined | null>): void {
  for (const url of urls) {
    if (!url || warmed.has(url) || warmed.size >= MAX_WARMED) continue;
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    warmed.set(url, img);
  }
}
