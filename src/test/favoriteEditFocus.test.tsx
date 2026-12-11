import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { FavoriteEditModal } from "@/components/FavoriteEditModal";
import type { RadioStation } from "@/types/radio";

const state = vi.hoisted(() => ({ premium: true, tv: false }));
vi.mock("@/contexts/FavoritesContext", () => ({ useFavoritesContext: () => ({ collections: [], updateFavoriteMeta: vi.fn() }) }));
vi.mock("@/contexts/LanguageContext", () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
vi.mock("@/contexts/PremiumContext", () => ({ usePremium: () => ({ isPremium: state.premium }) }));
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock("@/hooks/useTvMode", () => ({ useTvMode: () => state.tv }));
vi.mock("@/hooks/usePodcastMatch", () => ({ usePodcastMatch: () => null }));
vi.mock("@/components/PodcastSphereLink", () => ({ PodcastSphereCard: () => null }));
vi.mock("@/components/PremiumPaywallModal", () => ({ PremiumPaywallModal: () => null }));

afterEach(() => { cleanup(); state.premium = true; state.tv = false; });

const station = { id: "bbc", name: "BBC World Service" } as RadioStation;
const openCard = () => render(<FavoriteEditModal station={station} open onOpenChange={vi.fn()} />);

describe("favorite Collection focus", () => {
  it("does not automatically focus the editable Collection field on phones", async () => {
    openCard();
    await waitFor(() => expect(screen.getByRole("dialog")).toHaveFocus());
    expect(screen.getByRole("textbox")).not.toHaveFocus();
  });

  it("allows selecting and editing Collection after opening", async () => {
    openCard();
    await waitFor(() => expect(screen.getByRole("dialog")).toHaveFocus());
    const input = screen.getByRole("textbox");
    input.focus();
    fireEvent.change(input, { target: { value: "News" } });
    expect(input).toHaveFocus();
    expect(input).toHaveValue("News");
  });

  it("preserves automatic field focus for TV remote navigation", async () => {
    state.tv = true;
    openCard();
    await waitFor(() => expect(screen.getByRole("textbox")).toHaveFocus());
  });

  it("keeps free users' Collection field locked without focusing it", async () => {
    state.premium = false;
    openCard();
    await waitFor(() => expect(screen.getByRole("dialog")).toHaveFocus());
    expect(screen.getByRole("textbox")).toHaveAttribute("readonly");
  });
});