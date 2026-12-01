import { describe, expect, it } from "vitest";
import { pickNeighbor, pickNeighborInAreaFirst, type TvRect } from "@/lib/tvFocus";
import { previewTvOverride, shouldKeepScreenOn } from "@/lib/tvMode";

const box = (left: number, top: number, w = 100, h = 100): TvRect => ({ left, top, right: left + w, bottom: top + h });

describe("remote control: where the selection goes", () => {
  // 3 x 2 grid of cards
  const grid = [box(0, 0), box(120, 0), box(240, 0), box(0, 120), box(120, 120), box(240, 120)];

  it("moves to the next card of the row", () => {
    expect(pickNeighbor(grid[0], grid, "right")).toBe(1);
    expect(pickNeighbor(grid[2], grid, "left")).toBe(1);
  });
  it("moves to the card just below or above, not diagonally", () => {
    expect(pickNeighbor(grid[1], grid, "down")).toBe(4);
    expect(pickNeighbor(grid[4], grid, "up")).toBe(1);
  });
  it("stays put when nothing lies in that direction", () => {
    expect(pickNeighbor(grid[2], grid, "right")).toBe(-1);
    expect(pickNeighbor(grid[0], grid, "up")).toBe(-1);
  });
  it("prefers an aligned element over a closer one off the row", () => {
    const current = box(0, 0);
    const aligned = box(400, 10);
    const diagonal = box(110, 150);
    expect(pickNeighbor(current, [aligned, diagonal], "right")).toBe(0);
  });
  it("reaches a side menu from the content and comes back", () => {
    const menu = [box(0, 100, 80, 60), box(0, 180, 80, 60)];
    const card = box(120, 190, 100, 100);
    expect(pickNeighbor(card, menu, "left")).toBe(1);
    expect(pickNeighbor(menu[1], [card], "right")).toBe(0);
  });
});

describe("TV mode switch", () => {
  it("is never forced by the address on a real device", () => {
    expect(previewTvOverride("?tv=1", true)).toBeNull();
  });
  it("can be simulated in the preview only", () => {
    expect(previewTvOverride("?tv=1", false)).toBe(true);
    expect(previewTvOverride("?tv=0", false)).toBe(false);
    expect(previewTvOverride("", false)).toBeNull();
  });
});

describe("remote control: page content before the mini player", () => {
  // Last result flush against the mini player, "more results" button further down the page
  const lastResult = box(100, 400, 800, 60);
  const moreButton = box(100, 468, 800, 44);
  const miniPlayer = box(88, 460, 900, 56);

  it("goes down to the 'more results' button before the mini player", () => {
    expect(pickNeighborInAreaFirst(lastResult, [miniPlayer, moreButton], [false, true], "down")).toBe(1);
  });
  it("reaches the mini player once nothing is left below in the page", () => {
    // the page has scrolled: the button now sits just above the mini player
    const scrolledButton = box(100, 408, 800, 44);
    const scrolledResult = box(100, 340, 800, 60);
    expect(pickNeighborInAreaFirst(scrolledButton, [miniPlayer, scrolledResult], [false, true], "down")).toBe(0);
  });
  it("still leaves the page sideways towards the side menu", () => {
    const menu = box(0, 380, 80, 60);
    expect(pickNeighborInAreaFirst(lastResult, [menu, moreButton], [false, true], "left")).toBe(0);
  });
});

describe("screen kept awake during playback", () => {
  it("on phones and computers, never on a television so its screensaver can start", () => {
    expect(shouldKeepScreenOn(false)).toBe(true);
    expect(shouldKeepScreenOn(true)).toBe(false);
  });
});
