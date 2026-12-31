import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });
describe("station information record", () => {
  it("keeps every returned field of the selected station without normalizing it away", async () => {
    const record = { stationuuid: "chosen", name: "Selected radio", geo_lat: null, lastcheckok: 0, clickcount: 1234, custom_field: "provided by Radio Browser" };
    vi.stubGlobal("fetch", vi.fn(async (url: string) => new Response(JSON.stringify(url.includes("/servers") ? [] : [{stationuuid:"other"}, record]), { headers: { "Content-Type": "application/json" } })));
    const { fetchStationDetails } = await import("@/services/RadioService");
    expect(await fetchStationDetails("chosen")).toEqual(record);
  });
  it("does not show information from a different station", async () => {
    vi.stubGlobal("fetch", vi.fn(async (url: string) => new Response(JSON.stringify(url.includes("/servers") ? [] : [{stationuuid:"other"}]), { headers: { "Content-Type": "application/json" } })));
    const { fetchStationDetails } = await import("@/services/RadioService");
    expect(await fetchStationDetails("chosen")).toBeNull();
  });
  it("does not request the whole catalogue for a station with no ID", async () => {
    const fetch = vi.fn(); vi.stubGlobal("fetch", fetch);
    const { fetchStationDetails } = await import("@/services/RadioService");
    expect(await fetchStationDetails("")).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });
});
