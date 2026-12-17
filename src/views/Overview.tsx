import { useSystem } from "../store/system";
import { useUI } from "../store/ui";
import { Sparkline } from "../components/Sparkline";
import { bytes, duration, pct, rate } from "../lib/format";

export function Overview() {
  const { snap, procs, cpuHist, memHist, netDownHist } = useSystem();
  const setTab = useUI((s) => s.setTab);
  if (!snap) return <div className="placeholder">Collecting data…</div>;

  const memPct = snap.mem_total ? (snap.mem_used / snap.mem_total) * 100 : 0;
  const down = netDownHist[netDownHist.length - 1] ?? 0;
  const top = [...procs].sort((a, b) => b.cpu - a.cpu).slice(0, 6);

  const Tile = ({ title, value, sub, hist, color, max, onClick }: any) => (
    <div className="card" style={{ cursor: onClick ? "pointer" : undefined }} onClick={onClick}>
      <div className="card-h"><h3>{title}</h3><div className="spacer" /><span className="val" style={{ color }}>{value}</span></div>
      {hist && <Sparkline data={hist} color={color} max={max} height={46} />}
      {sub && <div className="sub">{sub}</div>}
    </div>
  );

  return (
    <div className="view content">
      <div className="cards" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))" }}>
        <Tile title="CPU" value={pct(snap.cpu)} color="hsl(var(--c-cpu))" hist={cpuHist} sub={`${snap.cores.length} logical cores`} onClick={() => setTab("performance")} />
        <Tile title="Memory" value={pct(memPct)} color="hsl(var(--c-mem))" hist={memHist} sub={`${bytes(snap.mem_used)} / ${bytes(snap.mem_total)}`} onClick={() => setTab("performance")} />
        <Tile title="Network ↓" value={rate(down)} color="hsl(var(--c-net))" hist={netDownHist} max={Math.max(1, ...netDownHist) * 1.2} onClick={() => setTab("network")} />
        <Tile title="Disk" value={`${pct(snap.disk_total ? ((snap.disk_total - snap.disk_avail) / snap.disk_total) * 100 : 0)}`} color="hsl(var(--c-disk))" sub={`${bytes(snap.disk_avail)} free of ${bytes(snap.disk_total)}`} onClick={() => setTab("disks")} />
        <Tile title="Processes" value={snap.proc_count} color="hsl(var(--accent))" sub="click to manage" onClick={() => setTab("processes")} />
        <Tile title="Uptime" value={duration(snap.uptime)} color="hsl(var(--fg))" sub={snap.host} />
      </div>

      <div className="cards" style={{ paddingTop: 0 }}>
        <div className="card">
          <div className="card-h"><h3>Top processes by CPU</h3><div className="spacer" /><span className="dim" style={{ fontSize: 12, cursor: "pointer" }} onClick={() => setTab("processes")}>view all →</span></div>
          <table className="table" style={{ marginTop: 6 }}>
            <tbody>
              {top.map((p) => (
                <tr key={p.pid}>
                  <td className="td-name"><span className="dot" style={{ opacity: 0.4 + Math.min(1, p.cpu / 20) * 0.6 }} />{p.name}</td>
                  <td className="num dim">{p.pid}</td>
                  <td className="num" style={{ color: "hsl(var(--c-cpu))" }}>{pct(p.cpu)}</td>
                  <td className="num dim">{bytes(p.mem)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
