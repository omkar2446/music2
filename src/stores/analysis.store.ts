import { create } from "zustand";

export interface FrequencyBands {
  bass: number;
  mids: number;
  treble: number;
}

export const analysisBandsRef = {
  current: { bass: 0, mids: 0, treble: 0 } satisfies FrequencyBands,
};

interface AnalysisState {
  mode: "idle" | "real" | "fallback";
  message: string;
  setMode(mode: AnalysisState["mode"], message?: string): void;
}

export const useAnalysisStore = create<AnalysisState>()((set) => ({
  mode: "idle",
  message: "",
  setMode: (mode, message = "") => set({ mode, message }),
}));
