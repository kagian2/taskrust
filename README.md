<h1 align="center">TaskRust</h1>
<p align="center"><b>The Windows task manager, rebuilt in Rust — insanely fast, fully transparent, liquid glass.</b></p>

Everything Task Manager, Process Hacker and Sysinternals Autoruns do — with nothing hidden, everything
editable, and a translucent glass UI with fluid bubbly controls.

> Status: **Phases 0–6 built.** Full process management, performance graphs, process inspector,
> services control, autoruns, per-process network, security scanning and a real-time protection engine
> all work. See [`SPEC.md`](SPEC.md) for the full feature set and what's still ahead (kernel driver, GPU/temps).

## Stack
- **Tauri v2** shell (native Windows acrylic blur) + **Rust** backend (`sysinfo`, later the `windows` crate).
- **React + TypeScript + Vite** frontend, **Zustand** state.
- Real-time protection integrates with the local **[MCJarGuard](../../Desktop/scanner)** scanner.

## Develop
```bash
npm install            # already done
npm run tauri dev      # launch the app with hot reload
npm run tauri build    # produce an installer
```
First `tauri dev`/`build` compiles the full Rust dependency tree — that takes a few minutes once.

## What works now
- **Processes**: live list (CPU, memory, disk, user, threads), sort/search, and a right-click menu —
  End task, End process tree, Suspend/Resume, Priority, Open file location, Copy path/PID, Inspect.
- **Performance**: total + per-core CPU, memory, swap, animated sparklines, system info.
- **Inspector**: General (path, publisher, handles, memory), Modules, Threads for any process.
- **Startup & Autoruns**: Run keys, startup folders, scheduled tasks, services — enable/disable/delete.
- **Services**: full list with start/stop/restart and startup-type control.
- **Network**: per-process TCP/UDP connections with remote host, state and owning PID.
- **Security**: Authenticode signature check, SHA-256, VirusTotal (hash-only), MCJarGuard scan,
  and the **real-time protection** engine — freezes + network-blocks a new untrusted process, scans it,
  and writes an incident report.
- **Command palette** (Ctrl+K), **system tray**, and a settings panel that drives the whole look.

## Needs admin
Killing/suspending protected processes, service edits, autoruns changes and firewall blocks require
elevation. Launch elevated for full power; everything else works non-elevated.

## Not built yet (honest)
GPU/temperature metrics, raw handle enumeration, and the optional signed kernel driver — see `SPEC.md` §6–7.

## Project layout
See [`SPEC.md`](SPEC.md) §3. Frontend in `src/`, Rust backend in `src-tauri/src/`.

## Notes
- App icons under `src-tauri/icons/` are temporary placeholders (borrowed from MCJarGuard) — replace before release.
- `decorations: true` keeps native window controls for now; a fully custom frameless glass title bar is a later tweak.
