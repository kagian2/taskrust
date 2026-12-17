import { useState } from "react";
import { useLoader } from "../lib/useLoader";
import { listAutoruns, autorunDelete, autorunToggle, Row } from "../lib/ipc";
import { DataTable, Column } from "../components/DataTable";
import { Panel } from "../components/Panel";
import { ContextMenu, MenuState } from "../components/ContextMenu";

export function Startup({ query }: { query: string }) {
  const { data, loading, error, reload } = useLoader(listAutoruns, []);
  const [menu, setMenu] = useState<MenuState | null>(null);

  const rows = (data ?? []).filter((r) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return [r.name, r.command, r.category].some((v) => String(v || "").toLowerCase().includes(q));
  });

  const del = async (r: Row) => {
    if (!window.confirm(`Delete autorun "${r.name}"?\n${r.command}`)) return;
    try { await autorunDelete(r.category, r.name, r.location); await reload(); }
    catch (e) { alert(`Delete failed (admin required?): ${e}`); }
  };
  const toggle = async (r: Row) => {
    try { await autorunToggle(r.category, r.name, r.location, !r.enabled); await reload(); }
    catch (e) { alert(`Toggle failed: ${e}`); }
  };

  const cols: Column<Row>[] = [
    { key: "name", label: "Name", render: (r) => (
      <span className="td-name"><span className="dot" style={{ background: r.enabled ? undefined : "var(--fg-faint)", boxShadow: r.enabled ? undefined : "none" }} />{r.name}</span>
    )},
    { key: "category", label: "Type", width: 150, render: (r) => <span className="pill stop">{r.category}</span> },
    { key: "command", label: "Command / target", render: (r) => <span className="dim" style={{ fontSize: 11 }}>{r.command || "—"}</span> },
    { key: "enabled", label: "Status", width: 90, render: (r) => <span className={`pill ${r.enabled ? "ok" : "stop"}`}>{r.enabled ? "Enabled" : "Disabled"}</span> },
  ];

  const openMenu = (r: Row, e: React.MouseEvent) => setMenu({
    x: e.clientX, y: e.clientY, title: r.name,
    items: [
      { label: r.enabled ? "Disable" : "Enable", onClick: () => toggle(r), disabled: r.category !== "Scheduled Task" },
      { label: "Delete", danger: true, onClick: () => del(r) },
    ],
  });

  return (
    <>
      <Panel loading={loading && !data} error={error} onRefresh={reload} count={`${rows.length} autostart entries`}>
        <DataTable columns={cols} rows={rows} rowKey={(r, i) => `${r.category}-${r.name}-${i}`} onContext={openMenu} initialSort="category" />
      </Panel>
      <ContextMenu state={menu} onClose={() => setMenu(null)} />
    </>
  );
}
