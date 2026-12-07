import type { HistoryEntry } from "@/lib/history";
import type { Track } from "@/types/music";

export interface GenrePreference {
  genre: string;
  source: "jiosaavn";
}

export function getIndianMixTracks(
  genre: string,
  userTracks: readonly Track[],
  recommendations: readonly Track[],
  limit = 30,
): Track[] {
  const genreKey = genre.toLowerCase();
  const favorites = userTracks
    .filter(
      (track) =>
        track.source === "jiosaavn" &&
        track.isPlayable &&
        track.genre?.trim().toLowerCase() === genreKey,
    )
    .slice(0, 5);
  return [
    ...new Map(
      [
        ...favorites,
        ...recommendations.filter((track) => track.source === "jiosaavn" && track.isPlayable),
      ].map((track) => [track.id, track]),
    ).values(),
  ].slice(0, limit);
}

interface GenreScores {
  genre: string;
  score: number;
}

/** Rank distinct genres using liked tracks and recent listening history. */
export function getTopGenrePreferences(
  likedTracks: readonly Track[],
  history: readonly HistoryEntry[],
  limit = 3,
): GenrePreference[] {
  const scores = new Map<string, GenreScores>();

  const addTrack = (track: Track, weight: number) => {
    const genre = track.genre?.trim();
    if (!genre || track.source === "local") return;

    const key = genre.toLowerCase();
    let preference = scores.get(key);
    if (!preference) {
      preference = { genre, score: 0 };
      scores.set(key, preference);
    }

    preference.score += weight;
  };

  for (const track of likedTracks) addTrack(track, 2);

  const seenHistory = new Set<string>();
  for (const entry of history.slice(0, 50)) {
    if (seenHistory.has(entry.track.id)) continue;
    seenHistory.add(entry.track.id);
    addTrack(entry.track, 1);
  }

  return [...scores.values()]
    .sort((a, b) => b.score - a.score)
    .slice(0, Math.max(0, limit))
    .map(({ genre }) => ({ genre, source: "jiosaavn" }));
}
