import { beforeEach, describe, expect, it } from "vitest";
import { EMPTY_QUEUE, currentItem } from "@/lib/queue";
import { usePlayerStore } from "@/stores/player.store";
import type { Track } from "@/types/music";

const track = (source: Track["source"], id: string): Track => ({
  id: `${source}:${id}`,
  providerId: id,
  source,
  title: id,
  artist: { id: "artist", name: "Artist" },
  duration: 100,
  isPlayable: true,
});

beforeEach(() => {
  usePlayerStore.setState({
    queue: EMPTY_QUEUE,
    isPlaying: false,
    error: null,
    resumePosition: 0,
  });
});

describe("JioSaavn-only playback", () => {
  it("rejects other sources and filters them from mixed playback requests", () => {
    const audiusTrack = track("audius", "old");
    const indianTrack = track("jiosaavn", "indian");

    usePlayerStore.getState().playTracks([audiusTrack]);
    expect(usePlayerStore.getState().queue).toEqual(EMPTY_QUEUE);

    usePlayerStore.getState().playTracks([audiusTrack, indianTrack], 1);
    expect(currentItem(usePlayerStore.getState().queue)?.track.id).toBe("jiosaavn:indian");
    expect(usePlayerStore.getState().queue.items).toHaveLength(1);
  });

  it("rejects non-JioSaavn tracks from queue insertion", () => {
    usePlayerStore.getState().addToQueue([track("local", "local-file")]);
    expect(usePlayerStore.getState().queue).toEqual(EMPTY_QUEUE);
  });
});
