//! Extra system monitors (RustWTM-style): disks, ports, users, installed apps,
//! hardware specs, event log, sensors, and power plans. All native via CIM /
//! PowerShell, returning JSON the frontend renders generically.

use serde_json::Value;

use crate::psutil::{ps_rows, run_cmd, run_ps};

fn ps_value(script: &str) -> Result<Value, String> {
    let raw = run_ps(script)?;
    let t = raw.trim();
    if t.is_empty() {
        return Ok(Value::Null);
    }
    serde_json::from_str(t).map_err(|e| format!("json parse: {e}"))
}

pub fn disks() -> Result<Vec<Value>, String> {
    ps_rows(
        r#"Get-CimInstance Win32_LogicalDisk -Filter "DriveType=3" | ForEach-Object {
            [pscustomobject]@{ drive=$_.DeviceID; label=$_.VolumeName; fs=$_.FileSystem; size=[int64]$_.Size; free=[int64]$_.FreeSpace }
        } | ConvertTo-Json"#,
    )
}

pub fn ports() -> Result<Vec<Value>, String> {
    ps_rows(
        r#"
$procs=@{}; Get-Process -EA SilentlyContinue | ForEach-Object { $procs[[int]$_.Id]=$_.ProcessName }
$rows = New-Object System.Collections.ArrayList
Get-NetTCPConnection -State Listen -EA SilentlyContinue | ForEach-Object {
  [void]$rows.Add([pscustomobject]@{proto='TCP';address=$_.LocalAddress;port=$_.LocalPort;owner=$_.OwningProcess;name=$procs[[int]$_.OwningProcess]})
}
Get-NetUDPEndpoint -EA SilentlyContinue | ForEach-Object {
  [void]$rows.Add([pscustomobject]@{proto='UDP';address=$_.LocalAddress;port=$_.LocalPort;owner=$_.OwningProcess;name=$procs[[int]$_.OwningProcess]})
}
@($rows | Sort-Object port) | ConvertTo-Json -Depth 2
"#,
    )
}

pub fn users() -> Result<Vec<Value>, String> {
    ps_rows(
        r#"
try {
  $lines = @(quser 2>$null)
  if ($lines.Count -gt 1) {
    $lines[1..($lines.Count-1)] | ForEach-Object {
      $t = ($_.Trim() -replace '^>','') -split '\s{2,}'
      [pscustomobject]@{ user=$t[0]; session=$t[1]; id=$t[2]; state=$t[3]; idle=$t[4]; logon=$t[5] }
    } | ConvertTo-Json
  } else {
    [pscustomobject]@{ user=$env:USERNAME; session='console'; id=1; state='Active'; idle='.'; logon='' } | ConvertTo-Json
  }
} catch {
  [pscustomobject]@{ user=$env:USERNAME; session='console'; id=1; state='Active'; idle='.'; logon='' } | ConvertTo-Json
}
"#,
    )
}

pub fn installed_apps() -> Result<Vec<Value>, String> {
    ps_rows(
        r#"
$paths=@(
 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\*',
 'HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*',
 'HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\*')
Get-ItemProperty $paths -EA SilentlyContinue | Where-Object { $_.DisplayName } | ForEach-Object {
  [pscustomobject]@{ name=$_.DisplayName; version=$_.DisplayVersion; publisher=$_.Publisher; size=[int64]($_.EstimatedSize*1KB); install=$_.InstallDate }
} | Sort-Object name -Unique | ConvertTo-Json
"#,
    )
}

pub fn hardware() -> Result<Value, String> {
    ps_value(
        r#"
$cpu=Get-CimInstance Win32_Processor | Select-Object -First 1
$cs=Get-CimInstance Win32_ComputerSystem
$os=Get-CimInstance Win32_OperatingSystem
$bios=Get-CimInstance Win32_BIOS
$board=Get-CimInstance Win32_BaseBoard
$gpu=@(Get-CimInstance Win32_VideoController | ForEach-Object { [pscustomobject]@{ name=$_.Name; vram=[int64]$_.AdapterRAM; driver=$_.DriverVersion } })
$mem=@(Get-CimInstance Win32_PhysicalMemory | ForEach-Object { [pscustomobject]@{ cap=[int64]$_.Capacity; speed=$_.Speed; mfr=$_.Manufacturer; slot=$_.DeviceLocator } })
[pscustomobject]@{
  cpu=$cpu.Name; cores=$cpu.NumberOfCores; threads=$cpu.NumberOfLogicalProcessors; clock=$cpu.MaxClockSpeed;
  manufacturer=$cs.Manufacturer; model=$cs.Model; ram=[int64]$cs.TotalPhysicalMemory;
  os=$os.Caption; osver=$os.Version; bios=$bios.SMBIOSBIOSVersion;
  board=(($board.Manufacturer,$board.Product) -join ' '); gpus=$gpu; memory=$mem
} | ConvertTo-Json -Depth 4
"#,
    )
}

pub fn events() -> Result<Vec<Value>, String> {
    ps_rows(
        r#"
Get-WinEvent -FilterHashtable @{LogName='System';Level=1,2,3} -MaxEvents 80 -EA SilentlyContinue | ForEach-Object {
  [pscustomobject]@{ time=$_.TimeCreated.ToString('u'); level=[string]$_.LevelDisplayName; source=$_.ProviderName; id=$_.Id; msg=(($_.Message -split "`n")[0]) }
} | ConvertTo-Json
"#,
    )
}

pub fn sensors() -> Result<Vec<Value>, String> {
    ps_rows(
        r#"
$t = Get-CimInstance -Namespace root/wmi -ClassName MSAcpi_ThermalZoneTemperature -EA SilentlyContinue
if ($t) {
  $t | ForEach-Object { [pscustomobject]@{ zone=$_.InstanceName; celsius=[math]::Round((($_.CurrentTemperature/10)-273.15),1) } } | ConvertTo-Json
}
"#,
    )
}

pub fn power_plans() -> Result<Vec<Value>, String> {
    let out = run_cmd("powercfg", &["/list"])?;
    let mut rows = Vec::new();
    for line in out.lines() {
        // "Power Scheme GUID: <guid>  (<name>) *"
        if let Some(idx) = line.find("GUID:") {
            let rest = &line[idx + 5..];
            let guid = rest.split_whitespace().next().unwrap_or("").trim().to_string();
            let name = rest
                .split_once('(')
                .and_then(|(_, b)| b.split_once(')'))
                .map(|(n, _)| n.trim().to_string())
                .unwrap_or_default();
            let active = line.trim_end().ends_with('*');
            if !guid.is_empty() {
                rows.push(serde_json::json!({ "guid": guid, "name": name, "active": active }));
            }
        }
    }
    Ok(rows)
}

pub fn set_power_plan(guid: &str) -> Result<String, String> {
    // basic GUID validation to avoid passing arbitrary args
    if !guid.chars().all(|c| c.is_ascii_hexdigit() || c == '-') || guid.len() < 32 {
        return Err("invalid plan id".into());
    }
    run_cmd("powercfg", &["/setactive", guid]).map(|_| "ok".to_string())
}
