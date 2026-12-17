use std::sync::Mutex;

use serde::Serialize;
use serde_json::Value;
use sysinfo::{Disks, Networks, Pid, ProcessesToUpdate, System, Users};
use tauri::menu::{Menu, MenuItem};
use tauri::tray::TrayIconBuilder;
use tauri::{Manager, State};

mod deep;
mod monitors;
mod protect;
mod psutil;
mod security;
mod winproc;

pub struct AppState {
    sys: Mutex<System>,
    users: Mutex<Users>,
    networks: Mutex<Networks>,
    disks: Mutex<Disks>,
}

#[derive(Serialize)]
pub struct ProcInfo {
    pid: u32,
    ppid: u32,
    name: String,
    cpu: f32,
    mem: u64,
    disk_read: u64,
    disk_write: u64,
    user: String,
    exe: String,
    cmd: String,
    start_time: u64,
    status: String,
    threads: u32,
}

#[derive(Serialize)]
pub struct SysSnapshot {
    cpu: f32,
    cores: Vec<f32>,
    mem_used: u64,
    mem_total: u64,
    swap_used: u64,
    swap_total: u64,
    uptime: u64,
    proc_count: usize,
    host: String,
    os: String,
    net_rx: u64,
    net_tx: u64,
    disk_total: u64,
    disk_avail: u64,
}

// ------------------------------------------------------------ hot path
#[tauri::command]
fn list_processes(state: State<AppState>) -> Vec<ProcInfo> {
    let mut sys = state.sys.lock().unwrap();
    sys.refresh_processes(ProcessesToUpdate::All, true);
    let users = state.users.lock().unwrap();

    sys.processes()
        .iter()
        .map(|(pid, p)| {
            let du = p.disk_usage();
            let user = p
                .user_id()
                .and_then(|uid| users.get_user_by_id(uid))
                .map(|u| u.name().to_string())
                .unwrap_or_default();
            let cmd = p
                .cmd()
                .iter()
                .map(|s| s.to_string_lossy())
                .collect::<Vec<_>>()
                .join(" ");
            let threads = p.tasks().map(|t| t.len() as u32).unwrap_or(0);
            ProcInfo {
                pid: pid.as_u32(),
                ppid: p.parent().map(|p| p.as_u32()).unwrap_or(0),
                name: p.name().to_string_lossy().to_string(),
                cpu: p.cpu_usage(),
                mem: p.memory(),
                disk_read: du.read_bytes,
                disk_write: du.written_bytes,
                user,
                exe: p.exe().map(|e| e.to_string_lossy().to_string()).unwrap_or_default(),
                cmd,
                start_time: p.start_time(),
                status: p.status().to_string(),
                threads,
            }
        })
        .collect()
}

#[tauri::command]
fn system_snapshot(state: State<AppState>) -> SysSnapshot {
    let mut sys = state.sys.lock().unwrap();
    sys.refresh_cpu_usage();
    sys.refresh_memory();

    let mut networks = state.networks.lock().unwrap();
    networks.refresh(true);
    let (net_rx, net_tx) = networks
        .iter()
        .fold((0u64, 0u64), |(rx, tx), (_, d)| (rx + d.received(), tx + d.transmitted()));

    let mut disks = state.disks.lock().unwrap();
    disks.refresh(true);
    let (disk_total, disk_avail) = disks
        .list()
        .iter()
        .fold((0u64, 0u64), |(t, a), d| (t + d.total_space(), a + d.available_space()));

    SysSnapshot {
        cpu: sys.global_cpu_usage(),
        cores: sys.cpus().iter().map(|c| c.cpu_usage()).collect(),
        mem_used: sys.used_memory(),
        mem_total: sys.total_memory(),
        swap_used: sys.used_swap(),
        swap_total: sys.total_swap(),
        uptime: System::uptime(),
        proc_count: sys.processes().len(),
        host: System::host_name().unwrap_or_default(),
        os: System::long_os_version().unwrap_or_else(|| System::name().unwrap_or_default()),
        net_rx,
        net_tx,
        disk_total,
        disk_avail,
    }
}

// ------------------------------------------------------------ process actions
#[tauri::command]
fn kill_process(state: State<AppState>, pid: u32) -> bool {
    let sys = state.sys.lock().unwrap();
    sys.process(Pid::from_u32(pid)).map(|p| p.kill()).unwrap_or(false)
}

#[tauri::command]
fn kill_tree(pid: u32) -> Result<String, String> {
    deep::kill_tree(pid)
}
#[tauri::command]
fn suspend_process(pid: u32) -> bool {
    deep::suspend(pid)
}
#[tauri::command]
fn resume_process(pid: u32) -> bool {
    deep::resume(pid)
}
#[tauri::command]
fn set_priority(pid: u32, class: String) -> bool {
    deep::set_priority(pid, &class)
}
#[tauri::command]
fn set_affinity(pid: u32, mask: u64) -> bool {
    deep::set_affinity(pid, mask)
}
#[tauri::command]
fn open_location(path: String) -> Result<(), String> {
    deep::open_location(&path)
}

// ------------------------------------------------------------ deep panels
#[tauri::command]
fn list_services() -> Result<Vec<Value>, String> {
    deep::services()
}
#[tauri::command]
fn service_control(name: String, action: String) -> Result<String, String> {
    deep::service_control(&name, &action)
}
#[tauri::command]
fn list_autoruns() -> Result<Vec<Value>, String> {
    deep::autoruns()
}
#[tauri::command]
fn autorun_delete(category: String, name: String, location: String) -> Result<String, String> {
    deep::autorun_delete(&category, &name, &location)
}
#[tauri::command]
fn autorun_toggle(category: String, name: String, location: String, enabled: bool) -> Result<String, String> {
    deep::autorun_set_enabled(&category, &name, &location, enabled)
}
#[tauri::command]
fn list_connections() -> Result<Vec<Value>, String> {
    deep::connections()
}
#[tauri::command]
fn inspect_process(pid: u32) -> Result<Value, String> {
    deep::inspect(pid)
}

// ------------------------------------------------------------ security
#[tauri::command]
fn file_hash(path: String) -> Result<String, String> {
    security::sha256_file(&path)
}
#[tauri::command]
fn verify_signature(path: String) -> Result<security::SignatureInfo, String> {
    security::verify_signature(&path)
}
#[tauri::command]
async fn virustotal_lookup(hash: String, api_key: String) -> Result<Value, String> {
    security::virustotal(&hash, &api_key).await
}
#[tauri::command]
fn mcjarguard_scan(path: String) -> Result<Value, String> {
    security::mcjarguard_scan(&path)
}

// ------------------------------------------------------------ protection
#[tauri::command]
fn firewall_block(path: String) -> Result<String, String> {
    protect::firewall_block(&path)
}
#[tauri::command]
fn firewall_unblock(path: String) -> Result<String, String> {
    protect::firewall_unblock(&path)
}
#[tauri::command]
fn write_incident(incident: Value) -> Result<String, String> {
    protect::write_report(incident)
}

// ------------------------------------------------------------ monitors
#[tauri::command]
fn list_disks() -> Result<Vec<Value>, String> { monitors::disks() }
#[tauri::command]
fn list_ports() -> Result<Vec<Value>, String> { monitors::ports() }
#[tauri::command]
fn list_users() -> Result<Vec<Value>, String> { monitors::users() }
#[tauri::command]
fn list_installed_apps() -> Result<Vec<Value>, String> { monitors::installed_apps() }
#[tauri::command]
fn hardware_info() -> Result<Value, String> { monitors::hardware() }
#[tauri::command]
fn list_events() -> Result<Vec<Value>, String> { monitors::events() }
#[tauri::command]
fn list_sensors() -> Result<Vec<Value>, String> { monitors::sensors() }
#[tauri::command]
fn power_plans() -> Result<Vec<Value>, String> { monitors::power_plans() }
#[tauri::command]
fn set_power_plan(guid: String) -> Result<String, String> { monitors::set_power_plan(&guid) }

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_dialog::init())
        .manage(AppState {
            sys: Mutex::new(System::new_all()),
            users: Mutex::new(Users::new_with_refreshed_list()),
            networks: Mutex::new(Networks::new_with_refreshed_list()),
            disks: Mutex::new(Disks::new_with_refreshed_list()),
        })
        .setup(|app| {
            let show = MenuItem::with_id(app, "show", "Show TaskRust", true, None::<&str>)?;
            let quit = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&show, &quit])?;
            if let Some(icon) = app.default_window_icon().cloned() {
                let _ = TrayIconBuilder::new()
                    .icon(icon)
                    .tooltip("TaskRust")
                    .menu(&menu)
                    .on_menu_event(|app, event| match event.id.as_ref() {
                        "quit" => app.exit(0),
                        "show" => {
                            if let Some(w) = app.get_webview_window("main") {
                                let _ = w.show();
                                let _ = w.set_focus();
                            }
                        }
                        _ => {}
                    })
                    .build(app)?;
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            list_processes,
            system_snapshot,
            kill_process,
            kill_tree,
            suspend_process,
            resume_process,
            set_priority,
            set_affinity,
            open_location,
            list_services,
            service_control,
            list_autoruns,
            autorun_delete,
            autorun_toggle,
            list_connections,
            inspect_process,
            file_hash,
            verify_signature,
            virustotal_lookup,
            mcjarguard_scan,
            firewall_block,
            firewall_unblock,
            write_incident,
            list_disks,
            list_ports,
            list_users,
            list_installed_apps,
            hardware_info,
            list_events,
            list_sensors,
            power_plans,
            set_power_plan,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
