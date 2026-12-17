import { invoke } from "@tauri-apps/api/core";

export interface ProcInfo {
  pid: number;
  ppid: number;
  name: string;
  cpu: number;
  mem: number;
  disk_read: number;
  disk_write: number;
  user: string;
  exe: string;
  cmd: string;
  start_time: number;
  status: string;
  threads: number;
}

export interface SysSnapshot {
  cpu: number;
  cores: number[];
  mem_used: number;
  mem_total: number;
  swap_used: number;
  swap_total: number;
  uptime: number;
  proc_count: number;
  host: string;
  os: string;
  net_rx: number;
  net_tx: number;
  disk_total: number;
  disk_avail: number;
}

export interface SignatureInfo {
  status: string;
  signer: string;
  sha256: string;
}

// ---- hot path ----
export const listProcesses = () => invoke<ProcInfo[]>("list_processes");
export const systemSnapshot = () => invoke<SysSnapshot>("system_snapshot");

// ---- actions ----
export const killProcess = (pid: number) => invoke<boolean>("kill_process", { pid });
export const killTree = (pid: number) => invoke<string>("kill_tree", { pid });
export const suspendProcess = (pid: number) => invoke<boolean>("suspend_process", { pid });
export const resumeProcess = (pid: number) => invoke<boolean>("resume_process", { pid });
export const setPriority = (pid: number, cls: string) => invoke<boolean>("set_priority", { pid, class: cls });
export const setAffinity = (pid: number, mask: number) => invoke<boolean>("set_affinity", { pid, mask });
export const openLocation = (path: string) => invoke<void>("open_location", { path });

// ---- deep panels (rows are untyped records rendered generically) ----
export type Row = Record<string, any>;
export const listServices = () => invoke<Row[]>("list_services");
export const serviceControl = (name: string, action: string) => invoke<string>("service_control", { name, action });
export const listAutoruns = () => invoke<Row[]>("list_autoruns");
export const autorunDelete = (category: string, name: string, location: string) =>
  invoke<string>("autorun_delete", { category, name, location });
export const autorunToggle = (category: string, name: string, location: string, enabled: boolean) =>
  invoke<string>("autorun_toggle", { category, name, location, enabled });
export const listConnections = () => invoke<Row[]>("list_connections");
export const inspectProcess = (pid: number) => invoke<any>("inspect_process", { pid });

// ---- security ----
export const fileHash = (path: string) => invoke<string>("file_hash", { path });
export const verifySignature = (path: string) => invoke<SignatureInfo>("verify_signature", { path });
export const virustotalLookup = (hash: string, apiKey: string) =>
  invoke<any>("virustotal_lookup", { hash, apiKey });
export const mcjarguardScan = (path: string) => invoke<any>("mcjarguard_scan", { path });

// ---- protection ----
export const firewallBlock = (path: string) => invoke<string>("firewall_block", { path });
export const firewallUnblock = (path: string) => invoke<string>("firewall_unblock", { path });
export const writeIncident = (incident: any) => invoke<string>("write_incident", { incident });

// ---- monitors ----
export const listDisks = () => invoke<Row[]>("list_disks");
export const listPorts = () => invoke<Row[]>("list_ports");
export const listUsers = () => invoke<Row[]>("list_users");
export const listInstalledApps = () => invoke<Row[]>("list_installed_apps");
export const hardwareInfo = () => invoke<any>("hardware_info");
export const listEvents = () => invoke<Row[]>("list_events");
export const listSensors = () => invoke<Row[]>("list_sensors");
export const powerPlans = () => invoke<Row[]>("power_plans");
export const setPowerPlan = (guid: string) => invoke<string>("set_power_plan", { guid });
