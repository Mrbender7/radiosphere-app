import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("approved Play Store release", () => {
  const script = readFileSync("radiosphere_v1_8_7.ps1", "utf8");

  it("uses the approved next version name 1.8.7 in the build and update metadata", () => {
    const versionName = /^\$VersionName = "([^"]+)"$/m.exec(script)?.[1];
    const metadata = JSON.parse(readFileSync("public/version.json", "utf8"));
    expect(versionName).toBe("1.8.7");
    expect(metadata.latestVersion).toBe("1.8.7");
    const updateModal = readFileSync("src/components/UpdateModal.tsx", "utf8");
    expect(/const CURRENT_APP_VERSION = "([^"]+)"/.exec(updateModal)?.[1]).toBe("1.8.7");
  });

  it("shows the same version on the welcome page as in the update window", () => {
    const welcome = readFileSync("src/pages/WelcomePage.tsx", "utf8");
    expect(welcome).toContain("Radio Sphere v{CURRENT_APP_VERSION}");
    expect(welcome).not.toMatch(/Radio Sphere v\d/);
  });

  it("keeps only the active build script at the project root, older ones in archives", () => {
    const rootScripts = readdirSync(".").filter((name) => /^radiosphere_v.*\.ps1$/.test(name));
    expect(rootScripts).toEqual(["radiosphere_v1_8_7.ps1"]);
    for (const previous of ["radiosphere_v1_8_2.ps1", "radiosphere_v1_8_3.ps1", "radiosphere_v1_8_4.ps1", "radiosphere_v1_8_5.ps1", "radiosphere_v1_8_6.ps1"]) {
      expect(readdirSync("archives")).toContain(previous);
    }
  });

  it("leaves the version history to VERSIONS.md, not the script header", () => {
    const header = script.slice(0, script.indexOf("$VersionCode = "));
    expect(header).toContain("VERSIONS.md");
    expect(header.match(/\bv?\d+\.\d+\.\d+\b/g)).toEqual(["1.8.7"]);
  });

  it("keeps the previous phone-only script untouched as the way back", () => {
    const previous = readFileSync("archives/radiosphere_v1_6_1.ps1", "utf8");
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

  it("never declares the precise location and removes it from the merged manifest", () => {
    expect(script).not.toMatch(/ACCESS_FINE_LOCATION"(?! tools:node="remove")/);
    expect(script).toContain('android:name="android.permission.ACCESS_FINE_LOCATION" tools:node="remove"');
    expect(script).toContain('android:name="android.permission.ACCESS_COARSE_LOCATION" android:maxSdkVersion="32"');
    const plugin = readFileSync("android-auto/CastPlugin.java", "utf8");
    expect(plugin).not.toMatch(/ACCESS_FINE_LOCATION/);
  });

  it("uses the approved next Google Play version code 50", () => {
    const code = /^\$VersionCode = (\d+)$/m.exec(script)?.[1];
    expect(Number(code)).toBe(50);
  });

  it("bundles the full-player CDN video and poster locally before the Android web build", () => {
    const bundleStart = script.indexOf('$PlayerMediaDir = "public/player-animation"');
    const buildStart = script.indexOf("\nnpm run build\n");
    expect(bundleStart).toBeGreaterThan(0);
    expect(buildStart).toBeGreaterThan(bundleStart);
    const bundle = script.slice(bundleStart, buildStart);
    expect(bundle).toContain('"radio-listening-loop.webm", "radio-listening-poster.webp", "radio-sphere-transparent.png", "welcome-radio-sphere.png", "podcast-sphere-transparent.png", "station-placeholder.webp", "timeback-cassette-shell.webp", "timeback-button-transparent.png", "player-play.webp", "player-pause.png", "player-equalizer.png"');
    expect(bundle).toContain('$Pointer.url = "/player-animation/$MediaName"');
    expect(bundle).toContain('-ne [long]$Pointer.size');
    expect(bundle).toContain('exit 1');
  });

  it("relays the remote's OK key to the page without consuming it", () => {
    const relay = script.slice(script.indexOf("public boolean dispatchKeyEvent"), script.indexOf("public void onResume"));
    expect(relay).toContain("RadioAutoPlugin.onRemoteOk();");
    expect(relay).toContain("KEYCODE_DPAD_CENTER");
    expect(relay).toContain("return super.dispatchKeyEvent(event);");
  });

  it("installs Capacitor on the project's major version, never the latest", () => {
    const pkg = JSON.parse(readFileSync("package.json", "utf8"));
    const projectMajor = /(\d+)/.exec(pkg.dependencies["@capacitor/core"])?.[1];
    const scriptMajor = /^\$CapacitorMajor = (\d+)/m.exec(script)?.[1];
    expect(scriptMajor).toBe(projectMajor);
    const installs = script.split("\n").filter((l) => /^npm install .*@capacitor\//.test(l));
    expect(installs.length).toBeGreaterThan(0);
    for (const line of installs) {
      const unpinned = line.match(/@(?:capacitor|capawesome-team)\/[\w-]+(?!@\$Cap)\b(?![\w-])/g) ?? [];
      expect(unpinned).toEqual([]);
    }
  });
});
