import { describe, expect, it } from "vitest";
import { groupFavorites } from "@/lib/favoriteGroups";
import type { RadioStation } from "@/types/radio";

const labels = {
  unknownCountry: "Unknown country",
  unknownGenre: "Unknown genre",
  noCollection: "No collection",
};

function station(
  id: string,
  name: string,
  extra: Partial<RadioStation> = {},
): RadioStation {
  return {
    id,
    name,
    country: "Belgium",
    tags: ["news"],
    ...extra,
  } as RadioStation;
}

describe("favourite groups", () => {
  it("groups A-Z by initial, folds accents and puts non-letters under #", () => {
    const groups = groupFavorites([
      station("e", "Éclair FM"),
      station("a", "Alpha FM"),
      station("1", "123 Radio"),
      station("b", "Bravo FM"),
    ], "name", labels);

    expect(groups.map(group => group.title)).toEqual(["#", "A", "B", "E"]);
  });

  it("alphabetises A-Z sections and their stations", () => {
    const groups = groupFavorites([
      station("b2", "Zulu", { name: "Bravo Zulu" }),
      station("a", "Alpha"),
      station("b1", "Alpha Bravo", { name: "Bravo Alpha" }),
    ], "name", labels);

    expect(groups.map(group => group.title)).toEqual(["A", "B"]);
    expect(groups[1].stations.map(item => item.name)).toEqual(["Bravo Alpha", "Bravo Zulu"]);
  });

  it("groups by country and sorts stations inside Belgium", () => {
    const groups = groupFavorites([
      station("2", "Studio Brussel"),
      station("1", "Bel RTL"),
      station("3", "Mystery", { country: "" }),
    ], "country", labels);

    const belgium = groups.find(group => group.title === "Belgium");
    expect(belgium?.stations.map(item => item.name)).toEqual(["Bel RTL", "Studio Brussel"]);
    expect(groups.some(group => group.title === labels.unknownCountry)).toBe(true);
  });

  it("groups by the first genre and labels stations without one", () => {
    const groups = groupFavorites([
      station("1", "Jazz FM", { tags: ["Jazz", "Smooth"] }),
      station("2", "Unknown", { tags: [] }),
    ], "genre", labels);

    expect(groups.map(group => group.title)).toEqual(["Jazz", labels.unknownGenre]);
  });

  it("groups by collection and keeps unassigned stations together", () => {
    const groups = groupFavorites([
      station("1", "Disney Hits", { collectionName: "Disney" }),
      station("2", "Jazz FM", { collectionName: "Jazz du dimanche" }),
      station("3", "BBC", { collectionName: " " }),
    ], "collection", labels);

    expect(groups.map(group => group.title)).toEqual(["Disney", "Jazz du dimanche", labels.noCollection]);
  });

  it("keeps an unassigned section distinct from a collection with the same visible name", () => {
    const groups = groupFavorites([
      station("1", "Assigned", { collectionName: labels.noCollection }),
      station("2", "Unassigned", { collectionName: undefined }),
    ], "collection", labels);

    expect(groups).toHaveLength(2);
    expect(new Set(groups.map(group => group.key)).size).toBe(2);
  });

  it("does not mutate the original favourites order", () => {
    const favourites = [station("2", "Zulu"), station("1", "Alpha")];
    groupFavorites(favourites, "name", labels);
    expect(favourites.map(item => item.name)).toEqual(["Zulu", "Alpha"]);
  });
});
