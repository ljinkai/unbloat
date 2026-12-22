import { useCallback, useEffect, useMemo, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import {
  AlertTriangle,
  CheckCircle2,
  FolderGit2,
  FolderOpen,
  FolderPlus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import type { UiMessages } from "../i18n/types";
import type { CleanResult, WorkspaceItem, WorkspaceReport } from "../types";

const STORAGE_KEY = "unbloat.workspaceRoots";

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  let value = bytes;
  let idx = 0;
  while (value >= 1024 && idx < units.length - 1) {
    value /= 1024;
    idx++;
  }
  return `${idx === 0 ? value : value.toFixed(2)} ${units[idx]}`;
}

function shortenHome(p: string): string {
  return p.replace(/^\/Users\/[^/]+/, "~");
}

interface WorkspaceViewProps {
  t: UiMessages;
  onReveal: (absPath: string) => void;
  onShowToast: (type: "success" | "warn", text: string) => void;
  onAfterClean: () => void;
  onCountChange?: (count: number) => void;
}

export function WorkspaceView({
  t,
  onReveal,
  onShowToast,
  onAfterClean,
  onCountChange,
}: WorkspaceViewProps) {
  const [roots, setRoots] = useState<string[]>([]);
  const [initialized, setInitialized] = useState(false);
  const [report, setReport] = useState<WorkspaceReport | null>(null);
  const [scanning, setScanning] = useState(false);
  const [cleaning, setCleaning] = useState(false);

  const [kindFilter, setKindFilter] = useState<string>("all");
  const [staleOnly, setStaleOnly] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedPaths, setSelectedPaths] = useState<Set<string>>(new Set());
  const [showConfirmModal, setShowConfirmModal] = useState(false);

  const saveRoots = (next: string[]) => {
    setRoots(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const runWorkspaceScan = useCallback(
    async (targetRoots: string[]) => {
      if (targetRoots.length === 0) {
        setReport(null);
        setSelectedPaths(new Set());
        onCountChange?.(0);
        return;
      }
      setScanning(true);
      try {
        const res = await invoke<WorkspaceReport>("scan_workspaces", {
          roots: targetRoots,
        });
        setReport(res);
        onCountChange?.(res.items.length);
        setSelectedPaths((prev) => {
          const valid = new Set(res.items.map((i) => i.abs_path));
          return new Set([...prev].filter((p) => valid.has(p)));
        });
      } catch (err) {
        onShowToast("warn", String(err));
      } finally {
        setScanning(false);
      }
    },
    [onCountChange, onShowToast]
  );

  // Initialize roots from localStorage or auto-detected default dirs (e.g. ~/dev)
  useEffect(() => {
    let active = true;
    async function init() {
      let initial: string[] = [];
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) initial = parsed;
        }
      } catch {
        // ignore
      }
      if (initial.length === 0) {
        try {
          initial = await invoke<string[]>("get_default_workspace_roots");
        } catch {
          initial = [];
        }
      }
      if (!active) return;
      setRoots(initial);
      setInitialized(true);
      if (initial.length > 0) {
        runWorkspaceScan(initial);
      }
    }
    init();
    return () => {
      active = false;
    };
  }, [runWorkspaceScan]);

  const handleAddFolder = async () => {
    try {
      const picked = await invoke<string | null>("pick_workspace_folder");
      if (!picked) return;
      if (roots.includes(picked)) return;
      const next = [...roots, picked];
      saveRoots(next);
      runWorkspaceScan(next);
    } catch (err) {
      onShowToast("warn", String(err));
    }
  };

  const handleRemoveRoot = (target: string) => {
    const next = roots.filter((r) => r !== target);
    saveRoots(next);
    runWorkspaceScan(next);
  };

  const items = report?.items ?? [];

  const filteredItems = useMemo(() => {
    return items.filter((it) => {
      if (kindFilter !== "all" && it.kind !== kindFilter) return false;
      if (staleOnly && it.days_idle < 30 && !it.is_orphan) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        if (
          !it.project_name.toLowerCase().includes(q) &&
          !it.path.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [items, kindFilter, staleOnly, search]);

  const selectedEntries = useMemo(
    () => items.filter((it) => selectedPaths.has(it.abs_path)),
    [items, selectedPaths]
  );

  const selectedBytes = useMemo(
    () => selectedEntries.reduce((s, x) => s + x.bytes, 0),
    [selectedEntries]
  );

  const togglePath = (absPath: string) => {
    setSelectedPaths((prev) => {
      const next = new Set(prev);
      if (next.has(absPath)) next.delete(absPath);
      else next.add(absPath);
      return next;
    });
  };

  const selectAllStale = () => {
    const stale = items
      .filter((it) => (it.days_idle >= 30 || it.is_orphan) && !it.has_uncommitted)
      .map((it) => it.abs_path);
    setSelectedPaths(new Set(stale));
  };

  const handleConfirmClean = async () => {
    const paths = selectedEntries.map((e) => e.abs_path);
    if (paths.length === 0) return;
    setCleaning(true);
    try {
      const res = await invoke<CleanResult>("trash_paths", { paths });
      setShowConfirmModal(false);
      if (res.failed_paths.length > 0) {
        onShowToast(
          "warn",
          t.toastPartial(
            formatBytes(res.reclaimed_bytes),
            res.cleaned_paths.length,
            res.failed_paths.length
          )
        );
      } else {
        onShowToast(
          "success",
          t.toastSuccess(formatBytes(res.reclaimed_bytes), res.cleaned_paths.length)
        );
      }
      await runWorkspaceScan(roots);
      onAfterClean();
    } catch (err) {
      onShowToast("warn", `${t.cleanErrorPrefix}${String(err)}`);
    } finally {
      setCleaning(false);
    }
  };

  const kindBadge = (item: WorkspaceItem) => {
    const styles: Record<string, { label: string; cls: string }> = {
      node_modules: {
        label: t.wsKindNode,
        cls: "bg-emerald-500/12 text-emerald-700 ring-emerald-500/25 dark:text-emerald-300",
      },
      python_venv: {
        label: t.wsKindVenv,
        cls: "bg-sky-500/12 text-sky-700 ring-sky-500/25 dark:text-sky-300",
      },
      rust_target: {
        label: t.wsKindRust,
        cls: "bg-orange-500/12 text-orange-700 ring-orange-500/25 dark:text-orange-300",
      },
      build_cache: {
        label: t.wsKindBuild,
        cls: "bg-neutral-500/12 text-neutral-700 ring-neutral-500/25 dark:text-neutral-300",
      },
      git_worktree: {
        label: t.wsKindWorktree,
        cls: "bg-violet-500/12 text-violet-700 ring-violet-500/25 dark:text-violet-300",
      },
    };
    const cfg = styles[item.kind] ?? styles.build_cache;
    return (
      <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium ring-1 ${cfg.cls}`}>
        {cfg.label}
      </span>
    );
  };

  return (
    <div className="col-span-9 flex min-h-0 flex-col bg-white dark:bg-neutral-950">
      {/* Roots & Actions Header */}
      <div className="shrink-0 space-y-2.5 border-b border-neutral-200 bg-neutral-50/60 px-4 py-3 dark:border-neutral-800/80 dark:bg-neutral-900/30">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {roots.map((r) => (
              <span
                key={r}
                className="inline-flex items-center gap-1 rounded-md border border-neutral-300/80 bg-white px-2 py-1 font-mono text-[11px] text-neutral-700 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200"
              >
                <FolderGit2 className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                {shortenHome(r)}
                <button
                  onClick={() => handleRemoveRoot(r)}
                  className="ml-0.5 cursor-pointer rounded p-0.5 text-neutral-400 hover:bg-neutral-200/70 hover:text-neutral-800 dark:hover:bg-neutral-700 dark:hover:text-neutral-100"
                  title="Remove"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
            <button
              onClick={handleAddFolder}
              className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-dashed border-neutral-300 bg-white px-2.5 py-1 text-[11px] font-medium text-neutral-700 transition hover:border-emerald-500/60 hover:text-emerald-700 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:border-emerald-500/50 dark:hover:text-emerald-300"
            >
              <FolderPlus className="h-3 w-3" />
              {t.wsAddFolder}
            </button>
          </div>

          <div className="flex items-center gap-2">
            {report && (
              <span className="text-xs text-neutral-500 tabular-nums dark:text-neutral-400">
                {t.wsTotalFound(
                  report.items.length,
                  formatBytes(report.total_bytes),
                  (report.elapsed_ms / 1000).toFixed(2)
                )}
              </span>
            )}
            <button
              onClick={() => runWorkspaceScan(roots)}
              disabled={scanning || roots.length === 0}
              className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-neutral-300 bg-white px-2.5 py-1 text-[11px] font-medium text-neutral-700 transition hover:bg-neutral-100 disabled:opacity-40 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200 dark:hover:bg-neutral-700"
            >
              <RefreshCw className={`h-3 w-3 ${scanning ? "animate-spin" : ""}`} />
              {t.wsRescan}
            </button>
          </div>
        </div>

        {/* Filter & Search Toolbar */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[180px] flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-neutral-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.searchPlaceholder}
              className="w-full rounded-lg border border-neutral-200 bg-white py-1.5 pl-8 pr-3 text-xs text-neutral-900 placeholder:text-neutral-400 focus:border-emerald-500/60 focus:outline-none dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-100"
            />
          </div>

          <select
            value={kindFilter}
            onChange={(e) => setKindFilter(e.target.value)}
            className="rounded-lg border border-neutral-200 bg-white px-2.5 py-1.5 text-xs text-neutral-800 focus:outline-none dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-200"
          >
            <option value="all">{t.wsKindAll}</option>
            <option value="node_modules">{t.wsKindNode}</option>
            <option value="python_venv">{t.wsKindVenv}</option>
            <option value="rust_target">{t.wsKindRust}</option>
            <option value="build_cache">{t.wsKindBuild}</option>
            <option value="git_worktree">{t.wsKindWorktree}</option>
          </select>

          <button
            onClick={() => setStaleOnly((v) => !v)}
            className={`cursor-pointer rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
              staleOnly
                ? "border-amber-500/50 bg-amber-500/12 text-amber-700 dark:text-amber-300"
                : "border-neutral-200 bg-white text-neutral-600 hover:bg-neutral-100 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800"
            }`}
          >
            {t.wsStaleOnly}
          </button>

          <button
            onClick={selectAllStale}
            disabled={items.length === 0}
            className="cursor-pointer rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-medium text-emerald-700 transition hover:bg-emerald-500/20 disabled:opacity-40 dark:text-emerald-300"
          >
            {t.wsSelectStale}
          </button>
        </div>
      </div>

      {/* Main List */}
      <div className="min-h-0 flex-1 overflow-y-auto divide-y divide-neutral-200/80 dark:divide-neutral-800/60">
        {!initialized || (scanning && items.length === 0) ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-xs text-neutral-500 dark:text-neutral-400">
            <RefreshCw className="h-5 w-5 animate-spin text-emerald-500" />
            <span>{t.wsScanning}</span>
          </div>
        ) : roots.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 p-8 text-center">
            <FolderGit2 className="h-8 w-8 text-neutral-400" />
            <p className="max-w-md text-xs leading-relaxed text-neutral-500 dark:text-neutral-400">
              {t.wsEmptyRoots}
            </p>
            <button
              onClick={handleAddFolder}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-500 dark:bg-emerald-500 dark:text-neutral-950"
            >
              <FolderPlus className="h-3.5 w-3.5" />
              {t.wsAddFolder}
            </button>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-1.5 p-6 text-xs text-neutral-500">
            <CheckCircle2 className="h-6 w-6 text-emerald-500/60" />
            <span>{t.wsEmptyItems}</span>
          </div>
        ) : (
          filteredItems.map((it) => {
            const checked = selectedPaths.has(it.abs_path);
            return (
              <div
                key={it.id}
                onClick={() => togglePath(it.abs_path)}
                className={`flex cursor-pointer items-center gap-3 px-4 py-3 transition ${
                  checked
                    ? "bg-emerald-500/8 dark:bg-emerald-500/10"
                    : "hover:bg-neutral-50 dark:hover:bg-neutral-900/70"
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => togglePath(it.abs_path)}
                  onClick={(e) => e.stopPropagation()}
                  className="h-4 w-4 shrink-0 cursor-pointer accent-emerald-600 dark:accent-emerald-500"
                />

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                      {it.project_name}
                    </span>
                    {kindBadge(it)}
                    {it.is_orphan && (
                      <span className="rounded bg-rose-500/12 px-1.5 py-0.5 text-[10px] font-medium text-rose-700 ring-1 ring-rose-500/25 dark:text-rose-300">
                        {t.wsOrphanTag}
                      </span>
                    )}
                    {it.has_uncommitted && (
                      <span className="inline-flex items-center gap-1 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-medium text-amber-800 ring-1 ring-amber-500/35 dark:text-amber-300">
                        <AlertTriangle className="h-3 w-3" />
                        {t.wsUncommittedTag}
                      </span>
                    )}
                    {it.days_idle >= 30 ? (
                      <span className="rounded bg-amber-500/12 px-1.5 py-0.5 text-[10px] text-amber-700 ring-1 ring-amber-500/25 dark:text-amber-300">
                        {t.idleDays(it.days_idle)}
                      </span>
                    ) : (
                      <span className="text-[10px] text-neutral-400">
                        {it.days_idle === 0 ? t.wsActiveTag : t.idleDays(it.days_idle)}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-[11px] text-neutral-500">
                    <code className="truncate font-mono">{it.path}</code>
                    <span className="shrink-0 tabular-nums">
                      · {t.filesCount(it.files.toLocaleString())}
                    </span>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2.5">
                  <span className="text-xs font-semibold text-neutral-900 tabular-nums dark:text-neutral-100">
                    {formatBytes(it.bytes)}
                  </span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onReveal(it.abs_path);
                    }}
                    title={t.revealInFinder}
                    className="cursor-pointer rounded-md p-1.5 text-neutral-400 transition hover:bg-neutral-200/70 hover:text-neutral-900 dark:hover:bg-neutral-800 dark:hover:text-neutral-100"
                  >
                    <FolderOpen className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Workspace Bottom Action Strip */}
      <div className="flex shrink-0 items-center justify-between border-t border-neutral-200 bg-neutral-50/95 px-4 py-2.5 dark:border-neutral-800 dark:bg-neutral-900/90">
        <div className="flex items-center gap-3">
          <span className="text-xs text-neutral-500 dark:text-neutral-400">
            {t.selectedSummaryPrefix}{" "}
            <b className="text-neutral-900 tabular-nums dark:text-neutral-100">
              {selectedEntries.length}
            </b>{" "}
            {t.selectedItemsUnit}{" "}
          </span>
          <span className="text-sm font-bold text-emerald-600 tabular-nums dark:text-emerald-400">
            {formatBytes(selectedBytes)}
          </span>
          {selectedEntries.length > 0 && (
            <button
              onClick={() => setSelectedPaths(new Set())}
              className="cursor-pointer text-xs text-neutral-500 underline hover:text-neutral-800 dark:hover:text-neutral-200"
            >
              {t.clearSelection}
            </button>
          )}
        </div>

        <button
          disabled={selectedEntries.length === 0 || cleaning}
          onClick={() => setShowConfirmModal(true)}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-40 dark:bg-emerald-500 dark:text-neutral-950 dark:hover:bg-emerald-400"
        >
          <Trash2 className="h-3.5 w-3.5" />
          {t.trashBtn}
        </button>
      </div>

      {/* Confirm Trash Modal */}
      {showConfirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs dark:bg-black/65">
          <div className="w-full max-w-lg rounded-xl border border-neutral-200 bg-white p-5 shadow-2xl dark:border-neutral-700 dark:bg-neutral-900">
            <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
              {t.modalTitle(selectedEntries.length)}
            </h3>
            <p className="mt-1 text-xs text-neutral-600 dark:text-neutral-400">
              {t.modalDesc(formatBytes(selectedBytes))}
            </p>

            <div className="mt-3 max-h-56 divide-y divide-neutral-200 overflow-y-auto rounded-lg border border-neutral-200 bg-neutral-50 px-3 dark:divide-neutral-800 dark:border-neutral-800 dark:bg-neutral-950/80">
              {selectedEntries.map((entry) => (
                <div key={entry.id} className="flex items-center justify-between gap-2 py-2 text-xs">
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-mono text-[11px] text-neutral-800 dark:text-neutral-200">
                      {entry.path}
                    </div>
                    <div className="truncate text-[10px] text-neutral-500">
                      {entry.project_name}
                    </div>
                  </div>
                  <span className="shrink-0 font-mono text-neutral-500 tabular-nums dark:text-neutral-400">
                    {formatBytes(entry.bytes)}
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-4 flex items-center justify-end gap-2">
              <button
                disabled={cleaning}
                onClick={() => setShowConfirmModal(false)}
                className="cursor-pointer rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs text-neutral-700 hover:bg-neutral-100 disabled:opacity-50 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-700"
              >
                {t.cancel}
              </button>
              <button
                disabled={cleaning}
                onClick={handleConfirmClean}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50 dark:bg-emerald-500 dark:text-neutral-950 dark:hover:bg-emerald-400"
              >
                {cleaning ? (
                  <>
                    <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                    {t.movingToTrash}
                  </>
                ) : (
                  <>
                    <Trash2 className="h-3.5 w-3.5" />
                    {t.confirmTrash}
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
