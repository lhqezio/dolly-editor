import { create } from "zustand";
import type { DollyProductionSummary } from "../types/global";

interface DollyProductionState {
  activeProduction: DollyProductionSummary | null;
  attach(summary: DollyProductionSummary): void;
  detach(): void;
}

export const useDollyProductionStore = create<DollyProductionState>((set) => ({
  activeProduction: null,
  attach: (activeProduction) => set({ activeProduction }),
  detach: () => set({ activeProduction: null }),
}));
