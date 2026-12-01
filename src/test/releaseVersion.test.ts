import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("approved Play Store release", () => {
  const script = readFileSync("radiosphere_v1_7_1.ps1", "utf8");

  it("uses the requested version name 1.7.1 in the build and update metadata", () => {
    const versionName = /^\$VersionName = "([^"]+)"$/m.exec(script)?.[1];
    const metadata = JSON.parse(readFileSync("public/version.json", "utf8"));
    expect(versionName).toBe("1.7.1");
    expect(metadata.latestVersion).toBe("1.7.1");
  });

  it("keeps the previous phone-only script untouched as the way back", () => {
    const previous = readFileSync("radiosphere_v1_6_1.ps1", "utf8");
    expect(previous).toMatch(/^\$VersionCode = 32$/m);
    expect(previous).not.toMatch(/LEANBACK_LAUNCHER/);
  });

  it("declares Google TV without making any hardware mandatory or adding reserved permissions", () => {
    expect(script).toMatch(/LEANBACK_LAUNCHER/);
    expect(script).toMatch(/android\.hardware\.touchscreen/);
    expect(script).toMatch(/android:required="false"/);
    expect(script).not.toMatch(/android:required="true"/);
    expect(script).not.toMatch(/"android\.permission\.USE_EXACT_ALARM"|"android\.permission\.USE_FULL_SCREEN_INTENT"/);
  });

  it("uses the requested Google Play version code 34", () => {
    const code = /^\$VersionCode = (\d+)$/m.exec(script)?.[1];
    expect(Number(code)).toBe(34);
  });
});