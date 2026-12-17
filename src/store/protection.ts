import { create } from "zustand";
import { ProcInfo, suspendProcess, firewallBlock, mcjarguardScan, writeIncident } from "../lib/ipc";
import { useSettings } from "./settings";

export interface Incident {
  id: string;
  time: number;
  pid: number;
  name: string;
  path: string;
  verdict: "contained" | "malicious" | "cleared" | "error";
  actions: string[];
  reportPath?: string;
  detail?: string;
}

interface ProtState {
  incidents: Incident[];
  seen: Set<number>;
  initialized: boolean;
  add: (i: Incident) => void;
  clear: () => void;
  observe: (procs: ProcInfo[]) => void;
}

const TRUSTED_DIRS = [
  "c:\\windows",
  "c:\\program files",
  "c:\\program files (x86)",
  "c:\\programdata\\microsoft",
];

function isTrusted(p: ProcInfo): boolean {
  if (!p.exe) return true; // kernel/system processes without an image path
  const e = p.exe.toLowerCase();
  return TRUSTED_DIRS.some((d) => e.startsWith(d));
}

export const useProtection = create<ProtState>((set, get) => ({
  incidents: [],
  seen: new Set(),
  initialized: false,

  add: (i) => set((s) => ({ incidents: [i, ...s.incidents].slice(0, 200) })),
  clear: () => set({ incidents: [] }),

  observe: (procs) => {
    const st = get();
    const nextSeen = new Set(procs.map((p) => p.pid));

    // First pass: just learn the baseline, never act on existing processes.
    if (!st.initialized) {
      set({ seen: nextSeen, initialized: true });
      return;
    }

    const fresh = procs.filter((p) => !st.seen.has(p.pid));
    set({ seen: nextSeen });

    if (!useSettings.getState().protection) return;

    for (const p of fresh) {
      if (isTrusted(p)) continue;
      contain(p, get().add);
    }
  },
}));

async function contain(p: ProcInfo, add: (i: Incident) => void) {
  const actions: string[] = [];
  let verdict: Incident["verdict"] = "contained";
  let detail = "";
  let reportPath: string | undefined;

  // 1. Freeze immediately
  try {
    if (await suspendProcess(p.pid)) actions.push("Suspended all threads");
    else actions.push("Suspend failed (may need admin)");
  } catch { actions.push("Suspend error"); }

  // 2. Cut network
  if (p.exe) {
    try { await firewallBlock(p.exe); actions.push("Blocked network (firewall)"); }
    catch { actions.push("Firewall block failed (admin required)"); }
  }

  // 3. Scan with MCJarGuard
  if (p.exe && useSettings.getState().autoScan) {
    try {
      const scan = await mcjarguardScan(p.exe);
      const bad = JSON.stringify(scan).match(/malicious|likely_malicious|LIKELY|MALICIOUS/i);
      if (bad) { verdict = "malicious"; actions.push("MCJarGuard: flagged malicious"); }
      else actions.push("MCJarGuard: no verdict");
      detail = JSON.stringify(scan).slice(0, 2000);
    } catch (e) { actions.push(`Scan skipped: ${String(e).slice(0, 80)}`); }
  }

  // 4. Report
  const incident = {
    pid: p.pid, name: p.name, path: p.exe, verdict,
    actions, time: Date.now(), detail,
  };
  try { reportPath = await writeIncident(incident); actions.push("Incident report written"); }
  catch { actions.push("Report write failed"); }

  add({
    id: `${p.pid}-${Date.now()}`,
    time: Date.now(),
    pid: p.pid, name: p.name, path: p.exe,
    verdict, actions, reportPath, detail,
  });
}
