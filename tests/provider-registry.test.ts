import { describe, expect, it } from "vitest";
import { DEFAULT_SOURCE, getProvider, isMusicSource, listProviders } from "@/providers/registry";

describe("music provider registry", () => {
  it("uses JioSaavn as the only active music source", () => {
    expect(DEFAULT_SOURCE).toBe("jiosaavn");
    expect(listProviders().map((provider) => provider.info.source)).toEqual(["jiosaavn"]);
    expect(isMusicSource("jiosaavn")).toBe(true);
    expect(isMusicSource("audius")).toBe(false);
    expect(() => getProvider("audius")).toThrow();
  });
});
