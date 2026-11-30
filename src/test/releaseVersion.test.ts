import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("approved Play Store release", () => {
  const script = readFileSync("radiosphere_v1_6_1.ps1", "utf8");

  it("uses the requested version name 1.6.1 in the build and update metadata", () => {
    const versionName = /^\$VersionName = "([^"]+)"$/m.exec(script)?.[1];
    const metadata = JSON.parse(readFileSync("public/version.json", "utf8"));
    expect(versionName).toBe("1.6.1");
    expect(metadata.latestVersion).toBe("1.6.1");
  });

  it("uses the requested Google Play version code 32", () => {
    const code = /^\$VersionCode = (\d+)$/m.exec(script)?.[1];
    expect(Number(code)).toBe(32);
  });
});