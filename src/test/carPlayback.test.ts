import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { playTarget, shouldForwardToPage } from "@/lib/carPlayback";

describe("who handles playback with a car", () => {
  it("lets the car handle every command once it is connected, even if the phone was driving", () => {
    expect(shouldForwardToPage({ mirrorMode: true, carConnected: true, pageAlive: true })).toBe(false);
  });

  it("never sends a command to a closed app", () => {
    expect(shouldForwardToPage({ mirrorMode: true, carConnected: false, pageAlive: false })).toBe(false);
  });

  it("keeps the phone in charge when no car is connected", () => {
    expect(shouldForwardToPage({ mirrorMode: true, carConnected: false, pageAlive: true })).toBe(true);
    expect(shouldForwardToPage({ mirrorMode: false, carConnected: false, pageAlive: true })).toBe(false);
  });

  it("plays a station chosen on the phone through the car while it is connected", () => {
    expect(playTarget({ casting: false, carConnected: true })).toBe("car");
    expect(playTarget({ casting: false, carConnected: false })).toBe("page");
    expect(playTarget({ casting: true, carConnected: true })).toBe("cast");
  });

  it("is mirrored by the native service", () => {
    const java = readFileSync("android-auto/RadioBrowserService.java", "utf8");
    expect(java).toContain("boolean forward = mirrorMode && !androidAutoConnected && pageAlive;");
    const callbacks = java.slice(java.indexOf("MediaSessionCompat.Callback mediaSessionCallback"), java.indexOf("Player.Listener playerListener"));
    expect(callbacks).not.toMatch(/if \(mirrorMode\)/);
    for (const cmd of ["play", "pause", "stop", "next", "previous"]) {
      expect(callbacks).toContain(`shouldForwardToJs("${cmd}")`);
    }
  });
});
