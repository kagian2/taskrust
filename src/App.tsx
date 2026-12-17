import { useEffect, useState } from "react";
import { useSystem } from "./store/system";
import { useUI, Tab } from "./store/ui";
import { useSettings } from "./store/settings";
import { Overview } from "./views/Overview";
import { Processes } from "./views/Processes";
import { Performance } from "./views/Performance";
import { Inspector } from "./views/Inspector";
import { Startup } from "./views/Startup";
import { Services } from "./views/Services";
import { Network } from "./views/Network";
import { Security } from "./views/Security";
import { Settings } from "./views/Settings";
import { Hardware } from "./views/Hardware";
import { Power } from "./views/Power";
import { KillList } from "./views/KillList";
import { About } from "./views/About";
import { Disks, Ports, Users, InstalledApps, Events, Sensors } from "./views/Monitors";
import { Logo } from "./components/Logo";
import { CommandPalette } from "./components/CommandPalette";

const GROUPS: { group: string; items: { id: Tab; icon: string; label: string }[] }[] = [
  { group: "Monitor", items: [
    { id: "overview", icon: "▣", label: "Overview" },
    { id: "processes", icon: "▦", label: "Processes" },
    { id: "performance", icon: "📈", label: "Performance" },
    { id: "disks", icon: "💽", label: "Disks" },
    { id: "sensors", icon: "🌡", label: "Sensors & cooling" },
    { id: "hardware", icon: "🧩", label: "Hardware" },
  ]},
  { group: "Protect", items: [
    { id: "power", icon: "⚡", label: "Governor" },
    { id: "killlist", icon: "⛔", label: "Kill list" },
    { id: "events", icon: "🔔", label: "Events" },
    { id: "security", icon: "🛡", label: "Security" },
  ]},
  { group: "System", items: [
    { id: "apps", icon: "📦", label: "Installed apps" },
    { id: "startup", icon: "🚀", label: "Startup apps" },
    { id: "services", icon: "⚙", label: "Services" },
    { id: "users", icon: "👤", label: "Users" },
    { id: "network", icon: "🌐", label: "Network" },
    { id: "ports", icon: "🔌", label: "Ports" },
  ]},
];

const TITLES: Record<Tab, string> = {
  overview: "Overview", processes: "Processes", performance: "Performance", inspector: "Process Inspector",
  disks: "Disks", sensors: "Sensors & cooling", hardware: "Hardware",
  startup: "Startup apps", services: "Services & Drivers", network: "Network", ports: "Listening ports",
  users: "Users", apps: "Installed apps", events: "System events",
  power: "Power & Governor", killlist: "Auto-kill list", security: "Security & Protection",
  settings: "Settings", about: "About",
};

export default function App() {
  const tab = useUI((s) => s.tab);
  const setTab = useUI((s) => s.setTab);
  const setPalette = useUI((s) => s.setPalette);
  const collapsed = useSettings((s) => s.sidebarCollapsed);
  const setS = useSettings((s) => s.set);
  const [query, setQuery] = useState("");
  const { start, stop, error } = useSystem();
  const [now, setNow] = useState(new Date());

  useEffect(() => { start(); return () => stop(); }, [start, stop]);
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(t); }, []);
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setPalette(true); }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [setPalette]);

  const searchable = ["processes", "services", "network", "startup", "ports", "apps", "events"].includes(tab);

  return (
    <div className={`app ${collapsed ? "collapsed" : ""}`}>
      <div className="titlebar" />
      <aside className="sidebar">
        <div className="brand">
          <Logo size={28} />
          <div className="brand-text">
            <div className="name">Task<span>Rust</span></div>
            <div className="sub">SYSTEM MONITOR</div>
          </div>
          <span className="collapse" onClick={() => setS({ sidebarCollapsed: !collapsed })}>{collapsed ? "»" : "«"}</span>
        </div>

        <div className="quicknav" onClick={() => setPalette(true)}>
          <span>⌕</span><span className="qn-lbl">Quick navigation</span><span className="kbd">Ctrl K</span>
        </div>

        {GROUPS.map((g) => (
          <div key={g.group}>
            <div className="nav-group">{g.group.toUpperCase()}</div>
            {g.items.map((n) => (
              <div key={n.id} className={`nav-item ${tab === n.id ? "active" : ""}`} onClick={() => setTab(n.id)} title={n.label}>
                <span className="ico">{n.icon}</span><span className="lbl">{n.label}</span>
              </div>
            ))}
          </div>
        ))}

        <div className="nav-spacer" />
        <div className="nav-group">TASKRUST</div>
        <div className={`nav-item ${tab === "settings" ? "active" : ""}`} onClick={() => setTab("settings")} title="Settings">
          <span className="ico">⚙</span><span className="lbl">Settings</span>
        </div>
        <div className={`nav-item ${tab === "about" ? "active" : ""}`} onClick={() => setTab("about")} title="About">
          <span className="ico">ⓘ</span><span className="lbl">About</span>
        </div>
      </aside>

      <main className="main">
        <div className="topbar">
          <h2>{TITLES[tab]}</h2>
          <div className="spacer" />
          {searchable && (
            <div className="search">
              <span>⌕</span>
              <input placeholder="Search…" value={query} onChange={(e) => setQuery(e.target.value)} />
            </div>
          )}
          <span className="live"><span className="ldot" /> Live</span>
          <span className="ts">{now.toLocaleTimeString()}</span>
        </div>

        {error && <div className="err-box">Backend error: {error}</div>}

        {tab === "overview" && <Overview />}
        {tab === "processes" && <Processes query={query} />}
        {tab === "performance" && <Performance />}
        {tab === "inspector" && <Inspector />}
        {tab === "disks" && <Disks />}
        {tab === "sensors" && <Sensors />}
        {tab === "hardware" && <Hardware />}
        {tab === "power" && <Power />}
        {tab === "killlist" && <KillList />}
        {tab === "events" && <Events query={query} />}
        {tab === "security" && <Security />}
        {tab === "apps" && <InstalledApps query={query} />}
        {tab === "startup" && <Startup query={query} />}
        {tab === "services" && <Services query={query} />}
        {tab === "users" && <Users />}
        {tab === "network" && <Network query={query} />}
        {tab === "ports" && <Ports query={query} />}
        {tab === "settings" && <Settings />}
        {tab === "about" && <About />}
      </main>

      <CommandPalette />
    </div>
  );
}
