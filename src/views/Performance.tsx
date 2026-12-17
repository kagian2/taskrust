import { useState } from "react";
import { useSystem } from "../store/system";
import { Chart } from "../components/Chart";
import { Sparkline } from "../components/Sparkline";
import { Icon } from "../components/Icon";
import { bytes, duration, pct, rate } from "../lib/format";

type Focus = "all" | "cpu" | "mem" | "net" | "disk";

const COL = {
  cpu: "hsl(var(--c-cpu))",
  mem: "hsl(var(--c-mem))",
  net: "hsl(var(--c-net))",
  disk: "hsl(var(--c-disk))",
  gpu: "hsl(var(--c-gpu))",
};

export function Performance() {
  const { snap, cpuHist, memHist, coreHist, netDownHist, netUpHist, diskHist } = useSystem();
  const [focus, setFocus] = useState<Focus>("all");

  if (!snap) return <div className="placeholder">Collecting data…</div>;

  const memPct = snap.mem_total ? (snap.mem_used / snap.mem_total) * 100 : 0;
  const down = netDownHist[netDownHist.length - 1] ?? 0;
  const up = netUpHist[netUpHist.length - 1] ?? 0;
  const diskRate = diskHist[diskHist.length - 1] ?? 0;
  const diskUsed = snap.disk_total - snap.disk_avail;
  const diskUsePct = snap.disk_total ? (diskUsed / snap.disk_total) * 100 : 0;
  const netMax = Math.max(1, ...netDownHist, ...netUpHist) * 1.2;
  const diskMax = Math.max(1, ...diskHist) * 1.2;

  const rail: { id: Focus; name: string; val: string; hist: number[]; color: string; max?: number }[] = [
    { id: "all", name: "All resources", val: `CPU ${pct(snap.cpu)} · Mem ${pct(memPct)}`, hist: cpuHist, color: COL.cpu },
    { id: "cpu", name: "CPU", val: pct(snap.cpu), hist: cpuHist, color: COL.cpu },
    { id: "mem", name: "Memory", val: `${pct(memPct)}`, hist: memHist, color: COL.mem },
    { id: "disk", name: "Disk", val: rate(diskRate), hist: diskHist, color: COL.disk, max: diskMax },
    { id: "net", name: "Network", val: `↓${rate(down)}`, hist: netDownHist, color: COL.net, max: netMax },
  ];

  const CpuCard = (
    <div className="card wide">
      <div className="card-h">
        <h3>CPU</h3>
        <span className="val" style={{ color: COL.cpu }}>{pct(snap.cpu)}</span>
        <div className="spacer" />
        <span className="dim" style={{ fontSize: 12 }}>{snap.cores.length} logical cores</span>
      </div>
      <div className="chart-wrap">
        <span className="ymax">100%</span>
        <Chart data={cpuHist} color={COL.cpu} height={150} />
        <div className="axis"><span>-60s</span><span>now</span></div>
      </div>
      <div className="cores">
        {snap.cores.map((c, i) => (
          <div className="core" key={i}>
            <div className="top"><span>CPU {i}</span><b style={{ color: c > 85 ? "hsl(2 85% 68%)" : undefined }}>{c.toFixed(0)}%</b></div>
            <Sparkline data={coreHist[i] ?? []} color={COL.cpu} height={30} />
          </div>
        ))}
      </div>
    </div>
  );

  const MemCard = (
    <div className="card">
      <div className="card-h">
        <h3>Memory</h3>
        <span className="val" style={{ color: COL.mem }}>{bytes(snap.mem_used)} / {bytes(snap.mem_total)} ({pct(memPct)})</span>
      </div>
      <div className="chart-wrap">
        <span className="ymax">100%</span>
        <Chart data={memHist} color={COL.mem} height={140} />
      </div>
      <div className="sub">In use {bytes(snap.mem_used)} · Available {bytes(snap.mem_total - snap.mem_used)} · Swap {bytes(snap.swap_used)}/{bytes(snap.swap_total)}</div>
    </div>
  );

  const NetCard = (
    <div className="card">
      <div className="card-h">
        <h3>Network</h3>
        <span className="val" style={{ color: COL.net }}>↓ {rate(down)} &nbsp; ↑ {rate(up)}</span>
      </div>
      <div className="chart-wrap">
        <Chart data={netDownHist} color={COL.net} max={netMax} height={140} />
      </div>
      <div className="sub">Receive {rate(down)} · Send {rate(up)} · all interfaces</div>
    </div>
  );

  const DiskCard = (
    <div className="card">
      <div className="card-h">
        <h3>Disk</h3>
        <span className="val" style={{ color: COL.disk }}>{rate(diskRate)}</span>
      </div>
      <div className="chart-wrap">
        <Chart data={diskHist} color={COL.disk} max={diskMax} height={140} />
      </div>
      <div className="meter"><span style={{ width: `${diskUsePct}%`, background: COL.disk }} /></div>
      <div className="sub">{bytes(diskUsed)} / {bytes(snap.disk_total)} used · {bytes(snap.disk_avail)} free</div>
    </div>
  );

  const GpuCard = (
    <div className="card">
      <div className="card-h"><h3>GPU &amp; sensors</h3></div>
      <div className="placeholder" style={{ height: "auto", padding: "18px 0" }}>
        <div><span className="badge">next up</span></div>
        <p className="dim" style={{ marginTop: 10, fontSize: 12 }}>Per-engine GPU load, VRAM and temperatures need NVML/WMI — see SPEC §6.</p>
      </div>
    </div>
  );

  const SysCard = (
    <div className="card">
      <div className="card-h"><h3>System</h3></div>
      <div style={{ lineHeight: 2, marginTop: 4 }}>
        <div><span className="dim">Host</span> &nbsp; {snap.host}</div>
        <div><span className="dim">OS</span> &nbsp; {snap.os}</div>
        <div><span className="dim">Uptime</span> &nbsp; {duration(snap.uptime)}</div>
        <div><span className="dim">Processes</span> &nbsp; {snap.proc_count}</div>
      </div>
    </div>
  );

  return (
    <div className="perf">
      <div className="rail">
        {rail.map((r) => (
          <div key={r.id} className={`rail-item ${focus === r.id ? "active" : ""}`} onClick={() => setFocus(r.id)}>
            {r.id !== "all" ? (
              <div className="spark"><Sparkline data={r.hist} color={r.color} max={r.max} height={30} /></div>
            ) : (
              <div className="spark" style={{ display: "grid", placeItems: "center", color: "hsl(var(--accent))" }}><Icon name="overview" size={18} /></div>
            )}
            <div className="meta"><div className="t">{r.name}</div><div className="v">{r.val}</div></div>
          </div>
        ))}
      </div>

      <div className="perf-detail">
        {focus === "all" && <>{CpuCard}{MemCard}{GpuCard}{NetCard}{DiskCard}{SysCard}</>}
        {focus === "cpu" && <>{CpuCard}{SysCard}</>}
        {focus === "mem" && <><div className="wide">{MemCard}</div>{SysCard}</>}
        {focus === "net" && <><div className="wide">{NetCard}</div></>}
        {focus === "disk" && <><div className="wide">{DiskCard}</div></>}
      </div>
    </div>
  );
}
