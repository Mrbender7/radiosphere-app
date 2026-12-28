import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { ShibaPlayerAnimation } from "@/components/ShibaPlayerAnimation";

const playback = vi.hoisted(() => ({ isPlaying: false }));
vi.mock("@/contexts/PlayerContext", () => ({ usePlayer: () => playback }));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  playback.isPlaying = false;
});

describe("full-player animation playback", () => {
  it("keeps Hiro at 1.5x speed when paused, playing and resumed", () => {
    vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
    vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
    const { container, rerender } = render(<ShibaPlayerAnimation />);
    const video = container.querySelector("video");
    if (!video) throw new Error("Missing animation video");
    expect(video.playbackRate).toBe(1.5);

    playback.isPlaying = true;
    rerender(<ShibaPlayerAnimation />);
    expect(video.playbackRate).toBe(1.5);

    playback.isPlaying = false;
    rerender(<ShibaPlayerAnimation />);
    expect(video.playbackRate).toBe(1.5);

    playback.isPlaying = true;
    rerender(<ShibaPlayerAnimation />);
    expect(video.playbackRate).toBe(1.5);
  });

  it("plays when the radio plays, freezes on pause and resumes without rewinding", () => {
    const play = vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
    const pause = vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
    const { container, rerender } = render(<ShibaPlayerAnimation />);
    const video = container.querySelector("video");
    if (!video) throw new Error("Missing animation video");
    expect(pause).toHaveBeenCalledTimes(1);
    expect(play).not.toHaveBeenCalled();

    playback.isPlaying = true;
    rerender(<ShibaPlayerAnimation />);
    expect(play).toHaveBeenCalledTimes(1);
    video.currentTime = 1.25;

    playback.isPlaying = false;
    rerender(<ShibaPlayerAnimation />);
    expect(pause).toHaveBeenCalledTimes(2);
    expect(video.currentTime).toBe(1.25);

    playback.isPlaying = true;
    rerender(<ShibaPlayerAnimation />);
    expect(play).toHaveBeenCalledTimes(2);
    expect(video.currentTime).toBe(1.25);
  });

  it("pauses when suspended by an overlay and resumes when visible again", () => {
    const play = vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
    const pause = vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
    playback.isPlaying = true;
    const { rerender } = render(<ShibaPlayerAnimation suspended={false} />);
    expect(play).toHaveBeenCalledTimes(1);

    rerender(<ShibaPlayerAnimation suspended={true} />);
    expect(pause).toHaveBeenCalledTimes(1);

    rerender(<ShibaPlayerAnimation suspended={false} />);
    expect(play).toHaveBeenCalledTimes(2);
  });
});