use crate::models::{CleanFailure, CleanResult};
use crate::scanner::{expand_tilde, home_dir, load_rules, scan_path_physical};
use std::path::{Path, PathBuf};
use std::process::Command;

fn is_protected_path(target: &Path, home: &Path) -> bool {
    let Ok(ruleset) = load_rules() else {
        return true;
    };
    for rule in ruleset.rules.iter().filter(|r| r.risk == "protected") {
        for raw in &rule.paths {
            let expanded = PathBuf::from(expand_tilde(raw, home));
            if target == expanded || target.starts_with(&expanded) {
                return true;
            }
        }
    }
    false
}

fn validate_safe_target(target: &Path, home: &Path) -> Result<(), String> {
    if !target.exists() {
        return Err("Path does not exist or was already cleaned".to_string());
    }
    if target == home || target == Path::new("/") || target == Path::new("/Users") {
        return Err("Refusing to clean system or home root directory".to_string());
    }
    if !target.starts_with(home) {
        return Err("Safety check: only paths inside the current user home directory are allowed".to_string());
    }
    if is_protected_path(target, home) {
        return Err("Path is in a protected data zone and cannot be auto-trashed".to_string());
    }
    Ok(())
}

pub fn move_paths_to_trash(paths: Vec<String>) -> CleanResult {
    let home = home_dir();
    let mut cleaned_paths = Vec::new();
    let mut failed_paths = Vec::new();
    let mut reclaimed_bytes: u64 = 0;

    for raw in paths {
        let target = PathBuf::from(&raw);
        if let Err(reason) = validate_safe_target(&target, &home) {
            failed_paths.push(CleanFailure {
                path: raw,
                error: reason,
            });
            continue;
        }

        let (bytes, _, _, _) = scan_path_physical(&target);
        match trash::delete(&target) {
            Ok(_) => {
                cleaned_paths.push(raw);
                reclaimed_bytes = reclaimed_bytes.saturating_add(bytes);
            }
            Err(e) => {
                failed_paths.push(CleanFailure {
                    path: raw,
                    error: format!("Failed to move to Trash: {}", e),
                });
            }
        }
    }

    CleanResult {
        cleaned_paths,
        failed_paths,
        reclaimed_bytes,
    }
}

pub fn reveal_in_finder(path: &str) -> Result<(), String> {
    let target = Path::new(path);
    if !target.exists() {
        return Err("Target path does not exist".to_string());
    }
    Command::new("open")
        .args(["-R", path])
        .spawn()
        .map_err(|e| format!("Failed to open Finder: {}", e))?;
    Ok(())
}

pub fn open_full_disk_access_settings() -> Result<(), String> {
    Command::new("open")
        .arg("x-apple.systempreferences:com.apple.preference.security?Privacy_AllFiles")
        .spawn()
        .map_err(|e| format!("Failed to open System Settings: {}", e))?;
    Ok(())
}

pub fn open_command_in_terminal(command: &str) -> Result<(), String> {
    let ruleset = load_rules()?;
    let allowed = ruleset
        .rules
        .iter()
        .filter_map(|r| r.cleanup_command.as_deref())
        .any(|c| c == command);
    if !allowed {
        return Err("Command is not in the built-in rules whitelist".to_string());
    }

    let escaped_display = command.replace('\\', "\\\\").replace('"', "\\\"");
    let shell_script = format!(
        "clear; echo 'Unbloat CLI Cleanup:'; echo '  {}'; echo ''; read -r -p 'Press Enter to run (or Ctrl+C to cancel)... ' _; {}",
        escaped_display, command
    );
    let apple_script_arg = shell_script.replace('\\', "\\\\").replace('"', "\\\"");
    let script = format!(
        "tell application \"Terminal\"\nactivate\ndo script \"{}\"\nend tell",
        apple_script_arg
    );

    Command::new("osascript")
        .args(["-e", &script])
        .spawn()
        .map_err(|e| format!("Failed to open Terminal: {}", e))?;
    Ok(())
}

pub(crate) fn is_allowed_external_url(url: &str) -> bool {
    url == "https://github.com/ljinkai/unbloat"
        || url.starts_with("https://github.com/ljinkai/unbloat/")
        || url == "https://discord.gg/zw2nKwFUX7"
}

pub fn open_external_url(url: &str) -> Result<(), String> {
    if !is_allowed_external_url(url) {
        return Err("URL is not allowed".to_string());
    }
    Command::new("open")
        .arg(url)
        .spawn()
        .map_err(|e| format!("Failed to open URL: {}", e))?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::is_allowed_external_url;

    #[test]
    fn allows_official_github_and_discord_urls() {
        assert!(is_allowed_external_url("https://github.com/ljinkai/unbloat"));
        assert!(is_allowed_external_url(
            "https://github.com/ljinkai/unbloat/issues"
        ));
        assert!(is_allowed_external_url(
            "https://github.com/ljinkai/unbloat/issues/new?template=bug_report.yml"
        ));
        assert!(is_allowed_external_url(
            "https://github.com/ljinkai/unbloat/releases/tag/v0.1.3"
        ));
        assert!(is_allowed_external_url("https://discord.gg/zw2nKwFUX7"));
    }

    #[test]
    fn rejects_unlisted_external_urls() {
        assert!(!is_allowed_external_url(
            "https://github.com/ljinkai/unbloat-evil"
        ));
        assert!(!is_allowed_external_url("https://discord.gg/other"));
        assert!(!is_allowed_external_url(
            "https://discord.gg/zw2nKwFUX7/extra"
        ));
        assert!(!is_allowed_external_url("mailto:test@example.com"));
        assert!(!is_allowed_external_url("https://example.com"));
    }
}
