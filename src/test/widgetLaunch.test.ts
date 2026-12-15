import { describe, expect, it, vi } from "vitest";
import { runWidgetLaunch } from "@/lib/widgetLaunch";
import { reconcileNativeAlarm, type AlarmCoreConfig } from "@/lib/alarmNativeSync";

const handlers = () => ({ playStation: vi.fn(), togglePlayback: vi.fn(), openAlarm: vi.fn() });
const baseAlarm: AlarmCoreConfig = { enabled: false, hour: 7, minute: 0, days: [], station: null };

describe("Android widget launch actions", () => {
  it("resumes the exact persisted station after a cold playback widget tap", async () => {
    const h = handlers();
    await runWidgetLaunch({ action: "toggle_playback", stationId: "bbc", name: "BBC World Service", streamUrl: "https://stream.example/bbc", tags: "news,talk" }, h);
    expect(h.playStation).toHaveBeenCalledWith(expect.objectContaining({ id: "bbc", name: "BBC World Service", streamUrl: "https://stream.example/bbc", tags: ["news", "talk"] }));
    expect(h.togglePlayback).not.toHaveBeenCalled();
  });

  it("uses the existing player toggle when no station was persisted", async () => {
    const h = handlers();
    await runWidgetLaunch({ action: "toggle_playback" }, h);
    expect(h.togglePlayback).toHaveBeenCalledOnce();
    expect(h.playStation).not.toHaveBeenCalled();
  });

  it("pauses or resumes the loaded station instead of reloading it on a warm tap", async () => {
    const h = { ...handlers(), currentStation: { streamUrl: "https://stream.example/bbc" } as import("@/types/radio").RadioStation };
    await runWidgetLaunch({ action: "toggle_playback", name: "BBC", streamUrl: "https://stream.example/bbc" }, h);
    expect(h.togglePlayback).toHaveBeenCalledOnce();
    expect(h.playStation).not.toHaveBeenCalled();
  });

  it("loads the widget station when the page has another station loaded", async () => {
    const h = { ...handlers(), currentStation: { streamUrl: "https://stream.example/other" } as import("@/types/radio").RadioStation };
    await runWidgetLaunch({ action: "toggle_playback", name: "BBC", streamUrl: "https://stream.example/bbc" }, h);
    expect(h.playStation).toHaveBeenCalledWith(expect.objectContaining({ name: "BBC", streamUrl: "https://stream.example/bbc" }));
    expect(h.togglePlayback).not.toHaveBeenCalled();
  });

  it("opens alarm settings without starting audio", async () => {
    const h = handlers();
    await runWidgetLaunch({ action: "open_alarm" }, h);
    expect(h.openAlarm).toHaveBeenCalledOnce();
    expect(h.playStation).not.toHaveBeenCalled();
    expect(h.togglePlayback).not.toHaveBeenCalled();
  });

  it("does nothing for an empty action", async () => {
    const h = handlers();
    await runWidgetLaunch({ action: "" }, h);
    expect(h.openAlarm).not.toHaveBeenCalled();
    expect(h.playStation).not.toHaveBeenCalled();
    expect(h.togglePlayback).not.toHaveBeenCalled();
  });
});

describe("alarm state changed from the home-screen widget", () => {
  it("reads back an alarm enabled natively with its time, days and station", () => {
    const next = reconcileNativeAlarm(baseAlarm, { enabled: true, hour: 6, minute: 45, days: "1,2,3", stationId: "nrj", name: "NRJ", streamUrl: "https://stream.example/nrj", logo: "logo.png" });
    expect(next).toEqual(expect.objectContaining({ enabled: true, hour: 6, minute: 45, days: [1, 2, 3] }));
    expect(next.station).toEqual(expect.objectContaining({ id: "nrj", name: "NRJ", streamUrl: "https://stream.example/nrj" }));
  });

  it("turns off a one-shot alarm after Android consumed it", () => {
    const current = { ...baseAlarm, enabled: true };
    const next = reconcileNativeAlarm(current, { enabled: false, hour: 7, minute: 0, days: "", stationId: "", name: "", streamUrl: "", logo: "" });
    expect(next.enabled).toBe(false);
    expect(next.days).toEqual([]);
  });

  it("does not turn an empty repeat list into Sunday", () => {
    const next = reconcileNativeAlarm(baseAlarm, { enabled: false, hour: 7, minute: 0, days: "", stationId: "", name: "", streamUrl: "", logo: "" });
    expect(next).toBe(baseAlarm);
  });
});
