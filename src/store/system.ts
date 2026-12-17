import { create } from "zustand";
import { listProcesses, systemSnapshot, killProcess, ProcInfo, SysSnapshot } from "../lib/ipc";
import { useSettings } from "./settings";
import { useProtection } from "./protection";

const HIST = 60;

function push(arr: number[], v: number) {
  const next = arr.length >= HIST ? arr.slice(1) : arr.slice();
  next.push(v);
  return next;
}

interface SystemState {
  procs: ProcInfo[];
  snap: SysSnapshot | null;
  cpuHist: number[];
  memHist: number[];
  coreHist: number[][];
  netDownHist: number[];
  netUpHist: number[];
  diskHist: number[];
  error: string | null;
  running: boolean;
  start: () => void;
  stop: () => void;
}

let timer: number | null = null;

export const useSystem = create<SystemState>((set, get) => ({
  procs: [],
  snap: null,
  cpuHist: [],
  memHist: [],
  coreHist: [],
  netDownHist: [],
  netUpHist: [],
  diskHist: [],
  error: null,
  running: false,

  start: () => {
    if (get().running) return;
    set({ running: true });

    const tick = async () => {
      if (!get().running) return;
      const hidden = useSettings.getState().pauseWhenHidden && document.hidden;
      if (!hidden) {
        try {
          const [procs, snap] = await Promise.all([listProcesses(), systemSnapshot()]);
          useProtection.getState().observe(procs);

          const rules = useSettings.getState().killRules;
          if (rules.length) {
            const set = new Set(rules.map((r) => r.toLowerCase().replace(/\.exe$/, "")));
            for (const p of procs) {
              if (set.has(p.name.toLowerCase().replace(/\.exe$/, ""))) killProcess(p.pid).catch(() => {});
            }
          }

          const secs = Math.max(0.25, useSettings.getState().refreshMs / 1000);
          const memPct = snap.mem_total ? (snap.mem_used / snap.mem_total) * 100 : 0;
          const down = snap.net_rx / secs;
          const up = snap.net_tx / secs;

          set((s) => {
            const coreHist = snap.cores.map((c, i) => push(s.coreHist[i] ?? [], c));
            return {
              procs,
              snap,
              error: null,
              cpuHist: push(s.cpuHist, snap.cpu),
              memHist: push(s.memHist, memPct),
              coreHist,
              netDownHist: push(s.netDownHist, down),
              netUpHist: push(s.netUpHist, up),
              diskHist: push(s.diskHist, (procs.reduce((a, p) => a + p.disk_read + p.disk_write, 0)) / secs),
            };
          });
        } catch (e) {
          set({ error: String(e) });
        }
      }
      timer = window.setTimeout(tick, useSettings.getState().refreshMs);
    };
    tick();
  },

  stop: () => {
    set({ running: false });
    if (timer) { clearTimeout(timer); timer = null; }
  },
}));
