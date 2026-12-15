import type { RadioStation } from "@/types/radio";

export type FavoriteSortMode = "name" | "country" | "genre" | "collection";

export interface FavoriteGroup {
  key: string;
  title: string;
  stations: RadioStation[];
}

export interface FavoriteGroupLabels {
  unknownCountry: string;
  unknownGenre: string;
  noCollection: string;
}

/** Return the first letter used by the A-Z sections, folding accented Latin letters. */
function initialOf(name: string): string {
  const first = Array.from(name.trim())[0];
  if (!first) return "#";
  const withoutAccent = first.normalize("NFD").replace(/\p{M}/u, "");
  const letter = Array.from(withoutAccent)[0] ?? first;
  if (!/\p{L}/u.test(letter)) return "#";
  return Array.from(letter.toLocaleUpperCase())[0] ?? "#";
}

function capitalise(value: string): string {
  const [first, ...rest] = Array.from(value);
  return (first?.toLocaleUpperCase() ?? "") + rest.join("");
}

/** Stable identity and visible title of the section containing one station. */
export function favoriteGroupForStation(
  station: RadioStation,
  mode: FavoriteSortMode,
  labels: FavoriteGroupLabels,
): Pick<FavoriteGroup, "key" | "title"> {
  if (mode === "name") {
    const initial = initialOf(station.name);
    return { key: `name:${initial}`, title: initial };
  }

  if (mode === "country") {
    const country = station.country?.trim() ?? "";
    return { key: `country:${country}`, title: country || labels.unknownCountry };
  }

  if (mode === "genre") {
    const genre = station.tags[0]?.trim().toLocaleLowerCase() ?? "";
    return { key: `genre:${genre}`, title: genre ? capitalise(genre) : labels.unknownGenre };
  }

  const collection = station.collectionName?.trim() ?? "";
  return collection
    ? { key: `collection:${collection}`, title: collection }
    : { key: "collection:none", title: labels.noCollection };
}

/** Group and alphabetise a favourite list without mutating the caller's stations. */
export function groupFavorites(
  stations: RadioStation[],
  mode: FavoriteSortMode,
  labels: FavoriteGroupLabels,
): FavoriteGroup[] {
  const groups = new Map<string, FavoriteGroup>();

  for (const station of stations) {
    const { key, title } = favoriteGroupForStation(station, mode, labels);
    const group = groups.get(key) ?? { key, title, stations: [] };
    group.stations.push(station);
    groups.set(key, group);
  }

  return Array.from(groups.values())
    .map(group => ({
      ...group,
      stations: [...group.stations].sort((a, b) =>
        a.name.localeCompare(b.name) || a.id.localeCompare(b.id)),
    }))
    .sort((a, b) => a.title.localeCompare(b.title) || a.key.localeCompare(b.key));
}
