import { describe, expect, it } from "vitest";
import { marqueeDistance } from "@/lib/marqueeFit";

describe("song title: scroll only when it does not fit", () => {
  it("stays still when the title is shorter than the line", () => {
    expect(marqueeDistance(86.58, 323)).toBe(0);
  });
  it("stays still when the title exceeds the line by a rounding fraction", () => {
    expect(marqueeDistance(146.11, 146)).toBe(0);
    expect(marqueeDistance(323.9, 323)).toBe(0);
  });
  it("scrolls when the title is really longer than the line", () => {
    expect(marqueeDistance(520.4, 323)).toBe(521 + 24);
  });
  it("stays still while nothing is measured yet", () => {
    expect(marqueeDistance(0, 0)).toBe(0);
    expect(marqueeDistance(200, 0)).toBe(0);
  });
});
