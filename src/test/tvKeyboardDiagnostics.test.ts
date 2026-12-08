import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useTvNavigation } from "@/hooks/useTvNavigation";

const mocks = vi.hoisted(() => ({
  native: vi.fn(() => true),
  state: vi.fn(),
  listener: vi.fn(() => Promise.resolve({ remove: vi.fn() })),
  toast: Object.assign(vi.fn(), { error: vi.fn() }),
}));

vi.mock("@capacitor/core", () => ({ Capacitor: { isNativePlatform: mocks.native } }));
vi.mock("@/plugins/RadioAutoPlugin", () => ({
  RadioAutoPlugin: { getKeyboardState: mocks.state, addListener: mocks.listener },
}));
vi.mock("sonner", () => ({ toast: mocks.toast }));

describe("TV keyboard diagnostics stay in the console", () => {
  let field: HTMLInputElement;
  let unmount: () => void;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    vi.spyOn(console, "info").mockImplementation(() => {});
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
      x: 0, y: 0, left: 0, top: 0, right: 200, bottom: 40, width: 200, height: 40,
      toJSON: () => ({}),
    });
    field = document.createElement("input");
    field.type = "search";
    field.scrollIntoView = vi.fn();
    document.body.append(field);
    ({ unmount } = renderHook(() => useTvNavigation(true)));
  });

  afterEach(() => {
    unmount();
    field.remove();
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  function pressOk() {
    act(() => {
      field.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    });
  }

  it("keeps a cold-starting keyboard editable beyond one second without any toast", async () => {
    mocks.state.mockResolvedValue({ visible: false });
    expect(field.readOnly).toBe(true);
    pressOk();
    expect(field.readOnly).toBe(false);
    expect(document.activeElement).toBe(field);
    await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
    expect(mocks.state).toHaveBeenCalledTimes(1);
    expect(console.info).toHaveBeenCalledWith("[RadioSphere][TV-KB] check reason=KB_CLOSED");
    expect(mocks.toast).not.toHaveBeenCalled();
    expect(mocks.toast.error).not.toHaveBeenCalled();
    await act(async () => { await vi.advanceTimersByTimeAsync(600); });
    expect(field.readOnly).toBe(false);
    field.value = "France";
    pressOk();
    await act(async () => { await vi.advanceTimersByTimeAsync(0); });
    expect(field.readOnly).toBe(true);
    expect(field.value).toBe("France");
    expect(console.info).toHaveBeenCalledWith("[RadioSphere][TV-KB] close reason=enter");
  });

  it("logs native diagnostic failures without displaying an error or locking the field", async () => {
    mocks.state.mockRejectedValue({ code: "KB_STATE_FAILED" });
    pressOk();
    await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
    expect(console.info).toHaveBeenCalledWith("[RadioSphere][TV-KB] check reason=KB_STATE_FAILED");
    expect(mocks.toast).not.toHaveBeenCalled();
    expect(mocks.toast.error).not.toHaveBeenCalled();
    expect(field.readOnly).toBe(false);
    expect(document.activeElement).toBe(field);
  });
});