import type { CatalogSource } from "@/types/music";
import { JioSaavnProvider } from "./jiosaavn/jiosaavn.provider";
import { ProviderError, type MusicProvider } from "./types";

const providers: Record<"jiosaavn", MusicProvider> = {
  jiosaavn: new JioSaavnProvider(),
};

/** Provider used for catalog-wide discovery (home, trending, search). */
export const DEFAULT_SOURCE: CatalogSource = "jiosaavn";

export function isMusicSource(value: string): value is "jiosaavn" {
  return value === "jiosaavn";
}

export function getProvider(source: string): MusicProvider {
  if (!isMusicSource(source))
    throw new ProviderError("not_found", `Unknown music source "${source}"`);
  return providers[source];
}

export function listProviders(): MusicProvider[] {
  return Object.values(providers);
}
