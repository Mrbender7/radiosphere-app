export type TvDirection = "up" | "down" | "left" | "right";

export interface TvRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Sideways drift costs more than distance, so the remote follows rows and columns. */
const CROSS_AXIS_WEIGHT = 3;
const EDGE_TOLERANCE_PX = 2;

/**
 * Index of the element the remote should move to from `current` in `direction`,
 * or -1 when nothing lies that way (the selection then stays where it is).
 */
export function pickNeighbor(current: TvRect, candidates: TvRect[], direction: TvDirection): number {
  const horizontal = direction === "left" || direction === "right";
  const cx = (current.left + current.right) / 2;
  const cy = (current.top + current.bottom) / 2;
  let best = -1;
  let bestScore = Infinity;

  candidates.forEach((rect, index) => {
    const x = (rect.left + rect.right) / 2;
    const y = (rect.top + rect.bottom) / 2;

    // The candidate must lie beyond the current element in the pressed direction.
    let main: number;
    if (direction === "right") {
      if (x <= cx || rect.left < current.left + EDGE_TOLERANCE_PX) return;
      main = Math.max(0, rect.left - current.right);
    } else if (direction === "left") {
      if (x >= cx || rect.right > current.right - EDGE_TOLERANCE_PX) return;
      main = Math.max(0, current.left - rect.right);
    } else if (direction === "down") {
      if (y <= cy || rect.top < current.top + EDGE_TOLERANCE_PX) return;
      main = Math.max(0, rect.top - current.bottom);
    } else {
      if (y >= cy || rect.bottom > current.bottom - EDGE_TOLERANCE_PX) return;
      main = Math.max(0, current.top - rect.bottom);
    }

    // Elements sharing the row (or column) count as perfectly aligned.
    const overlap = horizontal
      ? Math.min(current.bottom, rect.bottom) - Math.max(current.top, rect.top)
      : Math.min(current.right, rect.right) - Math.max(current.left, rect.left);
    const cross = overlap > 0 ? 0 : horizontal ? Math.abs(y - cy) : Math.abs(x - cx);
    const tieBreak = (horizontal ? Math.abs(y - cy) : Math.abs(x - cx)) / 1000;

    const score = main + cross * CROSS_AXIS_WEIGHT + tieBreak;
    if (score < bestScore) {
      bestScore = score;
      best = index;
    }
  });

  return best;
}

/**
 * Same as `pickNeighbor`, but the elements flagged in `sameArea` (those sharing the scrolling
 * page of the current element) are tried first. A bar pinned over the page, such as the mini
 * player, is reached only once nothing is left that way in the page itself.
 */
export function pickNeighborInAreaFirst(
  current: TvRect,
  candidates: TvRect[],
  sameArea: boolean[],
  direction: TvDirection,
): number {
  const inside = candidates.map((_, index) => index).filter(index => sameArea[index]);
  const local = pickNeighbor(current, inside.map(index => candidates[index]), direction);
  if (local >= 0) return inside[local];
  return pickNeighbor(current, candidates, direction);
}

/**
 * Inside a list row (a station with its heart and menu): the next control sideways,
 * by order of centres. `current` is the row itself or one of its controls.
 * Returns -1 when no control lies that way, or for up and down.
 */
export function pickRowControl(current: TvRect, controls: TvRect[], direction: TvDirection): number {
  if (direction !== "left" && direction !== "right") return -1;
  const cx = (current.left + current.right) / 2;
  let best = -1;
  let bestGap = Infinity;
  controls.forEach((rect, index) => {
    const x = (rect.left + rect.right) / 2;
    const gap = direction === "right" ? x - cx : cx - x;
    if (gap > EDGE_TOLERANCE_PX && gap < bestGap) {
      bestGap = gap;
      best = index;
    }
  });
  return best;
}

/**
 * Where the selection goes from a row control when no other control lies that way:
 * back to the row when it points towards it, to the pinned bar (mini player) when it
 * points right past the last control, otherwise wherever the page rule sends it.
 */
export function rowExit(control: TvRect, row: TvRect, direction: TvDirection): "row" | "bar" | "page" {
  if (direction !== "left" && direction !== "right") return "page";
  const cx = (control.left + control.right) / 2;
  const rowX = (row.left + row.right) / 2;
  const towardsRow = direction === "left" ? rowX < cx : rowX > cx;
  if (towardsRow) return "row";
  return direction === "right" ? "bar" : "page";
}

/**
 * True when `rect` cannot be seen through `clip`, the box of an ancestor that hides what
 * overflows it (a folded settings section squeezed to zero height): the remote skips it.
 */
export function isClippedAway(rect: TvRect, clip: TvRect): boolean {
  if (clip.right - clip.left < 1 || clip.bottom - clip.top < 1) return true;
  const x = (rect.left + rect.right) / 2;
  const y = (rect.top + rect.bottom) / 2;
  return x < clip.left || x > clip.right || y < clip.top || y > clip.bottom;
}
