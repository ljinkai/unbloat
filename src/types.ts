export interface MatchedPath {
  path: string;
  abs_path: string;
  bytes: number;
  files: number;
}

export interface ScanItem {
  id: string;
  name: string;
  category: "ai_client" | "ai_model" | "ai_agent" | "dev_cache" | "macos_dev" | string;
  risk: "safe" | "caution" | "protected";
  bytes: number;
  files: number;
  days_idle: number;
  cleanup_method: "trash" | "command" | "manual";
  cleanup_command: string | null;
  running_processes: string[];
  summary: string;
  impact: string;
  matched_paths: MatchedPath[];
}

export interface DiskInfo {
  total_bytes: number;
  used_bytes: number;
  free_bytes: number;
}

export interface ScanReport {
  elapsed_ms: number;
  disk: DiskInfo;
  total_rules: number;
  matched_count: number;
  has_full_disk_access: boolean;
  items: ScanItem[];
}

export interface CleanFailure {
  path: string;
  error: string;
}

export interface CleanResult {
  cleaned_paths: string[];
  failed_paths: CleanFailure[];
  reclaimed_bytes: number;
}
