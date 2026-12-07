"use client";
import { SectionHeading } from "@/components/ui/Shelf";

import { History, Library, LoaderCircle, Plus, Sparkles } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { ArtistCard } from "@/components/artists/ArtistCard";
import { PlaylistCard } from "@/components/playlists/PlaylistCard";
import { LikedSongsCover, PlaylistMosaic } from "@/components/playlists/PlaylistMosaic";
import { ThemePicker } from "@/components/layout/ThemePicker";
import { Button } from "@/components/ui/Button";
import { PageHeader } from "@/components/ui/PageHeader";
import { EmptyState, Skeleton } from "@/components/ui/States";
import { cn } from "@/lib/cn";
import { pluralize } from "@/lib/format";
import { dedupeRecent } from "@/lib/history";
import { getIndianMixTracks, getTopGenrePreferences } from "@/lib/personalized-playlists";
import { routes } from "@/lib/routes";
import { useHistoryStore } from "@/stores/history.store";
import { useHydrated } from "@/stores/hydration";
import { useLibraryStore } from "@/stores/library.store";
import { toast } from "@/stores/toast.store";
import type { Track } from "@/types/music";

type Filter = "all" | "playlists" | "artists";

const FILTERS: Array<{ id: Filter; label: string }> = [
  { id: "all", label: "All" },
  { id: "playlists", label: "Playlists" },
  { id: "artists", label: "Artists" },
];

function Tile({
  href,
  cover,
  title,
  subtitle,
}: {
  href: string;
  cover: ReactNode;
  title: string;
  subtitle: string;
}) {
  return (
    <Link href={href} className="group hover:bg-muted rounded-lg p-2 transition-colors">
      <div className="aspect-square w-full shadow-lg shadow-black/30">{cover}</div>
      <p className="mt-3 truncate text-sm font-semibold">{title}</p>
      <p className="text-muted-foreground truncate text-sm">{subtitle}</p>
    </Link>
  );
}

const grid = "grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6";

export default function LibraryPage() {
  const hydrated = useHydrated();
  const router = useRouter();
  const [filter, setFilter] = useState<Filter>("all");
  const [creatingMixes, setCreatingMixes] = useState(false);
  const { likedTracks, playlists, savedPlaylists, followedArtists } = useLibraryStore();

  const showPlaylists = filter !== "artists";
  const showArtists = filter !== "playlists";
  const isEmpty = playlists.length + savedPlaylists.length + followedArtists.length === 0;

  async function createPersonalizedMixes() {
    if (creatingMixes || !hydrated) return;

    const liked = useLibraryStore.getState().likedTracks.map((item) => item.track);
    const history = useHistoryStore.getState().entries;
    const preferences = getTopGenrePreferences(liked, history);
    if (preferences.length === 0) {
      toast("Like or play Indian songs to create personalized mixes.");
      return;
    }

    setCreatingMixes(true);
    try {
      const recentTracks = dedupeRecent(history, 50).map((entry) => entry.track);
      const userTracks = [...liked, ...recentTracks];
      const indianTracks = userTracks.filter((track) => track.source === "jiosaavn");
      const exclude = [...new Set(indianTracks.map((track) => track.id))].slice(0, 50);
      const results = await Promise.allSettled(
        preferences.map(async ({ genre, source }) => {
          const params = new URLSearchParams({
            source,
            genre,
            exclude: exclude.join(","),
            limit: "30",
          });
          const response = await fetch(`/api/recommendations?${params}`);
          if (!response.ok) {
            const body = (await response.json()) as { error?: string };
            throw new Error(body.error ?? "Recommendations are unavailable.");
          }

          const recommendations = (await response.json()) as Track[];
          const tracks = getIndianMixTracks(genre, indianTracks, recommendations);

          if (tracks.length === 0) throw new Error("No playable songs were found for this mix.");
          return { genre, source, tracks };
        }),
      );

      const completed = results.flatMap((result) =>
        result.status === "fulfilled" ? [result.value] : [],
      );
      const failedCount = results.length - completed.length;
      const createdCount = completed.reduce(
        (count, mix) =>
          count +
          Number(
            useLibraryStore
              .getState()
              .createPersonalizedPlaylist(mix.genre, mix.source, mix.tracks).created,
          ),
        0,
      );

      if (createdCount > 0) {
        toast(
          `Added ${createdCount} personalized ${pluralize(createdCount, "mix")}${
            failedCount > 0 ? `; ${failedCount} couldn't be generated.` : "."
          }`,
          failedCount > 0 ? "error" : "info",
        );
      } else if (failedCount > 0) {
        const failure = results.find((result) => result.status === "rejected");
        const detail =
          failure?.status === "rejected" && failure.reason instanceof Error
            ? ` ${failure.reason.message}`
            : "";
        toast(`Couldn't create your mixes.${detail}`, "error");
      } else {
        toast("Your personalized mixes are already in your library.");
      }
    } catch (error) {
      toast(
        error instanceof Error
          ? `Couldn't create your mixes. ${error.message}`
          : "Couldn't create your mixes.",
        "error",
      );
    } finally {
      setCreatingMixes(false);
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="Collection"
        title="Your Library"
        description="Kept on this device. No account needed."
        action={
          <div className="flex items-center gap-2">
            {/* The sidebar (and its theme picker) is hidden on phones. */}
            <span className="md:hidden">
              <ThemePicker compact />
            </span>
            <Button
              onClick={createPersonalizedMixes}
              disabled={!hydrated || creatingMixes}
            >
              {creatingMixes ? <LoaderCircle className="animate-spin" /> : <Sparkles />}
              {creatingMixes ? "Making Indian mixes..." : "Make Indian mixes for me"}
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                const playlist = useLibraryStore.getState().createPlaylist();
                router.push(routes.userPlaylist(playlist.id));
              }}
            >
              <Plus /> New playlist
            </Button>
          </div>
        }
      />

      <div
        className="border-border mb-6 inline-flex gap-0.5 rounded-md border p-0.5"
        role="group"
        aria-label="Filter library"
      >
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            aria-pressed={filter === f.id}
            onClick={() => setFilter(f.id)}
            className={cn(
              "label-mono flex items-center gap-1.5 rounded-sm px-3 py-2 transition-colors",
              filter === f.id ? "bg-muted text-foreground" : "text-subtle hover:text-foreground",
            )}
          >
            {filter === f.id && <span className="bg-primary size-1 rounded-full" />}
            {f.label}
          </button>
        ))}
      </div>

      {!hydrated ? (
        <div className={grid}>
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="aspect-square" />
          ))}
        </div>
      ) : (
        <>
          {showPlaylists && (
            <div className={cn(grid, "mb-10")}>
              <Tile
                href={routes.liked}
                cover={<LikedSongsCover className="size-full" />}
                title="Liked Songs"
                subtitle={pluralize(likedTracks.length, "song")}
              />
              <Tile
                href={routes.history}
                cover={
                  <div className="bg-accent text-muted-foreground flex size-full items-center justify-center rounded-lg">
                    <History className="size-1/3" />
                  </div>
                }
                title="Recently played"
                subtitle="History"
              />
              {playlists.map((p) => (
                <Tile
                  key={p.id}
                  href={routes.userPlaylist(p.id)}
                  cover={
                    <PlaylistMosaic tracks={p.tracks.map((t) => t.track)} className="size-full" />
                  }
                  title={p.name}
                  subtitle={`Playlist · ${pluralize(p.tracks.length, "song")}`}
                />
              ))}
              {savedPlaylists.map(({ playlist }) => (
                <PlaylistCard key={playlist.id} playlist={playlist} fluid />
              ))}
            </div>
          )}

          {showArtists && followedArtists.length > 0 && (
            <section className="mb-10">
              <SectionHeading title="Artists you follow" eyebrow="Following" />
              <div className={grid}>
                {followedArtists.map(({ artist }) => (
                  <ArtistCard key={artist.id} artist={artist} fluid />
                ))}
              </div>
            </section>
          )}

          {isEmpty && (
            <EmptyState
              icon={<Library />}
              title="Build your library"
              description="Create playlists, save albums and follow artists. Everything is kept on this device; no account needed."
            />
          )}
        </>
      )}
    </div>
  );
}
