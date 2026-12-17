import { useLoader } from "../lib/useLoader";
import { hardwareInfo } from "../lib/ipc";
import { Panel } from "../components/Panel";
import { bytes } from "../lib/format";

export function Hardware() {
  const { data, loading, error, reload } = useLoader(hardwareInfo, []);
  const h = data ?? {};

  const Spec = ({ k, v }: { k: string; v: any }) => (
    <><div className="k">{k}</div><div className="val">{v ?? "—"}</div></>
  );

  return (
    <Panel loading={loading && !data} error={error} onRefresh={reload} count="">
      <div className="cards" style={{ gridTemplateColumns: "1fr 1fr" }}>
        <div className="card">
          <div className="card-h"><h3>Processor</h3></div>
          <div className="insp-grid" style={{ marginTop: 8 }}>
            <Spec k="CPU" v={<b>{h.cpu}</b>} />
            <Spec k="Cores / Threads" v={`${h.cores ?? "?"} cores · ${h.threads ?? "?"} threads`} />
            <Spec k="Max clock" v={h.clock ? `${(h.clock / 1000).toFixed(2)} GHz` : "—"} />
          </div>
        </div>

        <div className="card">
          <div className="card-h"><h3>System</h3></div>
          <div className="insp-grid" style={{ marginTop: 8 }}>
            <Spec k="Manufacturer" v={h.manufacturer} />
            <Spec k="Model" v={h.model} />
            <Spec k="Motherboard" v={h.board} />
            <Spec k="BIOS" v={h.bios} />
            <Spec k="OS" v={`${h.os ?? ""} (${h.osver ?? ""})`} />
            <Spec k="Total RAM" v={h.ram ? bytes(h.ram) : "—"} />
          </div>
        </div>

        <div className="card">
          <div className="card-h"><h3>Memory modules</h3></div>
          <div style={{ marginTop: 8 }}>
            {(h.memory ?? []).length === 0 ? <span className="dim">—</span> :
              (h.memory ?? []).map((m: any, i: number) => (
                <div key={i} className="insp-grid" style={{ gridTemplateColumns: "1fr auto", padding: "4px 0", borderTop: i ? "1px solid var(--glass-brd)" : undefined }}>
                  <div>{m.slot || `Slot ${i}`} <span className="dim">· {m.mfr || "?"}</span></div>
                  <div>{bytes(m.cap)} @ {m.speed || "?"} MHz</div>
                </div>
              ))}
          </div>
        </div>

        <div className="card">
          <div className="card-h"><h3>Graphics</h3></div>
          <div style={{ marginTop: 8 }}>
            {(h.gpus ?? []).length === 0 ? <span className="dim">—</span> :
              (h.gpus ?? []).map((g: any, i: number) => (
                <div key={i} className="insp-grid" style={{ padding: "4px 0", borderTop: i ? "1px solid var(--glass-brd)" : undefined }}>
                  <div className="k">{g.vram ? bytes(g.vram) : "GPU"}</div>
                  <div className="val">{g.name} <span className="dim">· driver {g.driver || "?"}</span></div>
                </div>
              ))}
          </div>
        </div>
      </div>
    </Panel>
  );
}
