import { Logo } from "../components/Logo";

export function About() {
  return (
    <div className="view content">
      <div className="settings" style={{ maxWidth: 640, alignItems: "center", textAlign: "center" }}>
        <div className="set-group" style={{ width: "100%" }}>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10, padding: "12px 0" }}>
            <Logo size={64} />
            <div style={{ fontSize: 24, fontWeight: 700 }}>Task<span style={{ color: "hsl(var(--accent))" }}>Rust</span></div>
            <div className="dim">The faster, fully transparent task manager · v0.1.0</div>
            <div className="dim" style={{ fontSize: 12, maxWidth: 440, lineHeight: 1.6 }}>
              A Rust + Tauri system monitor and control center. Nothing hidden, everything editable.
              Built with a pure-Rust hot path and native Windows data for the deep panels.
            </div>
          </div>
        </div>
        <div className="set-group" style={{ width: "100%", textAlign: "left" }}>
          <h3>Credits</h3>
          <div className="insp-grid" style={{ gridTemplateColumns: "140px 1fr" }}>
            <div className="k">Engine</div><div className="val">Rust · sysinfo · windows-rs</div>
            <div className="k">UI</div><div className="val">Tauri 2 · React · TypeScript</div>
            <div className="k">Security</div><div className="val">MCJarGuard · VirusTotal · WinVerifyTrust</div>
          </div>
        </div>
      </div>
    </div>
  );
}
