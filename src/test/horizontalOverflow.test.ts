import { describe, expect, it } from "vitest";
import { getHorizontalOverflow } from "@/lib/horizontalOverflow";

describe("horizontal overflow glow", () => {
  it("shows no glow when everything fits", () => {
    expect(getHorizontalOverflow(0, 400, 400)).toEqual({ left: false, right: false });
  });

  it("shows only the right glow at the start", () => {
    expect(getHorizontalOverflow(0, 200, 600)).toEqual({ left: false, right: true });
  });

  it("shows both glows between the two ends", () => {
    expect(getHorizontalOverflow(200, 200, 600)).toEqual({ left: true, right: true });
  });

  it("shows only the left glow at the right end", () => {
    expect(getHorizontalOverflow(400, 200, 600)).toEqual({ left: true, right: false });
  });

  it("maps negative RTL offsets to the correct physical edges", () => {
    expect(getHorizontalOverflow(0, 200, 600, "rtl")).toEqual({ left: true, right: false });
    expect(getHorizontalOverflow(-200, 200, 600, "rtl")).toEqual({ left: true, right: true });
    expect(getHorizontalOverflow(-400, 200, 600, "rtl")).toEqual({ left: false, right: true });
  });

  it("ignores sub-pixel rounding at an edge", () => {
    expect(getHorizontalOverflow(399, 200, 600)).toEqual({ left: true, right: false });
  });
});
