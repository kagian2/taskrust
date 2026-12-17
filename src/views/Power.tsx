import { useLoader } from "../lib/useLoader";
import { powerPlans, setPowerPlan, Row } from "../lib/ipc";
import { Panel } from "../components/Panel";
import { GlassButton } from "../components/GlassButton";

export function Power() {
  const { data, loading, error, reload } = useLoader(powerPlans, []);
  const plans = data ?? [];

  const activate = async (r: Row) => {
    try { await setPowerPlan(r.guid); await reload(); }
    catch (e) { alert(`Failed (admin may be required): ${e}`); }
  };

  return (
    <Panel loading={loading && !data} error={error} onRefresh={reload} count={`${plans.length} power plans`}>
      <div className="settings" style={{ maxWidth: 640 }}>
        <div className="set-group">
          <h3>CPU Governor / Power plan</h3>
          {plans.map((r) => (
            <div className="set-row" key={r.guid}>
              <div>
                <label>{r.name || "Unnamed plan"} {r.active && <span className="pill ok">ACTIVE</span>}</label>
                <span className="hint" style={{ fontFamily: "monospace" }}>{r.guid}</span>
              </div>
              <GlassButton variant={r.active ? "default" : "primary"} disabled={r.active} onClick={() => activate(r)}>
                {r.active ? "In use" : "Activate"}
              </GlassButton>
            </div>
          ))}
          <p className="dim" style={{ fontSize: 11.5, marginTop: 10 }}>
            Switches the Windows power scheme (powercfg). High performance keeps clocks up; Power saver throttles for battery.
          </p>
        </div>
      </div>
    </Panel>
  );
}
