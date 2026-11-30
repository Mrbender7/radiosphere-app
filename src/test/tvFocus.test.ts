import { describe, expect, it } from "vitest";
import { pickNeighbor, type TvRect } from "@/lib/tvFocus";
import { previewTvOverride } from "@/lib/tvMode";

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
