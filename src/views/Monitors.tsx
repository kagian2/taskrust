import { TableView } from "../components/TableView";
import { Column } from "../components/DataTable";
import { Row, listDisks, listPorts, listUsers, listInstalledApps, listEvents, listSensors } from "../lib/ipc";
import { bytes } from "../lib/format";

export function Disks() {
  const cols: Column<Row>[] = [
    { key: "drive", label: "Drive", width: 70, render: (r) => <span className="td-name">{r.drive}</span> },
    { key: "label", label: "Label", render: (r) => <span className="dim">{r.label || "—"}</span> },
    { key: "fs", label: "FS", width: 80, render: (r) => <span className="dim">{r.fs}</span> },
    { key: "used", label: "Used", render: (r) => {
        const used = (r.size || 0) - (r.free || 0);
        const pct = r.size ? (used / r.size) * 100 : 0;
        return <div style={{ minWidth: 160 }}><div className="dim" style={{ fontSize: 11 }}>{bytes(used)} / {bytes(r.size)} ({pct.toFixed(0)}%)</div><div className="meter" style={{ marginTop: 3 }}><span style={{ width: `${pct}%`, background: "hsl(var(--c-disk))" }} /></div></div>;
      }, sortVal: (r) => (r.size ? ((r.size - r.free) / r.size) : 0) },
    { key: "free", label: "Free", align: "right", render: (r) => bytes(r.free), sortVal: (r) => r.free },
    { key: "size", label: "Size", align: "right", render: (r) => bytes(r.size), sortVal: (r) => r.size },
  ];
  return <TableView load={listDisks} columns={cols} rowKey={(r) => r.drive} initialSort="drive" countLabel="drives" />;
}

export function Ports({ query }: { query: string }) {
  const cols: Column<Row>[] = [
    { key: "proto", label: "Proto", width: 70, render: (r) => <span className="pill stop">{r.proto}</span> },
    { key: "port", label: "Port", align: "right", width: 90, render: (r) => <b>{r.port}</b>, sortVal: (r) => r.port },
    { key: "address", label: "Address", render: (r) => <span className="dim">{r.address}</span> },
    { key: "name", label: "Process", render: (r) => <span className="td-name">{r.name || "—"}</span> },
    { key: "owner", label: "PID", align: "right", render: (r) => <span className="dim">{r.owner}</span> },
  ];
  return <TableView load={listPorts} columns={cols} rowKey={(r, i) => `${r.proto}-${r.port}-${r.owner}-${i}`} query={query} searchKeys={["name","port","address"]} initialSort="port" countLabel="listening ports" />;
}

export function Users() {
  const cols: Column<Row>[] = [
    { key: "user", label: "User", render: (r) => <span className="td-name">{r.user}</span> },
    { key: "session", label: "Session", render: (r) => <span className="dim">{r.session}</span> },
    { key: "id", label: "ID", align: "right" },
    { key: "state", label: "State", render: (r) => <span className={`pill ${String(r.state).toLowerCase() === "active" ? "ok" : "stop"}`}>{r.state}</span> },
    { key: "idle", label: "Idle", render: (r) => <span className="dim">{r.idle}</span> },
    { key: "logon", label: "Logon time", render: (r) => <span className="dim">{r.logon}</span> },
  ];
  return <TableView load={listUsers} columns={cols} rowKey={(r, i) => `${r.user}-${i}`} initialSort="user" countLabel="sessions" />;
}

export function InstalledApps({ query }: { query: string }) {
  const cols: Column<Row>[] = [
    { key: "name", label: "Name", render: (r) => <span className="td-name">{r.name}</span> },
    { key: "version", label: "Version", width: 120, render: (r) => <span className="dim">{r.version || "—"}</span> },
    { key: "publisher", label: "Publisher", render: (r) => <span className="dim">{r.publisher || "—"}</span> },
    { key: "size", label: "Size", align: "right", render: (r) => (r.size ? bytes(r.size) : "—"), sortVal: (r) => r.size || 0 },
  ];
  return <TableView load={listInstalledApps} columns={cols} rowKey={(r, i) => `${r.name}-${i}`} query={query} searchKeys={["name","publisher"]} initialSort="name" countLabel="installed apps" />;
}

export function Events({ query }: { query: string }) {
  const lvl = (l: string) => {
    const s = (l || "").toLowerCase();
    return <span className={`pill ${s.includes("crit") || s.includes("err") ? "bad" : s.includes("warn") ? "warn" : "stop"}`}>{l}</span>;
  };
  const cols: Column<Row>[] = [
    { key: "time", label: "Time", width: 170, render: (r) => <span className="dim">{r.time}</span> },
    { key: "level", label: "Level", width: 90, render: (r) => lvl(r.level) },
    { key: "source", label: "Source", width: 180, render: (r) => <span className="td-name" style={{ fontSize: 12 }}>{r.source}</span> },
    { key: "id", label: "ID", align: "right", width: 70 },
    { key: "msg", label: "Message", render: (r) => <span className="dim" style={{ fontSize: 12 }}>{r.msg}</span> },
  ];
  return <TableView load={listEvents} columns={cols} rowKey={(_, i) => i} query={query} searchKeys={["source","msg","level"]} initialSort="time" countLabel="recent events" emptyNote="No recent System errors or warnings — that's good." />;
}

export function Sensors() {
  const cols: Column<Row>[] = [
    { key: "zone", label: "Thermal zone", render: (r) => <span className="td-name">{r.zone}</span> },
    { key: "celsius", label: "Temperature", align: "right", render: (r) => <b style={{ color: r.celsius > 80 ? "hsl(2 85% 68%)" : "hsl(var(--c-disk))" }}>{r.celsius} °C</b>, sortVal: (r) => r.celsius },
  ];
  return <TableView load={listSensors} columns={cols} rowKey={(_, i) => i} initialSort="zone" countLabel="sensors"
                    emptyNote="No temperature sensors are exposed to Windows on this machine. Full sensor coverage needs a LibreHardwareMonitor-style driver (SPEC §6)." />;
}
