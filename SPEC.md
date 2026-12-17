# TaskRust — Specification & Roadmap

> A blazing-fast, fully transparent Windows task manager + system control center, written in Rust,
> with a liquid-glass translucent UI. Everything Task Manager, Process Hacker and Sysinternals Autoruns
> do — with nothing hidden and everything editable.

---

## 1. Vision

- **Fast & responsive.** Rust backend, adaptive refresh, virtualized lists. No jank with 1000+ processes.
- **Totally transparent.** No "Microsoft BS": no hidden processes, no greyed-out info, every column
  available, full paths, command lines, tokens, and parentage shown by default.
- **Beautiful.** Liquid-glass (acrylic/mica) translucency, bubbly fluid animated buttons, smooth graphs.
- **Deep.** Process Hacker-tier internals: handles, DLLs/modules, tokens, memory, threads.
- **Safe.** Built-in signing checks, VirusTotal, and a real-time protection layer that integrates with
  the user's existing **MCJarGuard** scanner.
- **Editable.** A rich settings panel controls every behavior, column, threshold and visual.

---

## 2. Tech stack (decided)

| Layer | Choice | Why |
|---|---|---|
| Shell | **Tauri v2** | Rust core + web UI; native window blur (acrylic/mica); tiny binaries |
| Backend | **Rust** | `sysinfo`, `windows` crate (WinAPI/NT), `tokio` async sampling |
| Frontend | **React + TypeScript + Vite** | Maintainable for a large app; virtualization keeps it fast |
| State | **Zustand** | Minimal, fast, no boilerplate |
| Charts | Lightweight custom canvas/SVG sparklines (no heavy chart lib) | Perf |
| Protection | Shell out to **MCJarGuard** CLI (`mcjarguard scan --json`) | Reuse existing engine |

### Why not pure-Rust UI (egui/iced/Slint)?
True blur-behind-window glass + fluid CSS-grade animation is far easier in a web layer. Tauri gives us
the native Windows acrylic/mica backdrop while keeping all the heavy lifting in Rust.

---

## 3. Architecture

```
taskrust/
  src/                      # React frontend
    views/                  # Processes, Performance, Startup, Services, Network, Security, Settings, Details
    components/             # GlassButton, Sparkline, DataTable (virtualized), CommandPalette, ...
    store/                  # zustand stores (processes, system, settings, protection)
    lib/                    # ipc wrappers, formatting, theming
    styles/                 # glass.css, themes
  src-tauri/                # Rust backend
    src/
      main.rs
      sampler.rs            # background sampling loop -> emits events to UI
      process/              # list, actions (kill/suspend/priority/affinity), tree
      internals/            # handles, modules, tokens, memory, threads (windows crate / NtQuery*)
      perf/                 # cpu/core/ram/gpu/disk/net/temps
      startup/              # autoruns: run keys, tasks, startup folder, services, wmi, shell ext
      services/             # SCM control
      net/                  # per-process TCP/UDP (iphlpapi), geo
      security/             # signature verify (WinVerifyTrust), VT, protection engine
      protection/           # real-time: watch new procs -> suspend+netblock+snapshot+scan+report
      settings/             # load/save JSON config
    capabilities/
    icons/
```

### Data flow
- `sampler.rs` runs on a tokio interval (adaptive: 250 ms–5 s, slower when hidden).
- Each tick builds a snapshot (processes + perf) and emits a Tauri event; the UI diffs into the table.
- Expensive/one-shot queries (handles, modules, autoruns, net table) are `invoke` commands on demand.

### Privilege model
- Runs non-elevated by default. Actions needing admin (kill protected procs, full handle enum, service
  edits, autoruns changes) trigger **just-in-time elevation** (relaunch elevated or a helper).
- Deepest info (protected processes, kernel handle table, injection detection) needs an optional
  **signed kernel driver** — Phase 6, gated behind a clear opt-in. Everything else works in user mode.

---

## 4. Feature set

### 4.1 Processes
- Live list: name, PID, user, CPU %, RAM (private/working set), disk I/O, net I/O, GPU %, power impact,
  description, publisher, full path, command line, parent, start time, elevation, architecture.
- Tree view + flat view; group by app; expand/collapse.
- Actions: kill, kill tree, suspend/resume, restart, set priority, set affinity, open file location,
  copy path/cmdline, "search online", properties/inspector.
- Pin favorites; color-tag; per-process notes.
- Auto-kill / rules (see Alerts).

### 4.2 Performance
- Per-core CPU, total CPU, RAM + commit, GPU (util/VRAM/engines), disk (per-volume), network (per-NIC),
  temperatures & fans (where exposed), battery/power.
- Rolling history with animated sparklines; record a session; export CSV.
- Adaptive refresh; pause when hidden.

### 4.3 Process inspector (Process Hacker tier)
- **General**: path, cmdline, cwd, parent chain, start time, user, integrity level, DEP/ASLR.
- **Threads**: TIDs, start address, priority, state, stacks (symbols best-effort), CPU per thread.
- **Handles**: type, name, access; close a handle.
- **Modules/DLLs**: loaded modules, base, size, path, signed?, flag injected/unsigned.
- **Memory**: regions, protection, strings search, read/view (opt-in), commit.
- **Token**: user, groups, privileges (enable/disable), integrity, elevation.
- **Environment**, **Network** (this proc's connections), **Disk/files** open.

### 4.4 Startup / Autoruns (Sysinternals-tier)
- All autostart surfaces: HKLM/HKCU Run & RunOnce, startup folders, Scheduled Tasks, Services & drivers,
  WMI subscriptions, shell extensions, winlogon, image hijacks (IFEO), context-menu handlers, codecs.
- Enable / disable / delete entries; show publisher + signature + file path + hash.
- **Startup impact** ranking (boot time cost) + **bloat finder** (what's safe to disable).

### 4.5 Services & drivers
- Full list; start/stop/pause/restart; set start type; create/delete; view binary path, signature.

### 4.6 Network
- Per-process TCP/UDP connections: local/remote IP:port, state, remote host, geo/ASN (opt-in lookup).
- Sort/filter; close connection; "block in firewall" (adds a rule).

### 4.7 Security & forensics
- **Signature check**: WinVerifyTrust on every process/DLL; flag unsigned/invalid.
- **VirusTotal**: right-click → hash lookup (user supplies free API key in settings; only hash sent).
- **MCJarGuard integration**: scan any file/jar via the local CLI; show its verdict + "show code".
- **Real-time protection** (see 4.8).

### 4.8 Real-time protection (flagship, honest design)
Goal: when an **unknown/untrusted** process starts, contain it instantly and produce a report.

What's actually achievable (and what we build):
1. **Detect fast** — subscribe to process-creation events (WMI `Win32_ProcessStartTrace` / ETW).
2. **Classify** — is it known-good? (allowlist: signed by trusted publisher, known hash, user-approved,
   in a trusted path). Unknown/untrusted → treat as suspect.
3. **Contain immediately** —
   - **Suspend** the process (freeze all threads) before it can do damage.
   - **Cut its network** — add a WFP/firewall block rule scoped to that PID/image.
4. **Record forward** (this is the honest part — we cannot fully reconstruct the past, so we capture
   from the moment of detection): file system + registry + network attempts the process makes
   (via ETW/minifilter in the deep phase; via handle+connection snapshot in user mode).
5. **Scan** — hand the image (and any dropped files) to **MCJarGuard** (`mcjarguard scan <file> --json`)
   and/or VirusTotal + signature check.
6. **Decide** — quarantine/kill if malicious, or release (resume + unblock) if cleared, or prompt user.
7. **Report** — write a timestamped incident report: what ran, where from, what it touched/attempted,
   network targets, verdict, and actions taken. Export HTML/JSON.

> Note on "what got stolen": true after-the-fact exfiltration forensics is not reliably possible from
> user space. We maximize prevention (freeze + netblock before harm) and record everything from
> detection onward, which is the strongest honest guarantee. The deep phase (minifilter + ETW) widens
> the capture window.

### 4.9 Power-user UX
- **Command palette** (Ctrl+K): fuzzy jump, run actions, kill by name.
- **Global hotkeys**; **smart search & filters** (by user/CPU/path/signed), saved filters.
- **Alerts & rules**: notify or auto-act on CPU/RAM/temp thresholds; auto-kill runaway tasks.

### 4.10 Runtime & integration
- **System tray** with live CPU/RAM; mini floating glass widget; full window on click.
- **Always-on-top overlay** (FPS/stats HUD) for gaming/benchmarks.
- **Auto-elevate** only when an action needs it.
- **Replace Task Manager** (optional): register as the `Ctrl+Shift+Esc` handler via IFEO. Clearly
  reversible toggle in settings.

### 4.11 Settings panel (everything editable)
- **Look**: glass intensity (blur), opacity, tint, light/dark/auto, accent + presets (ocean/sunset/mono),
  density (compact/comfortable), font size, visible/reorderable columns, panel layout.
- **Data**: refresh rate (250 ms–5 s), pause-when-hidden, units, history length.
- **Behavior**: confirm-before-kill, default sort, tree vs flat, hotkeys, tray/overlay toggles.
- **Protection**: on/off, allowlist/trusted publishers & paths, auto-action policy, MCJarGuard path,
  VirusTotal key, report folder.
- **Advanced**: elevation prompts, kernel-driver opt-in, replace-Task-Manager toggle.

### 4.12 Stretch (later versions)
- Benchmark & stress test (CPU/RAM/GPU) with scores.
- Scripting / plugin API (JS/Lua) for rules and custom panels.
- Remote monitoring of another PC on the LAN.
- Crash & freeze detector with optional auto-restart.

---

## 5. Key Rust crates
`tauri` v2, `sysinfo`, `windows` (Win32/NT APIs), `tokio`, `serde`/`serde_json`, `sysinfo`,
`wmi`, `windows-service`, `ntapi` (NtQuerySystemInformation/handle table), `winvertrust` via `windows`,
`reqwest` (VT), `notify` / ETW crate for process events.

---

## 6. Build phases

| Phase | Deliverable | Status |
|---|---|---|
| **0. Scaffold** | Tauri+React glass shell, nav, live process list via `sysinfo`, settings store, theming. | ✅ done |
| **1. Processes** | Columns, actions (kill/tree/suspend/resume/priority/affinity), search/sort, command palette, confirm-kill. | ✅ done |
| **2. Performance** | Total + per-core CPU, RAM, swap graphs + history, adaptive refresh, tray. *(GPU/disk/net/temps partial.)* | 🟡 core done |
| **3. Inspector** | General, modules, threads, memory for any process. *(Raw handles/token deferred to 3b.)* | 🟡 mostly |
| **4. Startup + Services** | Autoruns (Run keys, startup folders, scheduled tasks), enable/disable/delete; full SCM control. | ✅ done |
| **5. Security** | Signature verify, SHA-256, VirusTotal, MCJarGuard integration, per-process network, firewall block. | ✅ done |
| **6. Protection** | New-process detection, suspend+netblock, scan, decide, incident reports (JSON+HTML). | ✅ done |
| **7. Deep (opt-in)** | Signed kernel driver + minifilter/ETW for protected-process info and wider capture. | ⬜ future |
| **8. Stretch** | Benchmark, overlay HUD, replace-TM, plugin API, remote, crash detector. | ⬜ future |

### Implementation note
Hot path (process list, performance) is pure-Rust `sysinfo` for speed. Core process actions
(suspend/resume/priority/affinity) use a small isolated `windows`-crate module (`winproc.rs`).
On-demand deep panels (services, autoruns, network, inspector) read native Windows data via
PowerShell/CIM returning JSON — correct and low-risk. GPU/temps and raw handle enumeration need
extra native work (NVML/WMI, `NtQuerySystemInformation`) and are the next increments.

---

## 7. Honesty / scope caveats
- Kernel driver (Phase 7) requires cross-signing / test-signing to load; shipped signing is a real cost.
- "Replace Task Manager" uses IFEO on `Taskmgr.exe`; must be cleanly reversible and clearly labeled.
- Temps/fans depend on vendor exposure (LibreHardwareMonitor-style); may be partial on some hardware.
- Retroactive "what was stolen" is not reliably knowable; we prevent + record forward (see 4.8).
