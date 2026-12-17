import { useEffect, useMemo, useRef, useState } from "react";
import { useUI, Tab } from "../store/ui";
import { useSystem } from "../store/system";
import { killProcess, suspendProcess } from "../lib/ipc";

interface Cmd {
  label: string;
  meta?: string;
  run: () => void;
}

export function CommandPalette() {
  const open = useUI((s) => s.paletteOpen);
  const setPalette = useUI((s) => s.setPalette);
  const setTab = useUI((s) => s.setTab);
  const inspect = useUI((s) => s.inspect);
  const procs = useSystem((s) => s.procs);

  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) { setQ(""); setActive(0); setTimeout(() => inputRef.current?.focus(), 10); }
  }, [open]);

  const navTabs: { id: Tab; label: string }[] = [
    { id: "overview", label: "Overview" }, { id: "processes", label: "Processes" },
    { id: "performance", label: "Performance" }, { id: "inspector", label: "Inspector" },
    { id: "disks", label: "Disks" }, { id: "sensors", label: "Sensors" }, { id: "hardware", label: "Hardware" },
    { id: "power", label: "Governor / Power" }, { id: "killlist", label: "Kill list" },
    { id: "events", label: "Events" }, { id: "security", label: "Security" },
    { id: "apps", label: "Installed apps" }, { id: "startup", label: "Startup apps" },
    { id: "services", label: "Services" }, { id: "users", label: "Users" },
    { id: "network", label: "Network" }, { id: "ports", label: "Ports" },
    { id: "settings", label: "Settings" }, { id: "about", label: "About" },
  ];

  const commands = useMemo<Cmd[]>(() => {
    const base: Cmd[] = navTabs.map((t) => ({
      label: `Go to ${t.label}`, meta: "view", run: () => setTab(t.id),
    }));
    const ql = q.trim().toLowerCase();
    const procCmds: Cmd[] = ql
      ? procs
          .filter((p) => p.name.toLowerCase().includes(ql) || String(p.pid).includes(ql))
          .slice(0, 8)
          .flatMap((p) => [
            { label: `Inspect ${p.name}`, meta: `PID ${p.pid}`, run: () => inspect(p.pid) },
            { label: `End task ${p.name}`, meta: `PID ${p.pid}`, run: () => killProcess(p.pid) },
            { label: `Suspend ${p.name}`, meta: `PID ${p.pid}`, run: () => suspendProcess(p.pid) },
          ])
      : [];
    return [...procCmds, ...base];
  }, [q, procs]);

  const filtered = useMemo(() => {
    const ql = q.trim().toLowerCase();
    if (!ql) return commands;
    return commands.filter((c) => c.label.toLowerCase().includes(ql) || (c.meta || "").toLowerCase().includes(ql));
  }, [commands, q]);

  if (!open) return null;

  const choose = (c: Cmd) => { c.run(); setPalette(false); };

  return (
    <div className="palette-wrap" onClick={() => setPalette(false)}>
      <div className="palette glass" onClick={(e) => e.stopPropagation()}>
        <input
          ref={inputRef}
          placeholder="Search actions, views, processes…"
          value={q}
          onChange={(e) => { setQ(e.target.value); setActive(0); }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(a + 1, filtered.length - 1)); }
            else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
            else if (e.key === "Enter" && filtered[active]) choose(filtered[active]);
            else if (e.key === "Escape") setPalette(false);
          }}
        />
        <div className="results">
          {filtered.length === 0 && <div className="res dim">No matches</div>}
          {filtered.map((c, i) => (
            <div key={i} className={`res ${i === active ? "active" : ""}`}
                 onMouseEnter={() => setActive(i)} onClick={() => choose(c)}>
              <span>{c.label}</span>
              {c.meta && <span className="meta">{c.meta}</span>}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
