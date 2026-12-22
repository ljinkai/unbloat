use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Deserialize)]
pub struct RuleSet {
    #[allow(dead_code)]
    pub version: String,
    pub rules: Vec<Rule>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct Rule {
    pub id: String,
    pub name: String,
    pub category: String,
    pub risk: String, // "safe" | "caution" | "protected"
    pub paths: Vec<String>,
    pub cleanup_method: String, // "trash" | "command" | "manual"
    pub cleanup_command: Option<String>,
    #[serde(default)]
    pub process_names: Vec<String>,
    pub summary: String,
    pub impact: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct MatchedPath {
    pub path: String,
    pub abs_path: String,
    pub bytes: u64,
    pub files: u64,
}

#[derive(Debug, Clone, Serialize)]
pub struct ScanItem {
    pub id: String,
    pub name: String,
    pub category: String,
    pub risk: String,
    pub bytes: u64,
    pub files: u64,
    pub days_idle: u64,
    pub cleanup_method: String,
    pub cleanup_command: Option<String>,
    pub running_processes: Vec<String>,
    pub summary: String,
    pub impact: String,
    pub matched_paths: Vec<MatchedPath>,
}

#[derive(Debug, Clone, Serialize)]
pub struct DiskInfo {
    pub total_bytes: u64,
    pub used_bytes: u64,
    pub free_bytes: u64,
}

#[derive(Debug, Clone, Serialize)]
pub struct ScanReport {
    pub elapsed_ms: u64,
    pub disk: DiskInfo,
    pub total_rules: usize,
    pub matched_count: usize,
    pub has_full_disk_access: bool,
    pub items: Vec<ScanItem>,
}

#[derive(Debug, Clone, Serialize)]
pub struct CleanFailure {
    pub path: String,
    pub error: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct CleanResult {
    pub cleaned_paths: Vec<String>,
    pub failed_paths: Vec<CleanFailure>,
    pub reclaimed_bytes: u64,
}
