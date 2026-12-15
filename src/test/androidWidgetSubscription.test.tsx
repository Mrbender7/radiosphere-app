import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { useAndroidWidgetLaunch } from "@/hooks/useAndroidWidgetLaunch";
import type { WidgetLaunch } from "@/lib/widgetLaunch";

const native = vi.hoisted(() => ({ consume: vi.fn(), addListener: vi.fn(), remove: vi.fn() }));
vi.mock("@/plugins/RadioAutoPlugin", () => ({ consumeWidgetLaunch: native.consume, RadioAutoPlugin: { addListener: native.addListener } }));

const handlers = () => ({ playStation: vi.fn(), togglePlayback: vi.fn(), openAlarm: vi.fn() });
const station: WidgetLaunch = { action: "toggle_playback", name: "BBC World Service", streamUrl: "https://stream.example/bbc" };

beforeEach(() => {
  vi.clearAllMocks();
  (window as any).Capacitor = { isNativePlatform: () => true, getPlatform: () => "android" };
  native.addListener.mockResolvedValue({ remove: native.remove });
  native.consume.mockResolvedValue({ action: "" });
});
afterEach(() => { cleanup(); delete (window as any).Capacitor; });

describe("Android widget subscription", () => {
  it("keeps a pending cold action across player rerenders and uses the latest handlers once", async () => {
    let resolve!: (launch: WidgetLaunch) => void;
    native.consume.mockReturnValue(new Promise<WidgetLaunch>(r => { resolve = r; }));
    const first = handlers();
    const next = handlers();
    const { rerender } = renderHook(({ h }) => useAndroidWidgetLaunch(true, h), { initialProps: { h: first } });
    await waitFor(() => expect(native.consume).toHaveBeenCalledOnce());
    rerender({ h: next });
    await act(async () => { resolve(station); });
    expect(next.playStation).toHaveBeenCalledOnce();
    expect(first.playStation).not.toHaveBeenCalled();
    expect(native.consume).toHaveBeenCalledOnce();
    expect(native.addListener).toHaveBeenCalledOnce();
    expect(native.remove).not.toHaveBeenCalled();
  });

  it("installs the listener before consuming the cold action", async () => {
    let registered!: (listener: { remove: () => void }) => void;
    native.addListener.mockReturnValue(new Promise(r => { registered = r; }));
    renderHook(() => useAndroidWidgetLaunch(true, handlers()));
    expect(native.consume).not.toHaveBeenCalled();
    await act(async () => { registered({ remove: native.remove }); });
    expect(native.consume).toHaveBeenCalledOnce();
  });

  it("handles a warm tap with no currently loaded station using its full native payload", async () => {
    const h = handlers();
    renderHook(() => useAndroidWidgetLaunch(true, h));
    await waitFor(() => expect(native.consume).toHaveBeenCalledOnce());
    const dispatch = native.addListener.mock.calls[0][1];
    await act(async () => { dispatch(station); });
    expect(h.playStation).toHaveBeenCalledWith(expect.objectContaining({ name: station.name, streamUrl: station.streamUrl }));
    expect(h.togglePlayback).not.toHaveBeenCalled();
  });

  it("waits until the welcome page is dismissed", async () => {
    const { rerender } = renderHook(({ enabled }) => useAndroidWidgetLaunch(enabled, handlers()), { initialProps: { enabled: false } });
    expect(native.consume).not.toHaveBeenCalled();
    expect(native.addListener).not.toHaveBeenCalled();
    rerender({ enabled: true });
    await waitFor(() => expect(native.consume).toHaveBeenCalledOnce());
  });

  it("never consumes or subscribes in the browser", () => {
    delete (window as any).Capacitor;
    renderHook(() => useAndroidWidgetLaunch(true, handlers()));
    expect(native.consume).not.toHaveBeenCalled();
    expect(native.addListener).not.toHaveBeenCalled();
  });

  it("removes the listener and does not play after unmounting", async () => {
    let resolve!: (launch: WidgetLaunch) => void;
    native.consume.mockReturnValue(new Promise<WidgetLaunch>(r => { resolve = r; }));
    const h = handlers();
    const { unmount } = renderHook(() => useAndroidWidgetLaunch(true, h));
    await waitFor(() => expect(native.consume).toHaveBeenCalledOnce());
    unmount();
    await act(async () => { resolve(station); });
    expect(native.remove).toHaveBeenCalledOnce();
    expect(h.playStation).not.toHaveBeenCalled();
  });
});