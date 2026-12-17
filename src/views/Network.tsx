import { useLoader } from "../lib/useLoader";
import { listConnections, Row } from "../lib/ipc";
import { DataTable, Column } from "../components/DataTable";
import { Panel } from "../components/Panel";

export function Network({ query }: { query: string }) {
  const { data, loading, error, reload } = useLoader(listConnections, []);

  const rows = (data ?? []).filter((r) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return [r.name, r.remote, r.local, String(r.owner)].some((v) => String(v || "").toLowerCase().includes(q));
  });

  const stateP = (s: string) => {
    if (!s) return "";
    const est = s === "Established";
    return <span className={`pill ${est ? "run" : "stop"}`}>{s}</span>;
  };

  const cols: Column<Row>[] = [
    { key: "proto", label: "Proto", width: 70, render: (r) => <span className="pill stop">{r.proto}</span> },
    { key: "name", label: "Process", render: (r) => <span className="td-name">{r.name || "—"}</span> },
    { key: "owner", label: "PID", align: "right", render: (r) => <span className="dim">{r.owner}</span> },
    { key: "local", label: "Local", render: (r) => <span className="dim">{r.local}:{r.lport}</span> },
    { key: "remote", label: "Remote", render: (r) => (r.remote && r.remote !== "*" ? `${r.remote}:${r.rport}` : <span className="dim">—</span>) },
    { key: "state", label: "State", render: (r) => stateP(r.state) },
  ];

  return (
    <Panel loading={loading && !data} error={error} onRefresh={reload} count={`${rows.length} connections`}>
      <DataTable columns={cols} rows={rows} rowKey={(r, i) => `${r.proto}-${r.local}-${r.lport}-${r.owner}-${i}`} initialSort="name" />
    </Panel>
  );
}
