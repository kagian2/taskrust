import { create } from "zustand";

export type Density = "compact" | "cozy" | "comfortable";

export interface Theme {
  id: string;
  name: string;
  glass?: boolean;
  // preview swatch colors
  bar: string;
  bg: string;
  panel: string;
  accent: string;
  line: string;
}

export const THEMES: Theme[] = [
  { id: "midnight", name: "Midnight", bar: "#101013", bg: "#0b0b0e", panel: "#1b1b20", accent: "#ff8a3d", line: "#4aa3ff" },
  { id: "graphite", name: "Graphite", bar: "#1a1d21", bg: "#171a1e", panel: "#24282e", accent: "#5aa0ff", line: "#5aa0ff" },
  { id: "nord", name: "Nord", bar: "#323846", bg: "#2e3440", panel: "#434c5e", accent: "#88c0d0", line: "#88c0d0" },
  { id: "dracula", name: "Dracula", bar: "#22232e", bg: "#282a36", panel: "#343746", accent: "#bd93f9", line: "#8be9fd" },
  { id: "light", name: "Light", bar: "#e9ecf0", bg: "#f4f6f8", panel: "#ffffff", accent: "#2178ff", line: "#2178ff" },
  { id: "glass", name: "Aurora Glass", glass: true, bar: "#0e1a16", bg: "#0a0f14", panel: "#1e2a3a", accent: "#3ee89a", line: "#3ee89a" },
];

export interface SettingsState {
  theme: string;
  blur: number;
  density: Density;
  fontSize: number;
  refreshMs: number;
  pauseWhenHidden: boolean;
  confirmKill: boolean;
  sidebarCollapsed: boolean;
  protection: boolean;
  autoScan: boolean;
  vtKey: string;
  killRules: string[]; // process names auto-terminated on sight

  set: (p: Partial<SettingsState>) => void;
  apply: () => void;
}

const LS_KEY = "taskrust.settings.v2";

function load(): Partial<SettingsState> {
  try { return JSON.parse(localStorage.getItem(LS_KEY) || "{}"); } catch { return {}; }
}

export const useSettings = create<SettingsState>((set, get) => ({
  theme: "midnight",
  blur: 26,
  density: "cozy",
  fontSize: 13,
  refreshMs: 1000,
  pauseWhenHidden: true,
  confirmKill: true,
  sidebarCollapsed: false,
  protection: false,
  autoScan: true,
  vtKey: "",
  killRules: [],
  ...load(),

  set: (p) => {
    set(p);
    const s = get();
    const { set: _s, apply: _a, ...data } = s;
    localStorage.setItem(LS_KEY, JSON.stringify(data));
    s.apply();
  },

  apply: () => {
    const s = get();
    const root = document.documentElement;
    const theme = THEMES.find((t) => t.id === s.theme) ?? THEMES[0];
    root.setAttribute("data-theme", theme.id);

    if (theme.glass) root.style.setProperty("--glass-blur", `${s.blur}px`);
    else root.style.removeProperty("--glass-blur");

    root.style.setProperty("--font-size", `${s.fontSize}px`);
    const rh = s.density === "compact" ? "24px" : s.density === "comfortable" ? "34px" : "30px";
    root.style.setProperty("--row-h", rh);
  },
}));
