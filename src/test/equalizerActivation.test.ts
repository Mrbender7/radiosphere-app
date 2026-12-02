import { describe, expect, it } from "vitest";
import { equalizerStep } from "@/lib/equalizerActivation";

describe("equalizerStep", () => {
  it("waits without an error when the app starts with the equalizer on and no station", () => {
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
