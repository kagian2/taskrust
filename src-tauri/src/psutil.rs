//! Run PowerShell and parse its JSON output. Used by the on-demand deep panels
//! (services, autoruns, network, inspector) where CIM/cmdlets give correct,
//! native data with far less unsafe code than raw Win32.

use serde_json::Value;
use std::process::Command;

#[cfg(windows)]
const CREATE_NO_WINDOW: u32 = 0x0800_0000;

/// Run a PowerShell script, returning stdout (or an error with stderr).
pub fn run_ps(script: &str) -> Result<String, String> {
    let mut cmd = Command::new("powershell");
    cmd.args([
        "-NoProfile",
        "-NonInteractive",
        "-ExecutionPolicy",
        "Bypass",
        "-Command",
        script,
    ]);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(CREATE_NO_WINDOW);
    }
    let out = cmd.output().map_err(|e| format!("spawn powershell: {e}"))?;
    if !out.status.success() {
        let err = String::from_utf8_lossy(&out.stderr).trim().to_string();
        return Err(if err.is_empty() {
            format!("powershell exited with {}", out.status)
        } else {
            err
        });
    }
    Ok(String::from_utf8_lossy(&out.stdout).to_string())
}

/// Run a script whose output is JSON; normalize to a list of rows.
/// Handles PowerShell 5.1 collapsing a single object (not an array) and empty output.
pub fn ps_rows(script: &str) -> Result<Vec<Value>, String> {
    let raw = run_ps(script)?;
    let t = raw.trim();
    if t.is_empty() {
        return Ok(vec![]);
    }
    let v: Value = serde_json::from_str(t)
        .map_err(|e| format!("json parse: {e}: {}", t.chars().take(160).collect::<String>()))?;
    Ok(match v {
        Value::Array(a) => a,
        Value::Null => vec![],
        other => vec![other],
    })
}

/// Run a command (not PowerShell) and return stdout, hiding any console window.
pub fn run_cmd(program: &str, args: &[&str]) -> Result<String, String> {
    let mut cmd = Command::new(program);
    cmd.args(args);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(CREATE_NO_WINDOW);
    }
    let out = cmd
        .output()
        .map_err(|e| format!("spawn {program}: {e}"))?;
    let stdout = String::from_utf8_lossy(&out.stdout).to_string();
    if !out.status.success() {
        let err = String::from_utf8_lossy(&out.stderr).trim().to_string();
        return Err(if err.is_empty() {
            format!("{program} exited with {}: {stdout}", out.status)
        } else {
            err
        });
    }
    Ok(stdout)
}
