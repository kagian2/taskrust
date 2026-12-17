import { useState } from "react";
import { useLoader } from "../lib/useLoader";
import { listServices, serviceControl, Row } from "../lib/ipc";
import { DataTable, Column } from "../components/DataTable";
import { Panel } from "../components/Panel";
import { ContextMenu, MenuState } from "../components/ContextMenu";

export function Services({ query }: { query: string }) {
  const { data, loading, error, reload } = useLoader(listServices, []);
  const [menu, setMenu] = useState<MenuState | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const rows = (data ?? []).filter((r) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (r.DisplayName || "").toLowerCase().includes(q) || (r.Name || "").toLowerCase().includes(q);
  });

  const act = async (name: string, action: string) => {
    setBusy(name);
    try { await serviceControl(name, action); await reload(); }
    catch (e) { alert(`Service ${action} failed (admin required?): ${e}`); }
    setBusy(null);
  };

  const statePill = (s: string) => {
    const r = (s || "").toLowerCase();
    const cls = r === "running" ? "run" : r === "stopped" ? "stop" : "warn";
    return <span className={`pill ${cls}`}>{s}</span>;
  };

  const cols: Column<Row>[] = [
    { key: "DisplayName", label: "Display name", render: (r) => <span className="td-name">{r.DisplayName || r.Name}</span> },
    { key: "Name", label: "Name", render: (r) => <span className="dim">{r.Name}</span> },
    { key: "State", label: "State", render: (r) => statePill(r.State) },
    { key: "StartMode", label: "Startup", render: (r) => <span className="dim">{r.StartMode}</span> },
    { key: "ProcessId", label: "PID", align: "right", render: (r) => <span className="dim">{r.ProcessId || "—"}</span> },
    { key: "PathName", label: "Path", render: (r) => <span className="dim" style={{ fontSize: 11 }}>{r.PathName || "—"}</span> },
  ];

  const openMenu = (r: Row, e: React.MouseEvent) => {
    setMenu({
      x: e.clientX, y: e.clientY, title: r.DisplayName || r.Name,
      items: [
        { label: "Start", onClick: () => act(r.Name, "start"), disabled: r.State === "Running" },
        { label: "Stop", onClick: () => act(r.Name, "stop"), disabled: r.State !== "Running" },
        { label: "Restart", onClick: () => act(r.Name, "restart") },
        { separator: true, label: "" },
        { label: "Startup type", submenu: [
          { label: "Automatic", onClick: () => act(r.Name, "auto") },
          { label: "Manual", onClick: () => act(r.Name, "manual") },
          { label: "Disabled", onClick: () => act(r.Name, "disabled") },
        ]},
      ],
    });
  };

  return (
    <>
      <Panel loading={loading && !data} error={error} onRefresh={reload}
             count={`${rows.length} services${busy ? ` · working on ${busy}…` : ""}`}>
        <DataTable columns={cols} rows={rows} rowKey={(r) => r.Name}
                   onContext={openMenu} initialSort="DisplayName" />
      </Panel>
      <ContextMenu state={menu} onClose={() => setMenu(null)} />
    </>
  );
}
