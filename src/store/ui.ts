import { create } from "zustand";

export type Tab =
  | "overview" | "processes" | "performance" | "inspector"
  | "disks" | "sensors" | "hardware"
  | "startup" | "services" | "network" | "ports" | "users" | "apps" | "events"
  | "power" | "killlist" | "security"
  | "settings" | "about";

interface UIState {
  tab: Tab;
  inspectPid: number | null;
  paletteOpen: boolean;
  setTab: (t: Tab) => void;
  inspect: (pid: number) => void;
  setPalette: (open: boolean) => void;
}

export const useUI = create<UIState>((set) => ({
  tab: "processes",
  inspectPid: null,
  paletteOpen: false,
  setTab: (tab) => set({ tab }),
  inspect: (pid) => set({ inspectPid: pid, tab: "inspector" }),
  setPalette: (paletteOpen) => set({ paletteOpen }),
}));
