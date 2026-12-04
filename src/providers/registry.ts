import type { CatalogSource } from "@/types/music";
import { AudiusProvider } from "./audius/audius.provider";
import { JioSaavnProvider } from "./jiosaavn/jiosaavn.provider";
import { ProviderError, type MusicProvider } from "./types";

const providers: Record<CatalogSource, MusicProvider> = {
  audius: new AudiusProvider(),
  jiosaavn: new JioSaavnProvider(),
};

/** Provider used for catalog-wide discovery (home, trending, search). */
export const DEFAULT_SOURCE: CatalogSource = "audius";

export function isMusicSource(value: string): value is CatalogSource {
  return Object.hasOwn(providers, value);
}

export function getProvider(source: string): MusicProvider {
  if (!isMusicSource(source))
    throw new ProviderError("not_found", `Unknown music source "${source}"`);
  return providers[source];
}

export function listProviders(): MusicProvider[] {
  return Object.values(providers);
}
