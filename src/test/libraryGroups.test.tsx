import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { LibraryPage } from "@/pages/LibraryPage";
import type { RadioStation } from "@/types/radio";

const state = vi.hoisted(() => ({ premium: true }));

vi.mock("@/contexts/LanguageContext", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("@/contexts/PremiumContext", () => ({
  usePremium: () => ({ isPremium: state.premium }),
}));
vi.mock("@/contexts/FavoritesContext", () => ({
  useFavoritesContext: () => ({ collections: ["Morning"] }),
}));
vi.mock("@/components/StationCard", () => ({
  StationCard: ({ station }: { station: RadioStation }) => <div>{station.name}</div>,
}));
vi.mock("@/components/FavoriteEditModal", () => ({ FavoriteEditModal: () => null }));
vi.mock("@/components/PremiumPaywallModal", () => ({
  PremiumPaywallModal: ({ open }: { open: boolean }) => open ? <div>Premium paywall open</div> : null,
}));

afterEach(() => {
  cleanup();
  state.premium = true;
});

function station(id: string, name: string, extra: Partial<RadioStation> = {}): RadioStation {
  return {
    id,
    name,
    country: "Belgium",
    tags: ["news"],
    collectionName: "Morning",
    ...extra,
  } as RadioStation;
}

function renderLibrary(favorites: RadioStation[]) {
  return render(
    <LibraryPage favorites={favorites} isFavorite={() => true} onToggleFavorite={vi.fn()} />,
  );
}

function groupButton(title: string, expanded = false) {
  return screen.getByRole("button", {
    name: `${expanded ? "favorites.collapseGroup" : "favorites.expandGroup"} : ${title}`,
    expanded,
  });
}

describe("Library favourite groups", () => {
  it.each(["Name", "Country", "Genre", "Collection"])("opens and closes all sections in %s mode", sort => {
    renderLibrary([
      station("1", "Alpha FM"),
      station("2", "Bravo FM", { country: "France", tags: ["jazz"], collectionName: undefined }),
    ]);
    fireEvent.click(screen.getByRole("button", { name: `favorites.sort${sort}` }));
    fireEvent.click(screen.getByRole("button", { name: "favorites.collapseAll" }));
    expect(screen.queryByText("Alpha FM")).not.toBeInTheDocument();
    expect(screen.queryByText("Bravo FM")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "favorites.expandAll" }));
    expect(screen.getByText("Alpha FM")).toBeInTheDocument();
    expect(screen.getByText("Bravo FM")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "favorites.collapseAll" }));
    expect(screen.queryByText("Alpha FM")).not.toBeInTheDocument();
    expect(screen.queryByText("Bravo FM")).not.toBeInTheDocument();
  });

  it("opens A-Z sections when favourites arrive after mount", () => {
    const view = renderLibrary([]);
    view.rerender(<LibraryPage favorites={[station("1", "Alpha FM")]} isFavorite={() => true} onToggleFavorite={vi.fn()} />);
    expect(screen.getByText("Alpha FM")).toBeInTheDocument();
    expect(groupButton("A", true)).toBeInTheDocument();
  });


  it("opens A-Z by default and closes other modes, including after switching back", () => {
    renderLibrary([station("1", "Alpha FM")]);
    expect(screen.getByText("Alpha FM")).toBeInTheDocument();
    expect(groupButton("A", true)).toBeInTheDocument();

    for (const [sortKey, title] of [
      ["favorites.sortCountry", "Belgium"],
      ["favorites.sortGenre", "News"],
      ["favorites.sortCollection", "Morning"],
    ]) {
      fireEvent.click(screen.getByRole("button", { name: sortKey }));
      expect(screen.queryByText("Alpha FM")).not.toBeInTheDocument();
      expect(groupButton(title)).toBeInTheDocument();
    }
    fireEvent.click(screen.getByRole("button", { name: "favorites.sortName" }));
    expect(screen.getByText("Alpha FM")).toBeInTheDocument();
    expect(groupButton("A", true)).toBeInTheDocument();
  });

  it("opens and closes each section independently", () => {
    renderLibrary([station("1", "Alpha FM"), station("2", "Bravo FM")]);

    fireEvent.click(groupButton("A", true));
    expect(screen.queryByText("Alpha FM")).not.toBeInTheDocument();
    expect(screen.getByText("Bravo FM")).toBeInTheDocument();
    fireEvent.click(groupButton("B", true));
    expect(screen.queryByText("Bravo FM")).not.toBeInTheDocument();
    fireEvent.click(groupButton("A"));
    expect(screen.getByText("Alpha FM")).toBeInTheDocument();
    expect(screen.queryByText("Bravo FM")).not.toBeInTheDocument();
  });

  it("shows the exact station count in a group header", () => {
    renderLibrary([station("1", "Alpha FM"), station("2", "Bravo FM")]);
    fireEvent.click(screen.getByRole("button", { name: "favorites.sortCountry" }));
    expect(within(groupButton("Belgium")).getByText("2")).toBeInTheDocument();
  });

  it("opens Premium instead of changing a free user's sorting mode", () => {
    state.premium = false;
    renderLibrary([station("1", "Alpha FM")]);

    fireEvent.click(screen.getByRole("button", { name: /favorites.sortCollection/ }));
    expect(screen.getByText("Premium paywall open")).toBeInTheDocument();
    expect(groupButton("A", true)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /favorites.expandGroup : Morning/ })).not.toBeInTheDocument();
  });

  it("offers collection sections including unassigned stations to Premium users", () => {
    renderLibrary([
      station("1", "Alpha FM"),
      station("2", "Unassigned FM", { collectionName: undefined }),
    ]);

    fireEvent.click(screen.getByRole("button", { name: "favorites.sortCollection" }));
    expect(groupButton("Morning")).toBeInTheDocument();
    expect(groupButton("favorites.noCollection")).toBeInTheDocument();
  });
});
