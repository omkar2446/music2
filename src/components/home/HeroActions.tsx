"use client";

import { Maximize2, Pause, Play, Search } from "lucide-react";
import Link from "next/link";
import { buttonClass } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { routes } from "@/lib/routes";
import { useHydrated } from "@/stores/hydration";
import { selectCurrentTrack, usePlayerStore } from "@/stores/player.store";
import { useUiStore } from "@/stores/ui.store";
import type { Track } from "@/types/music";

/** Primary hero CTA: resume the restored session if there is one, otherwise start the trending chart. */
// Updated to avoid hydration mismatches: always render the same DOM shape.
export function HeroActions({ trending }: { trending: Track[] }) {
  const hydrated = useHydrated();
  const current = usePlayerStore(selectCurrentTrack);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const playable = trending.filter((t) => t.isPlayable);

  // Determine primary button behaviour/label. This logic runs both on server and client,
  // but the rendered JSX is identical – only the text and click handler differ.
  const primary = (() => {
    if (hydrated && current) {
      return {
        label: isPlaying ? "Pause" : "Resume",
        icon: isPlaying ? <Pause className="fill-current" /> : <Play className="fill-current" />, // Note: safe because component imports are static.
        onClick: () => usePlayerStore.getState().togglePlay(),
        disabled: false,
      };
    }
    // Fallback – chart play button.
    return {
      label: "Play the chart",
      icon: <Play className="fill-current" />, // static component
      onClick: () => usePlayerStore.getState().playTracks(playable, 0),
      disabled: playable.length === 0,
    };
  })();

  // Secondary button – only meaningful when there is a current track, but we keep the
  // element in the DOM for both server and client to avoid mismatches.
  const secondary = {
    label: current?.title ?? "",
    onClick: () => useUiStore.getState().setNowPlayingOpen(true),
    disabled: !current,
  };

  return (
    <div className="mt-8 flex flex-wrap items-center gap-3">
      {/* Primary CTA */}
      <button
        type="button"
        disabled={primary.disabled}
        className={cn(buttonClass("primary"), "h-11 px-6")}
        onClick={primary.onClick}
      >
        {primary.icon} {primary.label}
      </button>

      {/* Secondary – show now‑playing when a track exists */}
      <button
        type="button"
        disabled={secondary.disabled}
        className={cn(buttonClass("secondary"), "h-11 max-w-full px-5")}
        onClick={secondary.onClick}
        aria-label={secondary.label}
      >
        <Maximize2 />
        <span className="truncate normal-case">{secondary.label}</span>
      </button>

      {/* Search link – always rendered, client‑side only effects are fine */}
      <Link href={routes.search()} className={cn(buttonClass("secondary"), "h-11 px-5")}>
        <Search /> Search
      </Link>
    </div>
  );
}
