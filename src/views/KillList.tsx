import { useState } from "react";
import { useSettings } from "../store/settings";
import { GlassButton } from "../components/GlassButton";

export function KillList() {
  const rules = useSettings((s) => s.killRules);
  const set = useSettings((s) => s.set);
  const [input, setInput] = useState("");

  const add = () => {
    const name = input.trim();
    if (!name) return;
    if (!rules.some((r) => r.toLowerCase() === name.toLowerCase())) set({ killRules: [...rules, name] });
    setInput("");
  };
  const remove = (name: string) => set({ killRules: rules.filter((r) => r !== name) });

  return (
    <div className="view content">
      <div className="settings" style={{ maxWidth: 640 }}>
        <div className="set-group">
          <h3>Auto-kill list</h3>
          <p className="dim" style={{ fontSize: 12, marginBottom: 12 }}>
            Any process whose name matches an entry is terminated on sight, every refresh. Use the exact image name (e.g. <code>annoying.exe</code>). Admin is needed to kill protected processes.
          </p>
          <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
            <input type="text" value={input} placeholder="process name, e.g. GameBar.exe"
                   onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()}
                   style={{ flex: 1 }} />
            <GlassButton variant="primary" onClick={add}>Add rule</GlassButton>
          </div>
          {rules.length === 0 ? (
            <p className="dim" style={{ fontSize: 12 }}>No rules. Nothing is auto-killed.</p>
          ) : (
            rules.map((r) => (
              <div className="set-row" key={r}>
                <div><label>{r}</label></div>
                <GlassButton variant="danger" onClick={() => remove(r)}>Remove</GlassButton>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
