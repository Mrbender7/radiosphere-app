import { describe, it, expect } from "vitest";
import { planDeadStreamToast } from "@/lib/deadStreamToast";

describe("planDeadStreamToast", () => {
  it("shows a Remove button for 9 seconds when the station is a favorite", () => {
    const plan = planDeadStreamToast(true);
    expect(plan.showRemoveAction).toBe(true);
    expect(plan.duration).toBe(9000);
  });

  it("shows no button and disappears after 5 seconds when the station is not a favorite", () => {
    const plan = planDeadStreamToast(false);
    expect(plan.showRemoveAction).toBe(false);
    expect(plan.duration).toBe(5000);
  });
});
