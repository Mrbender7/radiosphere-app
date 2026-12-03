import { describe, expect, it } from "vitest";
import { equalizerStep, startupSettings } from "@/lib/equalizerActivation";

describe("startupSettings", () => {
  it("opens the app with the equalizer off even when it was left on, keeping the bands", () => {
    const gains = { 60: 4, 1000: -3 };
    expect(startupSettings({ enabled: true, gains })).toEqual({ enabled: false, gains });
  });
});

describe("equalizerStep", () => {
  it("waits without an error when switched on with no station", () => {
    expect(equalizerStep({ premium: true, enabled: true, hasStream: false, chainReady: false })).toBe("wait");
  });

  it("activates once a station plays", () => {
    expect(equalizerStep({ premium: true, enabled: true, hasStream: true, chainReady: false })).toBe("activate");
  });

  it("only resumes when the chain already exists", () => {
    expect(equalizerStep({ premium: true, enabled: true, hasStream: false, chainReady: true })).toBe("resume");
  });

  it("does nothing when switched off or without Premium", () => {
    expect(equalizerStep({ premium: true, enabled: false, hasStream: true, chainReady: false })).toBe("idle");
    expect(equalizerStep({ premium: false, enabled: true, hasStream: true, chainReady: false })).toBe("idle");
  });
});
