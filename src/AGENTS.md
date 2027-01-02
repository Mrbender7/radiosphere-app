# src

- The welcome page and the update window show `CURRENT_APP_VERSION` from `UpdateModal`; never hard-code a version in a screen — why: the welcome page stayed three versions behind.
- Keep `html body[data-scroll-locked] { position: fixed }` in `src/index.css` — why: Radix's scroll lock otherwise un-fixes the body and every list behind a dialog jumps to the top.
- Favorite editing focuses the dialog itself outside TV mode, never the Collection field automatically — why: Android should open its keyboard only when the user selects the field; TV keeps remote autofocus.

- Keep the widget action subscription in `useAndroidWidgetLaunch` stable across player rerenders, using latest handlers and subscribing before cold consumption — why: clearing an intent and then cancelling its callback silently loses the user’s playback request.

- Page watermark backgrounds use the transparent logo asset pointer, preserving their opacity, grayscale filter and layout; include that asset in the current Android script’s local media download — why: opaque corners show against theme backgrounds and relative CDN paths cannot load in Capacitor.
- Every missing/broken station image uses `stationPlaceholder` from `src/lib/stationArtwork.ts`; external Cast/desktop metadata uses `stationPlaceholderPublicUrl`, and the Android script preserves that public URL when bundling the local WebP — why: one consistent simplified artwork everywhere, while a television cannot load Capacitor localhost.

- A panel the remote has to scroll gives every information line a `tabIndex` in TV mode (`useTvMode`), never a bare `overflow-y-auto` box — why: with nothing focusable inside the scroll area, the selection stays stuck on the close button and the panel never moves.
