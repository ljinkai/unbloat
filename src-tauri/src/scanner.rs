use crate::models::{DiskInfo, MatchedPath, Rule, RuleSet, ScanItem, ScanReport};
use glob::glob;
use rayon::prelude::*;
use std::collections::HashSet;
use std::ffi::CString;
use std::fs;
use std::os::unix::fs::MetadataExt;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::time::{Instant, SystemTime, UNIX_EPOCH};

const RULES_JSON: &str = include_str!("../rules/macos_rules.json");

pub fn load_rules() -> Result<RuleSet, String> {
    serde_json::from_str(RULES_JSON).map_err(|e| format!("Failed to parse rules: {}", e))
}

pub fn home_dir() -> PathBuf {
    std::env::var("HOME")
        .map(PathBuf::from)
        .unwrap_or_else(|_| PathBuf::from("/"))
}

pub fn expand_tilde(raw: &str, home: &Path) -> String {
    if let Some(rest) = raw.strip_prefix("~/") {
        home.join(rest).to_string_lossy().to_string()
    } else if raw == "~" {
        home.to_string_lossy().to_string()
    } else {
        raw.to_string()
    }
}

pub fn get_disk_info() -> DiskInfo {
    let c_path = CString::new("/").unwrap();
    let mut stat: libc::statvfs = unsafe { std::mem::zeroed() };
    let ret = unsafe { libc::statvfs(c_path.as_ptr(), &mut stat) };
    if ret != 0 {
        return DiskInfo {
            total_bytes: 0,
            used_bytes: 0,
            free_bytes: 0,
        };
    }
    let frsize = stat.f_frsize as u64;
    let total = (stat.f_blocks as u64).saturating_mul(frsize);
    let free = (stat.f_bavail as u64).saturating_mul(frsize);
    let used = total.saturating_sub(free);
    DiskInfo {
        total_bytes: total,
        used_bytes: used,
        free_bytes: free,
    }
}

pub fn check_full_disk_access(home: &Path) -> bool {
    let probes = [
        home.join("Library/Safari"),
        home.join("Library/Mail"),
        home.join("Library/Messages"),
    ];
    for probe in probes {
        if probe.exists() {
            return fs::read_dir(&probe).is_ok();
        }
    }
    true
}

fn get_running_process_names() -> Vec<String> {
    let output = Command::new("ps").args(["-eo", "comm"]).output();
    match output {
        Ok(out) if out.status.success() => String::from_utf8_lossy(&out.stdout)
            .lines()
            .map(|l| l.trim().to_lowercase())
            .filter(|l| !l.is_empty())
            .collect(),
        _ => Vec::new(),
    }
}

/// Computes physical disk usage (APFS st_blocks * 512, hard-link deduplicated)
/// alongside raw logical byte size.
pub fn scan_path_physical(target: &Path) -> (u64, u64, u64, u64) {
    let mut seen_inodes: HashSet<(u64, u64)> = HashSet::new();
    let mut total_bytes: u64 = 0;
    let mut logical_bytes: u64 = 0;
    let mut file_count: u64 = 0;
    let mut latest_mtime: u64 = 0;
    let mut dir_latest_mtime: u64 = 0;

    let meta = match fs::symlink_metadata(target) {
        Ok(m) => m,
        Err(_) => return (0, 0, 0, 0),
    };

    let mut record = |m: &fs::Metadata| {
        logical_bytes = logical_bytes.saturating_add(m.len());
        file_count = file_count.saturating_add(1);
        let mtime = m.mtime().max(0) as u64;
        if mtime > latest_mtime {
            latest_mtime = mtime;
        }
        let key = (m.dev(), m.ino());
        if !seen_inodes.insert(key) {
            return;
        }
        let phys = m.blocks().saturating_mul(512);
        total_bytes = total_bytes.saturating_add(if phys > 0 { phys } else { m.len() });
    };

    if !meta.is_dir() || meta.file_type().is_symlink() {
        record(&meta);
        return (total_bytes, logical_bytes, file_count, latest_mtime);
    }

    let mut stack = vec![target.to_path_buf()];
    while let Some(dir) = stack.pop() {
        let entries = match fs::read_dir(&dir) {
            Ok(e) => e,
            Err(_) => continue,
        };
        for entry in entries.flatten() {
            let path = entry.path();
            let emeta = match fs::symlink_metadata(&path) {
                Ok(m) => m,
                Err(_) => continue,
            };
            if emeta.file_type().is_symlink() {
                record(&emeta);
            } else if emeta.is_dir() {
                let mtime = emeta.mtime().max(0) as u64;
                if mtime > dir_latest_mtime {
                    dir_latest_mtime = mtime;
                }
                stack.push(path);
            } else {
                record(&emeta);
            }
        }
    }

    (total_bytes, logical_bytes, file_count, latest_mtime.max(dir_latest_mtime))
}

fn evaluate_rule(rule: &Rule, home: &Path, now_secs: u64, running_procs: &[String]) -> Option<ScanItem> {
    let home_str = home.to_string_lossy().to_string();
    let mut candidate_paths: Vec<PathBuf> = Vec::new();
    let mut seen_paths: HashSet<PathBuf> = HashSet::new();

    for raw in &rule.paths {
        let expanded = expand_tilde(raw, home);
        if expanded.contains('*') || expanded.contains('?') || expanded.contains('[') {
            if let Ok(paths) = glob(&expanded) {
                for p in paths.flatten() {
                    if seen_paths.insert(p.clone()) {
                        candidate_paths.push(p);
                    }
                }
            }
        } else {
            let p = PathBuf::from(&expanded);
            if p.exists() && seen_paths.insert(p.clone()) {
                candidate_paths.push(p);
            }
        }
    }

    let mut matched_paths = Vec::new();
    let mut total_bytes: u64 = 0;
    let mut total_logical_bytes: u64 = 0;
    let mut total_files: u64 = 0;
    let mut latest_mtime: u64 = 0;

    for path in candidate_paths {
        let (b, lb, f, mt) = scan_path_physical(&path);
        if b > 0 || f > 0 {
            let abs = path.to_string_lossy().to_string();
            let display = if abs.starts_with(&home_str) {
                abs.replacen(&home_str, "~", 1)
            } else {
                abs.clone()
            };
            matched_paths.push(MatchedPath {
                path: display,
                abs_path: abs,
                bytes: b,
                logical_bytes: lb,
                files: f,
            });
            total_bytes = total_bytes.saturating_add(b);
            total_logical_bytes = total_logical_bytes.saturating_add(lb);
            total_files = total_files.saturating_add(f);
            if mt > latest_mtime {
                latest_mtime = mt;
            }
        }
    }

    if total_bytes == 0 {
        return None;
    }

    matched_paths.sort_by(|a, b| b.bytes.cmp(&a.bytes));

    let days_idle = if latest_mtime > 0 && now_secs > latest_mtime {
        (now_secs - latest_mtime) / 86400
    } else {
        0
    };

    let active_procs: Vec<String> = rule
        .process_names
        .iter()
        .filter(|pname| {
            let needle = pname.to_lowercase();
            running_procs.iter().any(|rp| rp.contains(&needle))
        })
        .cloned()
        .collect();

    Some(ScanItem {
        id: rule.id.clone(),
        name: rule.name.clone(),
        category: rule.category.clone(),
        risk: rule.risk.clone(),
        bytes: total_bytes,
        logical_bytes: total_logical_bytes,
        files: total_files,
        days_idle,
        cleanup_method: rule.cleanup_method.clone(),
        cleanup_command: rule.cleanup_command.clone(),
        running_processes: active_procs,
        summary: rule.summary.clone(),
        impact: rule.impact.clone(),
        matched_paths,
    })
}

pub fn scan_all_rules() -> Result<ScanReport, String> {
    let start = Instant::now();
    let ruleset = load_rules()?;
    let home = home_dir();
    let now_secs = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0);
    let running_procs = get_running_process_names();

    let mut items: Vec<ScanItem> = ruleset
        .rules
        .par_iter()
        .filter_map(|rule| evaluate_rule(rule, &home, now_secs, &running_procs))
        .collect();

    items.sort_by(|a, b| b.bytes.cmp(&a.bytes));

    let disk = get_disk_info();
    let has_fda = check_full_disk_access(&home);
    let elapsed_ms = start.elapsed().as_millis() as u64;

    Ok(ScanReport {
        elapsed_ms,
        disk,
        total_rules: ruleset.rules.len(),
        matched_count: items.len(),
        has_full_disk_access: has_fda,
        items,
    })
}
