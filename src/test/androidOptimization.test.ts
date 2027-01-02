import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const script = readFileSync("radiosphere_v1_8_7.ps1", "utf8");
const service = readFileSync("android-auto/RadioBrowserService.java", "utf8");

describe("Android release optimization", () => {
  it("replaces Capacitor's non-optimizing default even with existing project rules", () => {
    const replacement = "$GradleContent = $GradleContent -replace 'proguard-android\\.txt', 'proguard-android-optimize.txt'";
    expect(script).toContain(replacement);
    expect(script.indexOf(replacement)).toBeLessThan(script.indexOf("if ($GradleContent -match 'buildTypes"));
    expect(script).toContain("minifyEnabled true");
    expect(script).toContain("shrinkResources true");
  });

  it("fails before proceeding when the final default file does not enable optimization", () => {
    const validation = script.slice(script.indexOf("$GradleCheck = Get-Content"), script.indexOf("if ($GradleCheck -match 'minifyEnabled"));
    expect(validation).toContain("$GradleCheck -match 'proguard-android\\.txt'");
    expect(validation).toContain("$GradleCheck -notmatch 'proguard-android-optimize\\.txt'");
    expect(validation).toContain("exit 1");
  });

  it("preserves the prior reflection rules for playback, Cast and billing", () => {
    const previous = readFileSync("archives/radiosphere_v1_8_6.ps1", "utf8");
    const rules = (source: string) => source.slice(source.indexOf('$ProguardRules = @"'), source.indexOf('[System.IO.File]::WriteAllText((Join-Path (Get-Location).Path $ProguardPath'));
    expect(rules(script)).toBe(rules(previous));
  });

  it("evicts reusable images on Android memory requests without recycling current artwork or stopping playback", () => {
    const callbacks = service.slice(service.indexOf("public void onTrimMemory"), service.indexOf("public void onDestroy"));
    expect(callbacks).toContain("super.onTrimMemory(level)");
    expect(callbacks).toContain("level >= android.content.ComponentCallbacks2.TRIM_MEMORY_RUNNING_LOW");
    expect(callbacks).toContain("super.onLowMemory()");
    expect(callbacks.match(/artworkCache\.evictAll\(\)/g)).toHaveLength(2);
    expect(callbacks).not.toMatch(/\.recycle\(|cachedMirrorArtwork\s*=|player\.(stop|pause|release)\(|mediaSession\.release\(/);
  });
});