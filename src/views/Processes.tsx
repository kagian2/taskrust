import { useMemo, useState } from "react";
import { useSystem } from "../store/system";
import { useSettings } from "../store/settings";
import { useUI } from "../store/ui";
import { bytes, pct, rate } from "../lib/format";
import { GlassButton } from "../components/GlassButton";
import { Icon } from "../components/Icon";
import { ContextMenu, MenuState } from "../components/ContextMenu";
import {
  killProcess, killTree, suspendProcess, resumeProcess, setPriority, openLocation, ProcInfo,
} from "../lib/ipc";

type SortKey = "name" | "cpu" | "mem" | "pid" | "disk" | "user";

export function Processes({ query }: { query: string }) {
  const procs = useSystem((s) => s.procs);
  const confirmKill = useSettings((s) => s.confirmKill);
  const inspect = useUI((s) => s.inspect);
  const [sort, setSort] = useState<SortKey>("cpu");
  const [dir, setDir] = useState<-1 | 1>(-1);
  const [sel, setSel] = useState<number | null>(null);
  const [menu, setMenu] = useState<MenuState | null>(null);
  const [note, setNote] = useState<string>("");

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    let r = procs;
    if (q) r = r.filter((p) => p.name.toLowerCase().includes(q) || String(p.pid).includes(q) || p.exe.toLowerCase().includes(q));
    const key = (p: ProcInfo) =>
      sort === "name" ? p.name.toLowerCase()
      : sort === "cpu" ? p.cpu
      : sort === "mem" ? p.mem
      : sort === "pid" ? p.pid
      : sort === "disk" ? p.disk_read + p.disk_write
      : p.user.toLowerCase();
    return [...r].sort((a, b) => {
      const ka = key(a), kb = key(b);
      if (ka < kb) return -dir;
      if (ka > kb) return dir;
      return 0;
    });
  }, [procs, query, sort, dir]);

  const toggle = (k: SortKey) => {
    if (sort === k) setDir((d) => (d === 1 ? -1 : 1));
    else { setSort(k); setDir(k === "name" || k === "user" ? 1 : -1); }
  };
  const arrow = (k: SortKey) => (sort === k ? <span className="arrow">{dir === 1 ? "▲" : "▼"}</span> : null);

  const flash = (m: string) => { setNote(m); setTimeout(() => setNote(""), 2500); };

  const kill = async (pid: number, name?: string) => {
    if (confirmKill && !window.confirm(`End process "${name}" (PID ${pid})?`)) return;
    try { await killProcess(pid); } catch (e) { alert(`Failed: ${e}`); }
  };

  const action = async (label: string, fn: () => Promise<any>) => {
    try { const r = await fn(); flash(`${label}: ${r === false ? "failed (admin?)" : "done"}`); }
    catch (e) { flash(`${label} failed: ${e}`); }
  };

  const menuFor = (p: ProcInfo, e: React.MouseEvent) => setMenu({
    x: e.clientX, y: e.clientY, title: `${p.name} · ${p.pid}`,
    items: [
      { label: "Inspect", onClick: () => inspect(p.pid) },
      { label: "Suspend", onClick: () => action("Suspend", () => suspendProcess(p.pid)) },
      { label: "Resume", onClick: () => action("Resume", () => resumeProcess(p.pid)) },
      { label: "Priority", submenu: (["idle","below","normal","above","high","realtime"] as const).map((c) => ({
          label: c[0].toUpperCase() + c.slice(1), onClick: () => action(`Priority ${c}`, () => setPriority(p.pid, c)),
        })) },
      { separator: true, label: "" },
      { label: "Open file location", onClick: () => openLocation(p.exe), disabled: !p.exe },
      { label: "Copy path", onClick: () => navigator.clipboard.writeText(p.exe || ""), disabled: !p.exe },
      { label: "Copy PID", onClick: () => navigator.clipboard.writeText(String(p.pid)) },
      { separator: true, label: "" },
      { label: "End task", danger: true, onClick: () => kill(p.pid, p.name) },
      { label: "End process tree", danger: true, onClick: () => action("Kill tree", () => killTree(p.pid)) },
    ],
  });

  const maxCpu = Math.max(1, ...procs.map((p) => p.cpu));
  const maxMem = Math.max(1, ...procs.map((p) => p.mem));
  const selected = procs.find((p) => p.pid === sel);

  return (
    <div className="view" style={{ display: "flex", flexDirection: "column" }}>
      <div style={{ display: "flex", gap: 8, padding: "10px 12px", flexWrap: "wrap", alignItems: "center" }}>
        <GlassButton variant="danger" disabled={sel == null} onClick={() => selected && kill(selected.pid, selected.name)}><span className="btn-ico"><Icon name="x" size={14} /> End task</span></GlassButton>
        <GlassButton disabled={sel == null} onClick={() => selected && action("Suspend", () => suspendProcess(selected.pid))}><span className="btn-ico"><Icon name="pause" size={14} /> Suspend</span></GlassButton>
        <GlassButton disabled={sel == null} onClick={() => selected && inspect(selected.pid)}><span className="btn-ico"><Icon name="inspector" size={14} /> Inspect</span></GlassButton>
        {note && <span className="pill ok">{note}</span>}
        <div style={{ flex: 1 }} />
        <span className="dim">{rows.length} processes · right-click for actions</span>
      </div>
      <div className="content" style={{ paddingTop: 0 }}>
        <table className="table">
          <thead>
            <tr>
              <th onClick={() => toggle("name")}>Name {arrow("name")}</th>
              <th onClick={() => toggle("pid")} className="num">PID {arrow("pid")}</th>
              <th onClick={() => toggle("cpu")} className="num">CPU {arrow("cpu")}</th>
              <th onClick={() => toggle("mem")} className="num">Memory {arrow("mem")}</th>
              <th onClick={() => toggle("disk")} className="num">Disk {arrow("disk")}</th>
              <th onClick={() => toggle("user")}>User {arrow("user")}</th>
              <th className="num">Threads</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.pid} className={sel === p.pid ? "sel" : ""}
                  onClick={() => setSel(p.pid)}
                  onDoubleClick={() => inspect(p.pid)}
                  onContextMenu={(e) => { e.preventDefault(); setSel(p.pid); menuFor(p, e); }}>
                <td className="td-name" title={p.exe || p.name}>
                  <span className="dot" style={{ opacity: 0.35 + Math.min(1, p.cpu / 20) * 0.65 }} />
                  {p.name}
                </td>
                <td className="num dim">{p.pid}</td>
                <td className="num heat" style={{ ["--v" as any]: (p.cpu / maxCpu).toFixed(2) }}>{pct(p.cpu)}</td>
                <td className="num heat" style={{ ["--v" as any]: (p.mem / maxMem).toFixed(2) }}>{bytes(p.mem)}</td>
                <td className="num dim">{rate(p.disk_read + p.disk_write)}</td>
                <td className="dim">{p.user || "—"}</td>
                <td className="num dim">{p.threads || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ContextMenu state={menu} onClose={() => setMenu(null)} />
    </div>
  );
}
