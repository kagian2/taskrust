import { useSettings, THEMES, Density } from "../store/settings";

function Toggle({ on, onClick }: { on: boolean; onClick: () => void }) {
  return <div className={`toggle ${on ? "on" : ""}`} onClick={onClick} />;
}

function Seg<T extends string>({ value, options, onChange }: { value: T; options: T[]; onChange: (v: T) => void }) {
  return (
    <div className="seg">
      {options.map((o) => (
        <button key={o} className={value === o ? "active" : ""} onClick={() => onChange(o)}>{o}</button>
      ))}
    </div>
  );
}

export function Settings() {
  const s = useSettings();
  const current = THEMES.find((t) => t.id === s.theme);

  return (
    <div className="view content">
      <div className="settings">
        <div className="set-group">
          <h3>Theme</h3>
          <div className="themes">
            {THEMES.map((t) => (
              <div key={t.id} className={`theme-card ${s.theme === t.id ? "active" : ""}`} onClick={() => s.set({ theme: t.id })}>
                <div className="theme-prev" style={{ background: t.bg }}>
                  <div className="pbar" style={{ background: t.bar }} />
                  <div className="pbody">
                    <div className="pline" style={{ width: "70%", background: t.accent }} />
                    <div className="pline" style={{ width: "90%", background: t.line, opacity: 0.8 }} />
                    <div className="pline" style={{ width: "55%", background: t.panel, border: "1px solid rgba(128,128,128,0.4)" }} />
                  </div>
                </div>
                <div className="theme-name">{t.name}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="set-group">
          <h3>Appearance</h3>
          {current?.glass && (
            <div className="set-row">
              <div><label>Glass blur</label><span className="hint">{s.blur}px · only the Aurora Glass theme</span></div>
              <input type="range" min={0} max={60} value={s.blur} onChange={(e) => s.set({ blur: +e.target.value })} />
            </div>
          )}
          <div className="set-row">
            <div><label>Density</label><span className="hint">Row height across all tables</span></div>
            <Seg<Density> value={s.density} options={["compact", "cozy", "comfortable"]} onChange={(v) => s.set({ density: v })} />
          </div>
          <div className="set-row">
            <div><label>Font size</label><span className="hint">{s.fontSize}px</span></div>
            <input type="range" min={11} max={16} value={s.fontSize} onChange={(e) => s.set({ fontSize: +e.target.value })} />
          </div>
          <div className="set-row">
            <div><label>Collapse sidebar</label></div>
            <Toggle on={s.sidebarCollapsed} onClick={() => s.set({ sidebarCollapsed: !s.sidebarCollapsed })} />
          </div>
        </div>

        <div className="set-group">
          <h3>Data &amp; behavior</h3>
          <div className="set-row">
            <div><label>Refresh interval</label><span className="hint">{s.refreshMs} ms</span></div>
            <input type="range" min={250} max={5000} step={250} value={s.refreshMs} onChange={(e) => s.set({ refreshMs: +e.target.value })} />
          </div>
          <div className="set-row">
            <div><label>Pause when hidden</label><span className="hint">Save power when the window isn't visible</span></div>
            <Toggle on={s.pauseWhenHidden} onClick={() => s.set({ pauseWhenHidden: !s.pauseWhenHidden })} />
          </div>
          <div className="set-row">
            <div><label>Confirm before ending a task</label></div>
            <Toggle on={s.confirmKill} onClick={() => s.set({ confirmKill: !s.confirmKill })} />
          </div>
        </div>

        <div className="set-group">
          <h3>Protection</h3>
          <div className="set-row">
            <div><label>Real-time protection</label><span className="hint">Freeze + net-block a new untrusted process, then scan and log it. Needs admin for full effect.</span></div>
            <Toggle on={s.protection} onClick={() => s.set({ protection: !s.protection })} />
          </div>
          <div className="set-row">
            <div><label>Auto-scan with MCJarGuard</label><span className="hint">Run the local MCJarGuard engine on each contained process</span></div>
            <Toggle on={s.autoScan} onClick={() => s.set({ autoScan: !s.autoScan })} />
          </div>
          <div className="set-row">
            <div><label>VirusTotal API key</label><span className="hint">Only file hashes are sent. Free key at virustotal.com</span></div>
            <input type="password" value={s.vtKey} onChange={(e) => s.set({ vtKey: e.target.value })} placeholder="paste key" style={{ width: 200 }} />
          </div>
        </div>
      </div>
    </div>
  );
}
