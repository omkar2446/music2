import { connection } from "next/server";
import { Suspense } from "react";
import { IndianMusicShelf, TrendingPlaylistsShelf, TrendingTracksShelf } from "@/components/home/CatalogShelves";
import { GenreGrid } from "@/components/home/GenreGrid";
import { Hero } from "@/components/home/Hero";
import { ForYouShelf, RecentlyPlayedShelf } from "@/components/home/PersonalShelves";
import { ShelfSkeleton } from "@/components/ui/Shelf";

export default async function HomePage() {
  // Render per request (backed by the fetch data cache) instead of at build
  // time, so builds never depend on the music provider being reachable.
  await connection();

  return (
    <div>
      <Hero />
      <RecentlyPlayedShelf />
      <ForYouShelf />
      <Suspense fallback={<ShelfSkeleton title="Indian music" />}>
        <IndianMusicShelf />
      </Suspense>
      <Suspense fallback={<ShelfSkeleton title="Popular Hindi music" />}>
        <TrendingTracksShelf
          index={2}
          eyebrow="JioSaavn"
          title="Popular Hindi music"
          genre="Hindi"
        />
      </Suspense>
      <Suspense fallback={<ShelfSkeleton title="Popular Punjabi music" />}>
        <TrendingTracksShelf
          index={3}
          eyebrow="JioSaavn"
          title="Popular Punjabi music"
          genre="Punjabi"
        />
      </Suspense>
      <Suspense fallback={<ShelfSkeleton title="Popular playlists" />}>
        <TrendingPlaylistsShelf index={4} eyebrow="Curated" title="Popular playlists" />
      </Suspense>
      <GenreGrid index={5} />
    </div>
  );
}
