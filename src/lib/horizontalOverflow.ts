export interface HorizontalOverflow {
  left: boolean;
  right: boolean;
}

const EDGE_TOLERANCE_PX = 4;

/** Returns which physical sides still hide content in a horizontal scroller. */
export function getHorizontalOverflow(
  scrollLeft: number,
  clientWidth: number,
  scrollWidth: number,
  direction: "ltr" | "rtl" = "ltr",
): HorizontalOverflow {
  const maxOffset = Math.max(0, scrollWidth - clientWidth);
  if (maxOffset <= EDGE_TOLERANCE_PX) return { left: false, right: false };

  // Chromium uses negative offsets in RTL: zero is the right edge and -maxOffset the left edge.
  const offset = direction === "rtl"
    ? Math.min(maxOffset, Math.abs(scrollLeft))
    : Math.min(maxOffset, Math.max(0, scrollLeft));
  const before = offset > EDGE_TOLERANCE_PX;
  const after = offset < maxOffset - EDGE_TOLERANCE_PX;

  return direction === "rtl"
    ? { left: after, right: before }
    : { left: before, right: after };
}
