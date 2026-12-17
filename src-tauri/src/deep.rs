//! On-demand deep panels (services, autoruns, network, inspector) and process
//! actions. Data comes from native Windows via PowerShell/CIM; actions use the
//! isolated `winproc` module or well-known tools (taskkill, explorer).

use serde_json::Value;

use crate::psutil::{ps_rows, run_cmd, run_ps};
use crate::winproc;

/// Single-quote a string for safe embedding in a PowerShell literal.
fn psq(s: &str) -> String {
    format!("'{}'", s.replace('\'', "''"))
}

fn ps_value(script: &str) -> Result<Value, String> {
    let raw = run_ps(script)?;
    let t = raw.trim();
    if t.is_empty() {
        return Ok(Value::Null);
    }
    serde_json::from_str(t).map_err(|e| format!("json parse: {e}"))
}

// ---------------------------------------------------------------- Services
pub fn services() -> Result<Vec<Value>, String> {
    ps_rows(
        r#"Get-CimInstance Win32_Service |
            Select-Object Name,DisplayName,State,StartMode,ProcessId,PathName,Description,StartName |
            ConvertTo-Json -Depth 2"#,
    )
}

pub fn service_control(name: &str, action: &str) -> Result<String, String> {
    let n = psq(name);
    let script = match action {
        "start" => format!("Start-Service -Name {n} -ErrorAction Stop; 'ok'"),
        "stop" => format!("Stop-Service -Name {n} -Force -ErrorAction Stop; 'ok'"),
        "restart" => format!("Restart-Service -Name {n} -Force -ErrorAction Stop; 'ok'"),
        "auto" => format!("Set-Service -Name {n} -StartupType Automatic -ErrorAction Stop; 'ok'"),
        "manual" => format!("Set-Service -Name {n} -StartupType Manual -ErrorAction Stop; 'ok'"),
        "disabled" => format!("Set-Service -Name {n} -StartupType Disabled -ErrorAction Stop; 'ok'"),
        _ => return Err(format!("unknown action {action}")),
    };
    run_ps(&script).map(|s| s.trim().to_string())
}

// ---------------------------------------------------------------- Autoruns
pub fn autoruns() -> Result<Vec<Value>, String> {
    ps_rows(
        r#"
$rows = New-Object System.Collections.ArrayList
function Add-Row($cat,$name,$cmd,$loc,$enabled){
  [void]$rows.Add([pscustomobject]@{category=$cat;name=$name;command=[string]$cmd;location=$loc;enabled=$enabled})
}
$runKeys = @(
 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Run',
 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\RunOnce',
 'HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\Run',
 'HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\RunOnce',
 'HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Run'
)
foreach($k in $runKeys){
  if(Test-Path $k){
    $p = Get-ItemProperty $k
    $p.PSObject.Properties | Where-Object { $_.Name -notlike 'PS*' } | ForEach-Object {
      Add-Row 'Registry Run' $_.Name $_.Value $k $true
    }
  }
}
foreach($f in @([Environment]::GetFolderPath('Startup'),[Environment]::GetFolderPath('CommonStartup'))){
  if(Test-Path $f){
    Get-ChildItem $f -File -ErrorAction SilentlyContinue | ForEach-Object { Add-Row 'Startup Folder' $_.Name $_.FullName $f $true }
  }
}
try {
  Get-ScheduledTask -ErrorAction SilentlyContinue | ForEach-Object {
    $exe = ($_.Actions | ForEach-Object { $_.Execute }) -join ';'
    Add-Row 'Scheduled Task' $_.TaskName $exe ($_.TaskPath) ($_.State -ne 'Disabled')
  }
} catch {}
@($rows) | ConvertTo-Json -Depth 3
"#,
    )
}

pub fn autorun_delete(category: &str, name: &str, location: &str) -> Result<String, String> {
    let n = psq(name);
    let loc = psq(location);
    let script = match category {
        "Registry Run" => format!("Remove-ItemProperty -Path {loc} -Name {n} -ErrorAction Stop; 'ok'"),
        "Startup Folder" => {
            let cmd = psq(name); // name holds filename; location is folder
            format!("Remove-Item -LiteralPath (Join-Path {loc} {cmd}) -Force -ErrorAction Stop; 'ok'")
        }
        "Scheduled Task" => format!(
            "Unregister-ScheduledTask -TaskName {n} -TaskPath {loc} -Confirm:$false -ErrorAction Stop; 'ok'"
        ),
        _ => return Err(format!("delete not supported for {category}")),
    };
    run_ps(&script).map(|s| s.trim().to_string())
}

pub fn autorun_set_enabled(category: &str, name: &str, location: &str, enabled: bool) -> Result<String, String> {
    if category != "Scheduled Task" {
        return Err("toggle currently supported for scheduled tasks only".into());
    }
    let n = psq(name);
    let loc = psq(location);
    let verb = if enabled { "Enable-ScheduledTask" } else { "Disable-ScheduledTask" };
    run_ps(&format!(
        "{verb} -TaskName {n} -TaskPath {loc} -ErrorAction Stop | Out-Null; 'ok'"
    ))
    .map(|s| s.trim().to_string())
}

// ---------------------------------------------------------------- Network
pub fn connections() -> Result<Vec<Value>, String> {
    ps_rows(
        r#"
$procs = @{}
Get-Process -ErrorAction SilentlyContinue | ForEach-Object { $procs[[int]$_.Id] = $_.ProcessName }
$rows = New-Object System.Collections.ArrayList
Get-NetTCPConnection -ErrorAction SilentlyContinue | ForEach-Object {
  [void]$rows.Add([pscustomobject]@{proto='TCP';local=$_.LocalAddress;lport=$_.LocalPort;remote=$_.RemoteAddress;rport=$_.RemotePort;state=[string]$_.State;owner=$_.OwningProcess;name=$procs[[int]$_.OwningProcess]})
}
Get-NetUDPEndpoint -ErrorAction SilentlyContinue | ForEach-Object {
  [void]$rows.Add([pscustomobject]@{proto='UDP';local=$_.LocalAddress;lport=$_.LocalPort;remote='*';rport=0;state='';owner=$_.OwningProcess;name=$procs[[int]$_.OwningProcess]})
}
@($rows) | ConvertTo-Json -Depth 2
"#,
    )
}

// ---------------------------------------------------------------- Inspector
pub fn inspect(pid: u32) -> Result<Value, String> {
    let script = format!(
        r#"
$p = Get-Process -Id {pid} -ErrorAction Stop
try {{ $mods = @($p.Modules | Select-Object @{{n='name';e={{$_.ModuleName}}}},@{{n='path';e={{$_.FileName}}}},@{{n='size';e={{$_.ModuleMemorySize}}}},@{{n='version';e={{$_.FileVersion}}}}) }} catch {{ $mods=@() }}
try {{ $threads = @($p.Threads | Select-Object Id,@{{n='state';e={{[string]$_.ThreadState}}}},@{{n='wait';e={{[string]$_.WaitReason}}}},@{{n='priority';e={{$_.CurrentPriority}}}}) }} catch {{ $threads=@() }}
try {{ $start = $p.StartTime.ToString('u') }} catch {{ $start=$null }}
[pscustomobject]@{{
  general=[pscustomobject]@{{ name=$p.ProcessName; pid=$p.Id; path=$p.Path; company=$p.Company; product=$p.Product; description=$p.Description; version=$p.FileVersion; handles=$p.HandleCount; threadCount=$p.Threads.Count; priority=[string]$p.PriorityClass; start=$start; ws=$p.WorkingSet64; pm=$p.PagedMemorySize64 }}
  modules=$mods
  threads=$threads
}} | ConvertTo-Json -Depth 4
"#
    );
    ps_value(&script)
}

// ---------------------------------------------------------------- Actions
pub fn kill_tree(pid: u32) -> Result<String, String> {
    run_cmd("taskkill", &["/PID", &pid.to_string(), "/T", "/F"])
}

pub fn suspend(pid: u32) -> bool {
    winproc::suspend(pid)
}
pub fn resume(pid: u32) -> bool {
    winproc::resume(pid)
}
pub fn set_priority(pid: u32, class: &str) -> bool {
    winproc::set_priority(pid, class)
}
pub fn set_affinity(pid: u32, mask: u64) -> bool {
    winproc::set_affinity(pid, mask)
}

pub fn open_location(path: &str) -> Result<(), String> {
    run_cmd("explorer", &[&format!("/select,{path}")]).map(|_| ())
    // explorer returns non-zero oddly sometimes; treat spawn success as ok
    .or(Ok(()))
}
