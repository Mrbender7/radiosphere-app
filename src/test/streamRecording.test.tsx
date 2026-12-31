import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Blob as NodeBlob } from "node:buffer";
import { StreamBufferProvider, useStreamBuffer } from "@/contexts/StreamBufferContext";

const state = vi.hoisted(() => ({
  isPremium: true,
  currentStation: { id: "test", name: "Test Radio", streamUrl: "https://radio.test/live" },
}));
vi.mock("@/contexts/PlayerContext", () => ({
  usePlayer: () => ({ currentStation: state.currentStation, isPlaying: true }),
  globalAudio: new EventTarget(),
}));
vi.mock("@/contexts/PremiumContext", () => ({ usePremium: () => state }));
vi.mock("@/contexts/LanguageContext", () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
vi.mock("sonner", () => ({ toast: Object.assign(vi.fn(), { success: vi.fn(), info: vi.fn() }) }));

let nextRead: (value: { done: boolean; value?: Uint8Array }) => void;
const wrapper = ({ children }: { children: React.ReactNode }) => <StreamBufferProvider>{children}</StreamBufferProvider>;
async function send(bytes: Uint8Array) {
  await act(async () => { nextRead({ done: false, value: bytes }); });
}
async function bytesOf(blob: Blob) {
  return [...new Uint8Array(await blob.arrayBuffer())];
}
beforeEach(() => {
  state.isPremium = true;
  state.currentStation = { id: "test", name: "Test Radio", streamUrl: "https://radio.test/live" };
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-31T12:00:00Z"));
  vi.stubGlobal("Blob", NodeBlob);
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
    ok: true,
    headers: { get: () => "audio/mpeg" },
    body: { getReader: () => ({ read: () => new Promise(resolve => { nextRead = resolve; }) }) },
  }));
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); });

async function setup() {
  const hook = renderHook(useStreamBuffer, { wrapper });
  await act(async () => {});
  await send(new Uint8Array([11, 12]));
  act(() => hook.result.current.startRecording());
  return hook;
}

describe("TimeBack recording separate from rewind", () => {
  it("keeps the start when the rolling buffer evicts more than 6 MB", async () => {
    const { result } = await setup();
    await send(new Uint8Array(7 * 1024 * 1024).fill(21));
    await send(new Uint8Array([31, 32]));
    let recording: Awaited<ReturnType<typeof result.current.stopRecording>>;
    await act(async () => { recording = await result.current.stopRecording(); });
    expect(recording!.blob.size).toBe(7 * 1024 * 1024 + 4);
    const bytes = new Uint8Array(await recording!.blob.arrayBuffer());
    expect([...bytes.slice(0, 2)]).toEqual([11, 12]);
    expect([...bytes.slice(-2)]).toEqual([31, 32]);
    expect(result.current.isRecording).toBe(false);
  });

  it("retains the complete 30-minute recording and publishes it at the Premium deadline", async () => {
    const { result } = await setup();
    for (let minute = 1; minute < 30; minute++) {
      await act(async () => { vi.advanceTimersByTime(60_000); });
      await send(new Uint8Array([minute]));
    }
    await act(async () => { vi.advanceTimersByTime(60_000); });
    expect(result.current.isRecording).toBe(false);
    expect(await bytesOf(result.current.completedRecording!.blob)).toEqual([11, 12, ...Array.from({ length: 29 }, (_, i) => i + 1)]);
    act(() => result.current.consumeRecording());
    expect(result.current.completedRecording).toBeNull();
  });

  it("keeps the free limit at one minute and publishes its file", async () => {
    state.isPremium = false;
    const { result } = await setup();
    expect(result.current.maxRecordingSeconds).toBe(60);
    await send(new Uint8Array([22]));
    await act(async () => { vi.advanceTimersByTime(60_000); });
    expect(result.current.isRecording).toBe(false);
    expect(await bytesOf(result.current.completedRecording!.blob)).toEqual([11, 12, 22]);
  });

  it("starts a second recording without including the previous recording", async () => {
    const { result } = await setup();
    await send(new Uint8Array([21]));
    await act(async () => { await result.current.stopRecording(); });
    await send(new Uint8Array([31]));
    act(() => result.current.startRecording());
    await send(new Uint8Array([41]));
    let recording: Awaited<ReturnType<typeof result.current.stopRecording>>;
    await act(async () => { recording = await result.current.stopRecording(); });
    expect(await bytesOf(recording!.blob)).toEqual([31, 41]);
  });

  it("stops before exceeding the independent 128 MB memory guard and retains the file", async () => {
    const { result } = await setup();
    // Reusing the same typed array keeps the test itself lightweight.
    const chunk = new Uint8Array(1024 * 1024);
    for (let i = 0; i < 127; i++) await send(chunk);
    await send(chunk);
    expect(result.current.isRecording).toBe(false);
    expect(result.current.completedRecording!.blob.size).toBe(127 * 1024 * 1024 + 2);
  });

  it("cancels a recording when the station changes, without mixing stations", async () => {
    const { result, rerender } = await setup();
    state.currentStation = { ...state.currentStation, id: "other", name: "Other Radio" };
    await act(async () => { rerender(); });
    expect(result.current.isRecording).toBe(false);
    await send(new Uint8Array([99]));
    act(() => result.current.startRecording());
    let recording: Awaited<ReturnType<typeof result.current.stopRecording>>;
    await act(async () => { recording = await result.current.stopRecording(); });
    expect(await bytesOf(recording!.blob)).toEqual([99]);
    expect(recording!.fileName).toContain("Other_Radio");
  });
});
