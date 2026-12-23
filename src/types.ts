export interface MatchedPath {
  path: string;
  abs_path: string;
  bytes: number;
  logical_bytes: number;
  files: number;
}

export interface ScanItem {
  id: string;
  name: string;
  category: "ai_client" | "ai_model" | "ai_agent" | "dev_cache" | "macos_dev" | string;
  risk: "safe" | "caution" | "protected";
  bytes: number;
  logical_bytes: number;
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

export interface WorkspaceItem {
  id: string;
  kind: "node_modules" | "python_venv" | "rust_target" | "build_cache" | "git_worktree" | string;
  project_name: string;
  path: string;
  abs_path: string;
  bytes: number;
  files: number;
  days_idle: number;
  is_orphan: boolean;
  has_uncommitted: boolean;
}

export interface WorkspaceReport {
  elapsed_ms: number;
  roots: string[];
  total_bytes: number;
  items: WorkspaceItem[];
}

export interface CleanedItemSummary {
  id: string;
  name: string;
  category: ScanItem["category"];
  bytes: number;
  count: number;
}

export interface CleanSummary {
  reclaimedBytes: number;
  cleanedCount: number;
  items: CleanedItemSummary[];
  freeBeforeBytes: number;
  freeAfterBytes: number;
  protectedBytes: number;
  totalDiskBytes: number;
  usedAfterBytes: number;
  timestamp: number;
}

export type ShareCardStyle = "bento" | "radial" | "swiss";
export type ShareCardMode = "scan" | "clean";
export type ShareCardAspect = "landscape" | "portrait";
