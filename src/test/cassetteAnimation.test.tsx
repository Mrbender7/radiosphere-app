import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { CassetteAnimation } from "@/components/CassetteAnimation";

afterEach(cleanup);

describe("TimeBack cassette reel rotation", () => {
  it("runs both reels with stable durations while playing and freezes them on pause", () => {
    const { getByTestId, rerender } = render(
      <CassetteAnimation duration={5} maxDuration={60} isSpinning={true} isRecording={false} />
    );
    const left = getByTestId("timeback-reel-0");
    const right = getByTestId("timeback-reel-1");
    expect(left.style.animationPlayState).toBe("running");
    expect(right.style.animationPlayState).toBe("running");
    expect(left.style.animationDuration).toBe("3.2s");
    expect(right.style.animationDuration).toBe("2.6s");

    // Advancing buffer duration does not change animationDuration (no phase jump)
    rerender(<CassetteAnimation duration={28} maxDuration={60} isSpinning={true} isRecording={false} />);
    expect(left.style.animationDuration).toBe("3.2s");
    expect(right.style.animationDuration).toBe("2.6s");

    // Recording accelerates both reels slightly
    rerender(<CassetteAnimation duration={12} maxDuration={60} isSpinning={true} isRecording={true} />);
    expect(left.style.animationDuration).toBe("2.2s");
    expect(right.style.animationDuration).toBe("1.8s");

    // Pausing freezes the reels in place
    rerender(<CassetteAnimation duration={12} maxDuration={60} isSpinning={false} isRecording={false} />);
    expect(left.style.animationPlayState).toBe("paused");
    expect(right.style.animationPlayState).toBe("paused");
  });
});