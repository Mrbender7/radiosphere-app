import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StationInfoModal } from "@/components/StationInfoModal";
import type { RadioStation } from "@/types/radio";

const state = vi.hoisted(() => ({ tv: false }));
vi.mock("@/hooks/useTvMode", () => ({ useTvMode: () => state.tv }));
vi.mock("@/contexts/LanguageContext", () => ({ useTranslation: () => ({ t: (key: string) => key, language: "fr" }) }));
vi.mock("@/services/RadioService", () => ({ fetchStationDetails: vi.fn(async () => null) }));

afterEach(() => { cleanup(); state.tv = false; });

const station = {
  id: "bbc", name: "BBC World Service", country: "United Kingdom", countryCode: "GB",
  language: "English", tags: ["news"], homepage: "https://bbc.co.uk", codec: "MP3",
  bitrate: 128, votes: 42, streamUrl: "https://example.org/stream",
} as RadioStation;

const openPanel = () => render(
  <QueryClientProvider client={new QueryClient()}>
    <StationInfoModal station={station} open onClose={vi.fn()} />
  </QueryClientProvider>,
);

const infoRows = () => Array.from(screen.getByRole("dialog").querySelectorAll("dl > div"));

describe("station information panel on a television", () => {
  it("puts a stop on every information line so the remote can scroll the panel", () => {
    state.tv = true;
    openPanel();
    const rows = infoRows();
    expect(rows.length).toBeGreaterThan(5);
    expect(rows.every(row => row.getAttribute("tabindex") === "0")).toBe(true);
  });

  it("leaves the lines out of the phone's tab order", () => {
    state.tv = false;
    openPanel();
    const rows = infoRows();
    expect(rows.length).toBeGreaterThan(5);
    expect(rows.every(row => !row.hasAttribute("tabindex"))).toBe(true);
  });
});
