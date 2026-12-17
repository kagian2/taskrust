//! Security & forensics: file hashing, Authenticode signature, VirusTotal
//! lookup, and MCJarGuard integration.

use std::io::Read;

use serde::Serialize;
use serde_json::Value;
use sha2::{Digest, Sha256};

use std::process::Command;

use crate::psutil::run_ps;

#[derive(Serialize)]
pub struct SignatureInfo {
    pub status: String,
    pub signer: String,
    pub sha256: String,
}

pub fn sha256_file(path: &str) -> Result<String, String> {
    let mut f = std::fs::File::open(path).map_err(|e| format!("open {path}: {e}"))?;
    let mut hasher = Sha256::new();
    let mut buf = [0u8; 65536];
    loop {
        let n = f.read(&mut buf).map_err(|e| e.to_string())?;
        if n == 0 {
            break;
        }
        hasher.update(&buf[..n]);
    }
    Ok(format!("{:x}", hasher.finalize()))
}

pub fn verify_signature(path: &str) -> Result<SignatureInfo, String> {
    let p = format!("'{}'", path.replace('\'', "''"));
    let script = format!(
        r#"$s = Get-AuthenticodeSignature -LiteralPath {p} -ErrorAction Stop
[pscustomobject]@{{ status=[string]$s.Status; signer=[string]$s.SignerCertificate.Subject }} | ConvertTo-Json"#
    );
    let raw = run_ps(&script)?;
    let v: Value = serde_json::from_str(raw.trim()).map_err(|e| e.to_string())?;
    Ok(SignatureInfo {
        status: v.get("status").and_then(|x| x.as_str()).unwrap_or("Unknown").to_string(),
        signer: v.get("signer").and_then(|x| x.as_str()).unwrap_or("").to_string(),
        sha256: sha256_file(path).unwrap_or_default(),
    })
}

/// VirusTotal v3 file report by hash. Only the hash is sent. Needs a free API key.
pub async fn virustotal(hash: &str, api_key: &str) -> Result<Value, String> {
    if api_key.trim().is_empty() {
        return Err("Set a VirusTotal API key in Settings first.".into());
    }
    let url = format!("https://www.virustotal.com/api/v3/files/{hash}");
    let client = reqwest::Client::new();
    let resp = client
        .get(url)
        .header("x-apikey", api_key)
        .send()
        .await
        .map_err(|e| e.to_string())?;
    if resp.status() == reqwest::StatusCode::NOT_FOUND {
        return Ok(serde_json::json!({ "found": false }));
    }
    if !resp.status().is_success() {
        return Err(format!("VirusTotal HTTP {}", resp.status()));
    }
    let body: Value = resp.json().await.map_err(|e| e.to_string())?;
    let stats = &body["data"]["attributes"]["last_analysis_stats"];
    Ok(serde_json::json!({
        "found": true,
        "malicious": stats["malicious"].as_u64().unwrap_or(0),
        "suspicious": stats["suspicious"].as_u64().unwrap_or(0),
        "harmless": stats["harmless"].as_u64().unwrap_or(0),
        "undetected": stats["undetected"].as_u64().unwrap_or(0),
        "name": body["data"]["attributes"]["meaningful_name"].clone(),
    }))
}

/// Scan a file/folder with the user's MCJarGuard install. MCJarGuard writes its
/// report to a JSON file (`--json <path>`); we read and parse it. Tries the
/// console entry point, then `python -m mcjarguard`.
pub fn mcjarguard_scan(path: &str) -> Result<Value, String> {
    let report = std::env::temp_dir().join(format!(
        "taskrust-mcjg-{}.json",
        std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.as_millis())
            .unwrap_or(0)
    ));
    let report_str = report.to_string_lossy().to_string();

    // MCJarGuard exits non-zero when it finds malware, so we ignore the exit
    // code and instead check whether the report file was written.
    let attempts: [(&str, Vec<&str>); 2] = [
        ("mcjarguard", vec!["scan", path, "--json", &report_str, "--offline"]),
        ("python", vec!["-m", "mcjarguard", "scan", path, "--json", &report_str, "--offline"]),
    ];
    let mut last = String::new();
    for (prog, args) in &attempts {
        let mut cmd = Command::new(prog);
        cmd.args(args);
        #[cfg(windows)]
        {
            use std::os::windows::process::CommandExt;
            cmd.creation_flags(0x0800_0000);
        }
        match cmd.output() {
            Ok(out) => {
                if report.exists() {
                    let data = std::fs::read_to_string(&report)
                        .map_err(|e| format!("read report: {e}"))?;
                    let _ = std::fs::remove_file(&report);
                    return serde_json::from_str::<Value>(data.trim())
                        .map_err(|e| format!("parse report: {e}"));
                }
                last = String::from_utf8_lossy(&out.stderr).trim().to_string();
            }
            Err(e) => last = format!("spawn {prog}: {e}"),
        }
    }
    let _ = std::fs::remove_file(&report);
    Err(format!(
        "MCJarGuard not found (`mcjarguard` or `python -m mcjarguard`). Last: {last}"
    ))
}
