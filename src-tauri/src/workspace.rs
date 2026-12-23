use crate::models::{WorkspaceItem, WorkspaceReport};
use crate::scanner::{home_dir, scan_path_physical};
use rayon::prelude::*;
use std::fs;
use std::os::unix::fs::MetadataExt;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::time::{Instant, SystemTime, UNIX_EPOCH};

const MAX_DEPTH: usize = 6;
const MIN_ARTIFACT_BYTES: u64 = 1024 * 1024; // 1 MB

#[derive(Debug)]
struct Candidate {
    kind: &'static str,
    project_name: String,
    project_dir: PathBuf,
    target_path: PathBuf,
    is_orphan: bool,
}

pub fn detect_default_workspace_roots() -> Vec<String> {
    let home = home_dir();
    let names = ["dev", "Developer", "Projects", "projects", "Code", "code", "Workspace", "workspace", "github"];
    let mut found = Vec::new();
    for name in names {
        let p = home.join(name);
        if p.is_dir() {
            found.push(p.to_string_lossy().to_string());
        }
    }
    found
}

pub fn pick_folder_native() -> Result<Option<String>, String> {
    let output = Command::new("osascript")
        .args([
            "-e",
            "POSIX path of (choose folder with prompt \"Select a code workspace folder to scan\")",
        ])
        .output()
        .map_err(|e| format!("Failed to open folder picker: {}", e))?;

    if !output.status.success() {
        // User cancelled the dialog
        return Ok(None);
    }
    let path = String::from_utf8_lossy(&output.stdout).trim().to_string();
    if path.is_empty() {
        Ok(None)
    } else {
        Ok(Some(path.trim_end_matches('/').to_string()))
    }
}

fn is_python_venv(dir: &Path) -> bool {
    dir.join("pyvenv.cfg").is_file() || dir.join("bin/python").exists()
}

fn check_git_worktree(dir: &Path) -> Option<bool> {
    let dot_git = dir.join(".git");
    let meta = fs::symlink_metadata(&dot_git).ok()?;
    if !meta.is_file() {
        return None;
    }
    let content = fs::read_to_string(&dot_git).ok()?;
    let gitdir = content.trim().strip_prefix("gitdir:")?.trim();
    if !gitdir.contains("/worktrees/") {
        return None;
    }
    // Check whether the linked gitdir still exists (if not, it's an orphan worktree)
    let linked = if Path::new(gitdir).is_absolute() {
        PathBuf::from(gitdir)
    } else {
        dir.join(gitdir)
    };
    let is_orphan = !linked.exists();
    Some(is_orphan)
}

fn has_uncommitted_git_changes(dir: &Path) -> bool {
    let output = Command::new("git")
        .args(["-C", &dir.to_string_lossy(), "status", "--porcelain"])
        .output();
    match output {
        Ok(out) if out.status.success() => !out.stdout.is_empty(),
        _ => false,
    }
}

/// Estimates how recently the parent project was touched by checking key files/dirs.
fn project_latest_mtime(project_dir: &Path) -> u64 {
    let mut latest: u64 = 0;
    let check_meta = |p: &Path, acc: &mut u64| {
        if let Ok(m) = fs::symlink_metadata(p) {
            let mt = m.mtime().max(0) as u64;
            if mt > *acc {
                *acc = mt;
            }
        }
    };

    check_meta(project_dir, &mut latest);
    for rel in [".git/HEAD", ".git/index", "package.json", "Cargo.toml", "pyproject.toml", "src"] {
        check_meta(&project_dir.join(rel), &mut latest);
    }

    if let Ok(entries) = fs::read_dir(project_dir) {
        for entry in entries.flatten().take(40) {
            let name = entry.file_name();
            let s = name.to_string_lossy();
            if matches!(s.as_ref(), "node_modules" | ".venv" | "venv" | "target" | ".next" | ".nuxt" | ".turbo" | ".git") {
                continue;
            }
            check_meta(&entry.path(), &mut latest);
        }
    }
    latest
}

fn discover_candidates(root: &Path, out: &mut Vec<Candidate>) {
    let mut stack: Vec<(PathBuf, usize)> = vec![(root.to_path_buf(), 0)];

    while let Some((dir, depth)) = stack.pop() {
        if depth > MAX_DEPTH {
            continue;
        }

        // Check if this directory itself is a Git worktree
        if depth > 0 {
            if let Some(is_orphan) = check_git_worktree(&dir) {
                let project_name = dir
                    .file_name()
                    .map(|n| n.to_string_lossy().to_string())
                    .unwrap_or_else(|| "worktree".to_string());
                out.push(Candidate {
                    kind: "git_worktree",
                    project_name,
                    project_dir: dir.clone(),
                    target_path: dir.clone(),
                    is_orphan,
                });
                // Also allow scanning node_modules inside worktree? No, worktree itself already includes its size.
                continue;
            }
        }

        let entries = match fs::read_dir(&dir) {
            Ok(e) => e,
            Err(_) => continue,
        };

        let has_pkg_json = dir.join("package.json").is_file();
        let has_cargo_toml = dir.join("Cargo.toml").is_file();
        let project_name = dir
            .file_name()
            .map(|n| n.to_string_lossy().to_string())
            .unwrap_or_else(|| dir.to_string_lossy().to_string());

        for entry in entries.flatten() {
            let path = entry.path();
            let Ok(meta) = fs::symlink_metadata(&path) else {
                continue;
            };
            if meta.file_type().is_symlink() || !meta.is_dir() {
                continue;
            }

            let name = entry.file_name();
            let name_str = name.to_string_lossy();

            if name_str == "node_modules" && has_pkg_json {
                out.push(Candidate {
                    kind: "node_modules",
                    project_name: project_name.clone(),
                    project_dir: dir.clone(),
                    target_path: path,
                    is_orphan: false,
                });
                continue;
            }
            if (name_str == ".venv" || name_str == "venv") && is_python_venv(&path) {
                out.push(Candidate {
                    kind: "python_venv",
                    project_name: project_name.clone(),
                    project_dir: dir.clone(),
                    target_path: path,
                    is_orphan: false,
                });
                continue;
            }
            if name_str == "target" && has_cargo_toml {
                out.push(Candidate {
                    kind: "rust_target",
                    project_name: project_name.clone(),
                    project_dir: dir.clone(),
                    target_path: path,
                    is_orphan: false,
                });
                continue;
            }
            if matches!(name_str.as_ref(), ".next" | ".nuxt" | ".turbo") && has_pkg_json {
                out.push(Candidate {
                    kind: "build_cache",
                    project_name: project_name.clone(),
                    project_dir: dir.clone(),
                    target_path: path,
                    is_orphan: false,
                });
                continue;
            }

            // Skip hidden/system/heavy dirs we shouldn't recurse into
            if name_str.starts_with('.')
                || matches!(
                    name_str.as_ref(),
                    "node_modules" | "target" | "dist" | "build" | "Pods" | "Library"
                )
            {
                continue;
            }

            if depth < MAX_DEPTH {
                stack.push((path, depth + 1));
            }
        }
    }
}

pub fn scan_workspaces(roots: Vec<String>) -> Result<WorkspaceReport, String> {
    let start = Instant::now();
    let home = home_dir();
    let home_str = home.to_string_lossy().to_string();
    let now_secs = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0);

    let mut candidates = Vec::new();
    for root_str in &roots {
        let p = PathBuf::from(root_str);
        if p.is_dir() {
            discover_candidates(&p, &mut candidates);
        }
    }

    let mut items: Vec<WorkspaceItem> = candidates
        .into_par_iter()
        .filter_map(|c| {
            let (bytes, _, files, target_mtime) = scan_path_physical(&c.target_path);
            if bytes < MIN_ARTIFACT_BYTES {
                return None;
            }
            let proj_mtime = project_latest_mtime(&c.project_dir).max(target_mtime);
            let days_idle = if proj_mtime > 0 && now_secs > proj_mtime {
                (now_secs - proj_mtime) / 86400
            } else {
                0
            };
            let has_uncommitted = if c.kind == "git_worktree" && !c.is_orphan {
                has_uncommitted_git_changes(&c.target_path)
            } else {
                false
            };

            let abs_path = c.target_path.to_string_lossy().to_string();
            let display_path = if abs_path.starts_with(&home_str) {
                abs_path.replacen(&home_str, "~", 1)
            } else {
                abs_path.clone()
            };

            Some(WorkspaceItem {
                id: abs_path.clone(),
                kind: c.kind.to_string(),
                project_name: c.project_name,
                path: display_path,
                abs_path,
                bytes,
                files,
                days_idle,
                is_orphan: c.is_orphan,
                has_uncommitted,
            })
        })
        .collect();

    items.sort_by(|a, b| b.bytes.cmp(&a.bytes));
    let total_bytes = items.iter().map(|i| i.bytes).sum();

    Ok(WorkspaceReport {
        elapsed_ms: start.elapsed().as_millis() as u64,
        roots,
        total_bytes,
        items,
    })
}
