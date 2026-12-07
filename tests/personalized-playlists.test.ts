import { describe, expect, it } from "vitest";
import { getIndianMixTracks, getTopGenrePreferences } from "@/lib/personalized-playlists";
import type { HistoryEntry } from "@/lib/history";
import type { Track } from "@/types/music";

function track(
  id: string,
  source: Track["source"],
  genre?: string,
): Track {
  return {
    id,
    providerId: id,
    source,
    title: id,
    artist: { id: "artist", name: "Artist" },
    duration: 100,
    isPlayable: true,
    genre,
  };
}

function historyEntry(item: Track): HistoryEntry {
  return {
    id: `history-${item.id}`,
    track: item,
    playedAt: 1,
    playDuration: 60,
    completed: true,
  };
}

describe("getTopGenrePreferences", () => {
  it("ranks preferred genres and always targets the Indian music catalog", () => {
    const liked = track("saavn-liked", "jiosaavn", " Electronic ");
    const history = [
      historyEntry(track("audius-played", "audius", "electronic")),
      historyEntry(track("audius-played", "audius", "Electronic")),
      historyEntry(track("saavn-pop", "jiosaavn", "Pop")),
    ];

    expect(getTopGenrePreferences([liked], history)).toEqual([
      { genre: "Electronic", source: "jiosaavn" },
      { genre: "Pop", source: "jiosaavn" },
    ]);
  });

  it("ignores tracks without a genre and local tracks", () => {
    expect(
      getTopGenrePreferences(
        [track("local", "local", "Ambient"), track("unknown", "audius")],
        [],
      ),
    ).toEqual([]);
  });
});

describe("getIndianMixTracks", () => {
  it("includes only playable JioSaavn songs and puts matching favorites first", () => {
    const favorite = track("saavn-hindi", "jiosaavn", "Hindi");
    const audius = track("audius-hindi", "audius", "Hindi");
    const unavailable = { ...track("saavn-unavailable", "jiosaavn", "Hindi"), isPlayable: false };

    expect(
      getIndianMixTracks(
        "Hindi",
        [favorite, audius],
        [audius, unavailable, track("saavn-recommendation", "jiosaavn", "Hindi")],
      ),
    ).toEqual([favorite, track("saavn-recommendation", "jiosaavn", "Hindi")]);
  });
});
