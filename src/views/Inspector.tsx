import { useState } from "react";
import { useUI } from "../store/ui";
import { useLoader } from "../lib/useLoader";
import { inspectProcess } from "../lib/ipc";
import { Panel } from "../components/Panel";
import { Icon } from "../components/Icon";
import { DataTable, Column } from "../components/DataTable";
import { bytes } from "../lib/format";

export function Inspector() {
  const pid = useUI((s) => s.inspectPid);
  const [tab, setTab] = useState<"general" | "modules" | "threads">("general");
  const { data, loading, error, reload } = useLoader(
    () => (pid != null ? inspectProcess(pid) : Promise.resolve(null)),
    [pid]
  );

  if (pid == null)
    return <div className="placeholder"><div><div className="big-ico"><Icon name="inspector" size={40} /></div><h3>No process selected</h3><p>Right-click a process → <b>Inspect</b>, or use the command palette.</p></div></div>;

  const g = data?.general ?? {};
  const modules = data?.modules ?? [];
  const threads = data?.threads ?? [];

  const Row = ({ k, v }: { k: string; v: any }) => (
    <><div className="k">{k}</div><div className="val">{v ?? "—"}</div></>
  );

  const modCols: Column<any>[] = [
    { key: "name", label: "Module", render: (r) => <span className="td-name">{r.name}</span> },
    { key: "size", label: "Size", align: "right", render: (r) => bytes(r.size), sortVal: (r) => r.size },
    { key: "version", label: "Version", render: (r) => <span className="dim">{r.version || "—"}</span> },
    { key: "path", label: "Path", render: (r) => <span className="dim" style={{ fontSize: 11 }}>{r.path}</span> },
  ];
  const thrCols: Column<any>[] = [
    { key: "Id", label: "TID", align: "right" },
    { key: "state", label: "State", render: (r) => <span className="pill stop">{r.state}</span> },
    { key: "wait", label: "Wait reason", render: (r) => <span className="dim">{r.wait || "—"}</span> },
    { key: "priority", label: "Priority", align: "right" },
  ];

  return (
    <div className="view" style={{ display: "flex", flexDirection: "column" }}>
      <div className="insp-tabs">
        {(["general", "modules", "threads"] as const).map((t) => (
          <button key={t} className={tab === t ? "active" : ""} onClick={() => setTab(t)}>
            {t[0].toUpperCase() + t.slice(1)}
            {t === "modules" && ` (${modules.length})`}
            {t === "threads" && ` (${threads.length})`}
          </button>
        ))}
      </div>
      <Panel loading={loading && !data} error={error} onRefresh={reload} count={`PID ${pid}`}>
        {tab === "general" && (
          <div className="inspector">
            <div className="insp-grid">
              <Row k="Name" v={<b>{g.name}</b>} />
              <Row k="PID" v={g.pid} />
              <Row k="Description" v={g.description} />
              <Row k="Company" v={g.company} />
              <Row k="Product" v={g.product} />
              <Row k="Version" v={g.version} />
              <Row k="Path" v={<code>{g.path}</code>} />
              <Row k="Priority" v={g.priority} />
              <Row k="Started" v={g.start} />
              <Row k="Handles" v={g.handles} />
              <Row k="Threads" v={g.threadCount} />
              <Row k="Working set" v={g.ws != null ? bytes(g.ws) : "—"} />
              <Row k="Paged memory" v={g.pm != null ? bytes(g.pm) : "—"} />
            </div>
          </div>
        )}
        {tab === "modules" && <DataTable columns={modCols} rows={modules} rowKey={(r, i) => r.path || i} initialSort="name" />}
        {tab === "threads" && <DataTable columns={thrCols} rows={threads} rowKey={(r) => r.Id} initialSort="Id" />}
      </Panel>
    </div>
  );
}
