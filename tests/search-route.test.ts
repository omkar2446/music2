import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/services/music/music.service", () => ({
  musicService: {
    search: vi.fn(),
    searchWith: vi.fn(),
  },
  describeProviderError: vi.fn(),
}));

import { GET } from "@/app/api/search/route";
import { musicService } from "@/services/music/music.service";

const results = { query: "arijit", tracks: [], artists: [], playlists: [], albums: [] };

describe("search route", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(musicService.searchWith).mockResolvedValue(results);
  });

  it("searches the Indian catalog by default", async () => {
    const response = await GET(new NextRequest("http://localhost/api/search?q=arijit"));

    expect(response.status).toBe(200);
    expect(musicService.searchWith).toHaveBeenCalledWith("jiosaavn", "arijit", 10);
    expect(musicService.search).not.toHaveBeenCalled();
  });

  it("rejects requests for the non-Indian catalog", async () => {
    const response = await GET(
      new NextRequest("http://localhost/api/search?q=arijit&source=audius"),
    );

    expect(response.status).toBe(400);
    expect(musicService.searchWith).not.toHaveBeenCalled();
  });
});
