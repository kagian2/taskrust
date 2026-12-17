import { useState } from "react";
import { open as openDialog } from "@tauri-apps/plugin-dialog";
import { GlassButton } from "../components/GlassButton";
import { Icon } from "../components/Icon";
import { useProtection } from "../store/protection";
import { useSettings } from "../store/settings";
import { verifySignature, fileHash, mcjarguardScan, virustotalLookup, firewallUnblock } from "../lib/ipc";

export function Security() {
  const incidents = useProtection((s) => s.incidents);
  const clear = useProtection((s) => s.clear);
  const protection = useSettings((s) => s.protection);
  const vtKey = useSettings((s) => s.vtKey);

  const [path, setPath] = useState("");
  const [busy, setBusy] = useState(false);
  const [out, setOut] = useState<string>("");

  const run = async (label: string, fn: () => Promise<any>) => {
    if (!path.trim() && label !== "VirusTotal") { setOut("Enter a file path first."); return; }
    setBusy(true); setOut(`${label}…`);
    try { setOut(`${label} →\n` + JSON.stringify(await fn(), null, 2)); }
    catch (e) { setOut(`${label} failed:\n${e}`); }
    setBusy(false);
  };

  const verdictPill = (v: string) =>
    <span className={`pill ${v === "malicious" ? "bad" : v === "cleared" ? "ok" : v === "error" ? "warn" : "warn"}`}>{v}</span>;

  return (
    <div className="view content" style={{ padding: 14 }}>
      <div className="set-group glass" style={{ marginBottom: 16 }}>
        <h3>Scan a file</h3>
        <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
          <div className="search" style={{ minWidth: 0, flex: 1 }}>
            <Icon name="file" size={15} />
            <input placeholder="C:\path\to\file.exe or .jar" value={path} onChange={(e) => setPath(e.target.value)} />
          </div>
          <GlassButton onClick={async () => {
            const sel = await openDialog({ multiple: false, directory: false });
            if (typeof sel === "string") setPath(sel);
          }}>Browse…</GlassButton>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <GlassButton disabled={busy} onClick={() => run("Signature", () => verifySignature(path))}><span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><Icon name="lock" size={14} /> Signature</span></GlassButton>
          <GlassButton disabled={busy} onClick={() => run("SHA-256", () => fileHash(path))}><span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><Icon name="hash" size={14} /> Hash</span></GlassButton>
          <GlassButton disabled={busy} variant="primary" onClick={() => run("MCJarGuard", () => mcjarguardScan(path))}><span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><Icon name="security" size={14} /> MCJarGuard scan</span></GlassButton>
          <GlassButton disabled={busy} onClick={() => run("VirusTotal", async () => virustotalLookup(await fileHash(path), vtKey))}><span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><Icon name="beaker" size={14} /> VirusTotal</span></GlassButton>
        </div>
        {out && <pre style={{ marginTop: 14, maxHeight: 260, overflow: "auto", background: "hsla(0,0%,0%,0.25)", padding: 14, borderRadius: 12, fontSize: 11.5, whiteSpace: "pre-wrap" }}>{out}</pre>}
      </div>

      <div className="set-group glass">
        <h3 style={{ display: "flex", alignItems: "center", gap: 10 }}>
          Real-time protection
          <span className={`pill ${protection ? "ok" : "stop"}`}>{protection ? "ARMED" : "OFF"}</span>
          <div style={{ flex: 1 }} />
          {incidents.length > 0 && <GlassButton onClick={clear}>Clear</GlassButton>}
        </h3>
        {!protection && <p className="dim" style={{ fontSize: 12, marginBottom: 10 }}>Enable it in Settings. When armed, a new untrusted process is frozen, network-blocked, scanned with MCJarGuard, and logged with an incident report.</p>}
        {incidents.length === 0 ? (
          <p className="dim" style={{ fontSize: 12 }}>No incidents.</p>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {incidents.map((i) => (
              <div key={i.id} style={{ border: "1px solid var(--glass-brd)", borderRadius: 12, padding: 12 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <b>{i.name}</b> <span className="dim">PID {i.pid}</span> {verdictPill(i.verdict)}
                  <div style={{ flex: 1 }} />
                  <span className="dim" style={{ fontSize: 11 }}>{new Date(i.time).toLocaleTimeString()}</span>
                </div>
                <div className="dim" style={{ fontSize: 11, margin: "4px 0", wordBreak: "break-all" }}>{i.path}</div>
                <ul style={{ fontSize: 12, lineHeight: 1.7, paddingLeft: 18 }}>
                  {i.actions.map((a, j) => <li key={j}>{a}</li>)}
                </ul>
                {i.path && <GlassButton onClick={() => firewallUnblock(i.path).then(() => alert("Network unblocked")).catch((e) => alert(e))}>Unblock network</GlassButton>}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
