import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import {
  AlertTriangle,
  ArrowUpCircle,
  Bug,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  FolderGit2,
  FolderOpen,
  Globe,
  HardDrive,
  Lock,
  Monitor,
  Moon,
  PlusCircle,
  RefreshCw,
  Search,
  Share2,
  ShieldAlert,
  Sparkles,
  Sun,
  Terminal,
  Trash2,
} from "lucide-react";
import { ShareModal } from "./components/ShareModal";
import { WorkspaceView } from "./components/WorkspaceView";
import { useTheme } from "./hooks/useTheme";
import { useUpdateChecker } from "./hooks/useUpdateChecker";
import { LOCALE_OPTIONS, localizeItem, useI18n, type Locale } from "./i18n";
import type {
  CleanResult,
  CleanSummary,
  ScanItem,
  ScanReport,
  ShareCardMode,
} from "./types";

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

function RiskBadge({
  risk,
  labels,
}: {
  risk: ScanItem["risk"];
  labels: { safe: string; caution: string; protected: string };
}) {
  if (risk === "safe") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/12 px-2 py-0.5 text-[11px] font-medium text-emerald-700 ring-1 ring-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-400">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400" />
        {labels.safe}
      </span>
    );
  }
  if (risk === "caution") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/12 px-2 py-0.5 text-[11px] font-medium text-amber-700 ring-1 ring-amber-500/30 dark:bg-amber-500/15 dark:text-amber-400">
        <span className="h-1.5 w-1.5 rounded-full bg-amber-500 dark:bg-amber-400" />
        {labels.caution}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/12 px-2 py-0.5 text-[11px] font-medium text-rose-700 ring-1 ring-rose-500/30 dark:bg-rose-500/15 dark:text-rose-400">
      <Lock className="h-3 w-3" />
      {labels.protected}
    </span>
  );
}

export default function App() {
  const { locale, t, setLocale } = useI18n();
  const { theme, cycleTheme } = useTheme();
  const { currentVersion, updateInfo } = useUpdateChecker();

  const [report, setReport] = useState<ScanReport | null>(null);
  const [scanning, setScanning] = useState(false);
  const [cleaning, setCleaning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [activeCategory, setActiveCategory] = useState<string>("all");
  const [workspaceCount, setWorkspaceCount] = useState<number | null>(null);
  const [riskFilter, setRiskFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState<"recommended" | "size" | "idle">("recommended");
  const [search, setSearch] = useState("");
  const [selectedPaths, setSelectedPaths] = useState<Set<string>>(new Set());
  const [activeItemId, setActiveItemId] = useState<string | null>(null);
  const detailRef = useRef<HTMLElement | null>(null);

  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [showUpdateModal, setShowUpdateModal] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [shareInitialMode, setShareInitialMode] = useState<ShareCardMode>("scan");
  const [lastCleanSummary, setLastCleanSummary] = useState<CleanSummary | null>(null);
  const [copiedBrew, setCopiedBrew] = useState(false);
  const [toast, setToast] = useState<{
    type: "success" | "warn";
    text: string;
    action?: { label: string; onClick: () => void };
  } | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const [copiedCmd, setCopiedCmd] = useState(false);

  const categories = useMemo(
    () => [
      { id: "all", label: t.catAll },
      { id: "ai_client", label: t.catAiClient },
      { id: "ai_model", label: t.catAiModel },
      { id: "dev_cache", label: t.catDevCache },
      { id: "macos_dev", label: t.catMacosDev },
      { id: "protected_view", label: t.catProtected },
    ],
    [t]
  );

  const riskLabels = useMemo(
    () => ({
      safe: t.riskSafe,
      caution: t.riskCaution,
      protected: t.riskProtected,
    }),
    [t]
  );

  const runScan = useCallback(async (autoSelectSafe = false) => {
    setScanning(true);
    setError(null);
    try {
      const data = await invoke<ScanReport>("scan_storage");
      setReport(data);
      if (autoSelectSafe) {
        const safePaths = data.items
          .filter((it) => it.risk === "safe" && it.cleanup_method === "trash")
          .flatMap((it) => it.matched_paths.map((p) => p.abs_path));
        setSelectedPaths(new Set(safePaths));
      } else {
        setSelectedPaths((prev) => {
          const valid = new Set(
            data.items.flatMap((it) => it.matched_paths.map((p) => p.abs_path))
          );
          return new Set([...prev].filter((p) => valid.has(p)));
        });
      }
      if (data.items.length > 0) {
        const riskRank = (r: ScanItem["risk"]) => (r === "safe" ? 0 : r === "caution" ? 1 : 2);
        const topRecommended = [...data.items].sort(
          (a, b) => riskRank(a.risk) - riskRank(b.risk) || b.bytes - a.bytes
        )[0];
        setActiveItemId((curr) =>
          curr && data.items.some((i) => i.id === curr) ? curr : topRecommended.id
        );
      } else {
        setActiveItemId(null);
      }
    } catch (err) {
      setError(String(err));
    } finally {
      setScanning(false);
    }
  }, []);

  useEffect(() => {
    runScan(true);
  }, [runScan]);

  const showToast = useCallback(
    (
      type: "success" | "warn",
      text: string,
      action?: { label: string; onClick: () => void }
    ) => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      setToast({ type, text, action });
      toastTimerRef.current = window.setTimeout(
        () => {
          setToast(null);
          toastTimerRef.current = null;
        },
        action ? 8000 : 5000
      );
    },
    []
  );

  const items = report?.items ?? [];

  const filteredItems = useMemo(() => {
    const riskRank = (r: ScanItem["risk"]) => (r === "safe" ? 0 : r === "caution" ? 1 : 2);
    const list = items.filter((it) => {
      if (activeCategory === "protected_view") {
        if (it.risk !== "protected") return false;
      } else if (activeCategory !== "all" && it.category !== activeCategory) {
        return false;
      }
      if (riskFilter !== "all" && it.risk !== riskFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const loc = localizeItem(it, locale);
        const hitName =
          it.name.toLowerCase().includes(q) || loc.name.toLowerCase().includes(q);
        const hitPath = it.matched_paths.some((p) => p.path.toLowerCase().includes(q));
        if (!hitName && !hitPath) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === "size") return b.bytes - a.bytes;
      if (sortBy === "idle") return b.days_idle - a.days_idle || b.bytes - a.bytes;
      return riskRank(a.risk) - riskRank(b.risk) || b.bytes - a.bytes;
    });
  }, [items, activeCategory, riskFilter, search, sortBy, locale]);

  const showGroupHeaders =
    sortBy === "recommended" && riskFilter === "all" && activeCategory !== "protected_view";

  const groupedSections = useMemo(() => {
    const meta: { risk: ScanItem["risk"]; title: string; dotClass: string }[] = [
      { risk: "safe", title: t.groupSafe, dotClass: "bg-emerald-500 dark:bg-emerald-400" },
      { risk: "caution", title: t.groupCaution, dotClass: "bg-amber-500 dark:bg-amber-400" },
      { risk: "protected", title: t.groupProtected, dotClass: "bg-rose-500 dark:bg-rose-400" },
    ];
    return meta
      .map((m) => {
        const groupItems = filteredItems.filter((it) => it.risk === m.risk);
        const total = groupItems.reduce((s, x) => s + x.bytes, 0);
        return { ...m, items: groupItems, total };
      })
      .filter((g) => g.items.length > 0);
  }, [filteredItems, t]);

  const activeItem = useMemo(
    () => items.find((i) => i.id === activeItemId) ?? filteredItems[0] ?? null,
    [items, activeItemId, filteredItems]
  );

  useEffect(() => {
    detailRef.current?.scrollTo({ top: 0 });
  }, [activeItem?.id]);

  const selectedPathEntries = useMemo(() => {
    const entries: { item: ScanItem; path: string; absPath: string; bytes: number }[] = [];
    for (const it of items) {
      if (it.risk === "protected" || it.cleanup_method !== "trash") continue;
      for (const mp of it.matched_paths) {
        if (selectedPaths.has(mp.abs_path)) {
          entries.push({ item: it, path: mp.path, absPath: mp.abs_path, bytes: mp.bytes });
        }
      }
    }
    return entries;
  }, [items, selectedPaths]);

  const selectedBytes = useMemo(
    () => selectedPathEntries.reduce((sum, e) => sum + e.bytes, 0),
    [selectedPathEntries]
  );

  const stats = useMemo(() => {
    const safe = items.filter((i) => i.risk === "safe").reduce((s, i) => s + i.bytes, 0);
    const caution = items.filter((i) => i.risk === "caution").reduce((s, i) => s + i.bytes, 0);
    const prot = items.filter((i) => i.risk === "protected").reduce((s, i) => s + i.bytes, 0);
    const coldItems = items.filter((i) => i.days_idle >= 30);
    const coldBytes = coldItems.reduce((s, i) => s + i.bytes, 0);
    return { safe, caution, prot, coldCount: coldItems.length, coldBytes };
  }, [items]);

  const toggleSelectItem = (item: ScanItem) => {
    if (item.risk === "protected" || item.cleanup_method !== "trash") return;
    const itemPaths = item.matched_paths.map((p) => p.abs_path);
    setSelectedPaths((prev) => {
      const next = new Set(prev);
      const allSelected = itemPaths.length > 0 && itemPaths.every((p) => next.has(p));
      if (allSelected) {
        itemPaths.forEach((p) => next.delete(p));
      } else {
        itemPaths.forEach((p) => next.add(p));
      }
      return next;
    });
  };

  const toggleSelectPath = (item: ScanItem, absPath: string) => {
    if (item.risk === "protected" || item.cleanup_method !== "trash") return;
    setSelectedPaths((prev) => {
      const next = new Set(prev);
      if (next.has(absPath)) next.delete(absPath);
      else next.add(absPath);
      return next;
    });
  };

  const selectAllSafe = () => {
    const paths = items
      .filter((i) => i.risk === "safe" && i.cleanup_method === "trash")
      .flatMap((i) => i.matched_paths.map((p) => p.abs_path));
    setSelectedPaths(new Set(paths));
  };

  const clearSelection = () => setSelectedPaths(new Set());

  const handleConfirmClean = async () => {
    const targetPaths = selectedPathEntries.map((e) => e.absPath);
    if (targetPaths.length === 0) return;

    setCleaning(true);
    try {
      const res = await invoke<CleanResult>("trash_paths", { paths: targetPaths });
      setShowConfirmModal(false);

      let shareAction: { label: string; onClick: () => void } | undefined;
      if (res.reclaimed_bytes > 0) {
        const cleanedSet = new Set(res.cleaned_paths);
        const itemMap = new Map<
          string,
          { id: string; name: string; category: ScanItem["category"]; bytes: number; count: number }
        >();
        for (const entry of selectedPathEntries) {
          if (!cleanedSet.has(entry.absPath)) continue;
          const existing = itemMap.get(entry.item.id);
          if (existing) {
            existing.bytes += entry.bytes;
            existing.count += 1;
          } else {
            itemMap.set(entry.item.id, {
              id: entry.item.id,
              name: entry.item.name,
              category: entry.item.category,
              bytes: entry.bytes,
              count: 1,
            });
          }
        }
        const freeBefore = report?.disk.free_bytes ?? 0;
        const totalDisk = report?.disk.total_bytes ?? 0;
        const usedBefore = report?.disk.used_bytes ?? 0;
        setLastCleanSummary({
          reclaimedBytes: res.reclaimed_bytes,
          cleanedCount: res.cleaned_paths.length,
          items: [...itemMap.values()],
          freeBeforeBytes: freeBefore,
          freeAfterBytes: freeBefore + res.reclaimed_bytes,
          protectedBytes: stats.prot,
          totalDiskBytes: totalDisk,
          usedAfterBytes: Math.max(0, usedBefore - res.reclaimed_bytes),
          timestamp: Date.now(),
        });
        shareAction = {
          label: t.shareToastCta,
          onClick: () => {
            setToast(null);
            setShareInitialMode("clean");
            setShowShareModal(true);
          },
        };
      }

      if (res.failed_paths.length > 0) {
        showToast(
          "warn",
          t.toastPartial(
            formatBytes(res.reclaimed_bytes),
            res.cleaned_paths.length,
            res.failed_paths.length
          ),
          shareAction
        );
      } else {
        showToast(
          "success",
          t.toastSuccess(formatBytes(res.reclaimed_bytes), res.cleaned_paths.length),
          shareAction
        );
      }
      await runScan(false);
    } catch (err) {
      setError(`${t.cleanErrorPrefix}${String(err)}`);
    } finally {
      setCleaning(false);
    }
  };

  const handleOpenInTerminal = async (command: string) => {
    try {
      await invoke("open_in_terminal", { command });
    } catch (err) {
      showToast("warn", String(err));
    }
  };

  const handleOpenUrl = async (url: string) => {
    try {
      await invoke("open_external_url", { url });
    } catch (err) {
      showToast("warn", String(err));
    }
  };

  const handleReveal = async (absPath: string) => {
    try {
      await invoke("reveal_in_finder", { path: absPath });
    } catch (err) {
      showToast("warn", String(err));
    }
  };

  const handleOpenFDA = async () => {
    try {
      await invoke("open_full_disk_access");
    } catch (err) {
      showToast("warn", String(err));
    }
  };

  const handleCopyCommand = (cmd: string) => {
    navigator.clipboard?.writeText(cmd);
    setCopiedCmd(true);
    setTimeout(() => setCopiedCmd(false), 1500);
  };

  const handleCopyBrewUpgrade = () => {
    navigator.clipboard?.writeText("brew upgrade --cask unbloat");
    setCopiedBrew(true);
    setTimeout(() => setCopiedBrew(false), 1500);
  };

  const disk = report?.disk;
  const totalBytes = disk?.total_bytes || 1;
  const usedBytes = disk?.used_bytes || 0;
  const freeBytes = disk?.free_bytes || 0;
  const usedPct = Math.min(100, Math.round((usedBytes / totalBytes) * 100));
  const reclaimableTotal = stats.safe + stats.caution;

  const sysPct = Math.max(0, ((usedBytes - reclaimableTotal - stats.prot) / totalBytes) * 100);
  const protPct = (stats.prot / totalBytes) * 100;
  const selPct = (selectedBytes / totalBytes) * 100;
  const remPct = Math.max(0, ((reclaimableTotal - selectedBytes) / totalBytes) * 100);

  const renderItemRow = (it: ScanItem) => {
    const loc = localizeItem(it, locale);
    const totalPaths = it.matched_paths.length;
    const selectedCount = it.matched_paths.filter((p) => selectedPaths.has(p.abs_path)).length;
    const isAllSelected = totalPaths > 0 && selectedCount === totalPaths;
    const isPartiallySelected = selectedCount > 0 && selectedCount < totalPaths;
    const isActive = activeItem?.id === it.id;
    const canTrash = it.risk !== "protected" && it.cleanup_method === "trash";
    return (
      <div
        key={it.id}
        onClick={() => setActiveItemId(it.id)}
        className={`flex cursor-pointer items-start gap-3 px-3.5 py-3 transition ${
          isActive
            ? "bg-emerald-500/10 dark:bg-neutral-800/75"
            : "hover:bg-neutral-100/80 dark:hover:bg-neutral-900/80"
        }`}
      >
        <input
          type="checkbox"
          checked={isAllSelected}
          ref={(el) => {
            if (el) el.indeterminate = isPartiallySelected;
          }}
          disabled={!canTrash}
          onChange={() => toggleSelectItem(it)}
          onClick={(e) => e.stopPropagation()}
          className="mt-1 h-4 w-4 shrink-0 cursor-pointer accent-emerald-600 disabled:cursor-not-allowed disabled:opacity-30 dark:accent-emerald-500"
        />
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex items-start justify-between gap-2">
            <span className="truncate text-xs font-medium text-neutral-900 dark:text-neutral-100">
              {loc.name}
            </span>
            <span className="shrink-0 text-xs font-semibold text-neutral-900 tabular-nums dark:text-neutral-100">
              {formatBytes(it.bytes)}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <RiskBadge risk={it.risk} labels={riskLabels} />
            {isPartiallySelected && (
              <span className="rounded bg-emerald-500/12 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700 ring-1 ring-emerald-500/25 dark:text-emerald-300">
                {t.partialSelected(selectedCount, totalPaths)}
              </span>
            )}
            {it.days_idle >= 30 && (
              <span className="rounded bg-amber-500/12 px-1.5 py-0.5 text-[10px] text-amber-700 ring-1 ring-amber-500/25 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/20">
                {t.idleDays(it.days_idle)}
              </span>
            )}
            {it.running_processes.length > 0 && (
              <span className="rounded bg-sky-500/12 px-1.5 py-0.5 text-[10px] text-sky-700 ring-1 ring-sky-500/25 dark:bg-sky-500/10 dark:text-sky-300 dark:ring-sky-500/20">
                {t.runningTag}
              </span>
            )}
            <span className="text-[11px] text-neutral-500 tabular-nums">
              {t.filesCount(it.files.toLocaleString())}
            </span>
          </div>
        </div>
      </div>
    );
  };

  const usedBarClass =
    usedPct >= 85
      ? "bg-gradient-to-r from-rose-500 to-orange-500 dark:from-rose-500 dark:to-orange-400"
      : usedPct >= 70
      ? "bg-gradient-to-r from-amber-500 to-orange-500 dark:from-amber-400 dark:to-orange-400"
      : "bg-gradient-to-r from-sky-500 to-blue-500 dark:from-sky-400 dark:to-blue-500";

  const usedBadgeClass =
    usedPct >= 85
      ? "bg-rose-500/12 text-rose-700 ring-1 ring-rose-500/25 dark:bg-rose-500/15 dark:text-rose-300"
      : usedPct >= 70
      ? "bg-amber-500/12 text-amber-700 ring-1 ring-amber-500/25 dark:bg-amber-500/15 dark:text-amber-300"
      : "bg-neutral-100 text-neutral-500 dark:bg-neutral-800 dark:text-neutral-400";

  const activeLocalized = activeItem ? localizeItem(activeItem, locale) : null;
  const themeTitle =
    theme === "system" ? "Theme: System" : theme === "light" ? "Theme: Light" : "Theme: Dark";

  return (
    <div className="flex h-screen flex-col bg-white text-neutral-900 dark:bg-neutral-950 dark:text-neutral-100">
      {/* macOS Overlay Titlebar */}
      <header
        data-tauri-drag-region
        className="flex h-11 shrink-0 items-center justify-between border-b border-neutral-200 bg-neutral-50/90 pl-20 pr-4 backdrop-blur dark:border-neutral-800/80 dark:bg-neutral-900/70"
      >
        <div className="pointer-events-none flex items-center gap-2.5">
          <div className="flex h-6 w-6 items-center justify-center rounded-md bg-emerald-500/15 text-emerald-600 ring-1 ring-emerald-500/30 dark:bg-emerald-500/20 dark:text-emerald-400">
            <Sparkles className="h-3.5 w-3.5" />
          </div>
          <span className="text-sm font-semibold tracking-tight">Unbloat</span>
          <span className="rounded bg-neutral-200/80 px-1.5 py-0.5 font-mono text-[10px] font-medium text-neutral-600 tabular-nums dark:bg-neutral-800 dark:text-neutral-400">
            v{currentVersion}
          </span>
        </div>

        <div data-tauri-drag-region className="flex items-center gap-2">
          {report && (
            <span className="pointer-events-none mr-1 text-xs text-neutral-500 tabular-nums dark:text-neutral-400">
              {t.scanStats((report.elapsed_ms / 1000).toFixed(2), report.matched_count, report.total_rules)}
            </span>
          )}
          {updateInfo && (
            <button
              onClick={() => setShowUpdateModal(true)}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/12 px-2 py-0.5 text-[11px] font-medium text-emerald-700 transition hover:bg-emerald-500/20 dark:text-emerald-300"
            >
              <ArrowUpCircle className="h-3 w-3 shrink-0" />
              {t.updateAvailable(updateInfo.version)}
            </button>
          )}
          {report && !report.has_full_disk_access && (
            <button
              onClick={handleOpenFDA}
              title={t.fdaWarning}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-700 transition hover:bg-amber-500/20 dark:text-amber-300"
            >
              <ShieldAlert className="h-3 w-3 shrink-0" />
              {t.fdaShort}
            </button>
          )}
          <button
            onClick={cycleTheme}
            title={themeTitle}
            aria-label={themeTitle}
            className="inline-flex cursor-pointer items-center justify-center rounded-md border border-neutral-300/80 bg-white p-1.5 text-neutral-600 transition hover:bg-neutral-100 hover:text-neutral-900 dark:border-neutral-700/80 dark:bg-neutral-800/80 dark:text-neutral-300 dark:hover:bg-neutral-700 dark:hover:text-neutral-100"
          >
            {theme === "system" ? (
              <Monitor className="h-3.5 w-3.5" />
            ) : theme === "light" ? (
              <Sun className="h-3.5 w-3.5" />
            ) : (
              <Moon className="h-3.5 w-3.5" />
            )}
          </button>
          <label className="inline-flex items-center gap-1 rounded-md border border-neutral-300/80 bg-white px-2 py-1 text-[11px] font-medium text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700/80 dark:bg-neutral-800/80 dark:text-neutral-300 dark:hover:bg-neutral-700">
            <Globe className="h-3 w-3 shrink-0 text-neutral-500 dark:text-neutral-400" />
            <select
              value={locale}
              onChange={(e) => setLocale(e.target.value as Locale)}
              aria-label="Language"
              className="cursor-pointer bg-transparent text-[11px] font-medium text-neutral-800 focus:outline-none dark:text-neutral-200"
            >
              {LOCALE_OPTIONS.map((opt) => (
                <option
                  key={opt.code}
                  value={opt.code}
                  className="bg-white text-neutral-900 dark:bg-neutral-900 dark:text-neutral-100"
                >
                  {opt.label}
                </option>
              ))}
            </select>
          </label>
          {report && (
            <button
              onClick={() => {
                setShareInitialMode("scan");
                setShowShareModal(true);
              }}
              disabled={scanning}
              title={t.shareModalTitle}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-neutral-300 bg-white px-2.5 py-1 text-xs font-medium text-neutral-800 transition hover:bg-neutral-100 disabled:opacity-50 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200 dark:hover:bg-neutral-700"
            >
              <Share2 className="h-3.5 w-3.5" />
              {t.shareBtn}
            </button>
          )}
          <button
            onClick={() => runScan(false)}
            disabled={scanning}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-neutral-300 bg-white px-2.5 py-1 text-xs font-medium text-neutral-800 transition hover:bg-neutral-100 disabled:opacity-50 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200 dark:hover:bg-neutral-700"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${scanning ? "animate-spin" : ""}`} />
            {scanning ? t.scanningBtn : t.rescanBtn}
          </button>
        </div>
      </header>

      {/* Disk Overview Card (macOS Storage style) */}
      <section className="shrink-0 border-b border-neutral-200/90 bg-neutral-50/70 px-4 py-3 dark:border-neutral-800/80 dark:bg-neutral-900/35">
        <div className="rounded-xl border border-neutral-200/90 bg-white p-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] dark:border-neutral-800 dark:bg-neutral-900/80">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-neutral-100 text-neutral-600 ring-1 ring-neutral-200/80 dark:bg-neutral-800 dark:text-neutral-300 dark:ring-neutral-700/80">
                <HardDrive className="h-4 w-4" />
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-sm font-semibold tracking-tight text-neutral-900 dark:text-neutral-100">
                  Macintosh HD
                </span>
                <span
                  className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${usedBadgeClass}`}
                >
                  APFS · {usedPct}%
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
              <span className="text-neutral-500 dark:text-neutral-400">
                {t.diskUsed}{" "}
                <b className="font-semibold text-neutral-800 dark:text-neutral-200">
                  {formatBytes(usedBytes)}
                </b>{" "}
                / {formatBytes(totalBytes)}
              </span>
              <span className="text-neutral-300 dark:text-neutral-700">·</span>
              <span className="text-neutral-500 dark:text-neutral-400">
                {t.diskFree}{" "}
                <b className="font-semibold text-neutral-900 dark:text-neutral-100">
                  {formatBytes(freeBytes)}
                </b>
              </span>
              {selectedBytes > 0 && (
                <span className="inline-flex items-center rounded-full bg-emerald-500/12 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-500/25 dark:bg-emerald-500/15 dark:text-emerald-300">
                  {t.diskAfter(formatBytes(freeBytes + selectedBytes))}
                </span>
              )}
            </div>
          </div>

          {/* Segmented macOS Storage Bar */}
          <div className="mt-3 flex h-3 w-full items-center gap-[2px] overflow-hidden rounded-full bg-neutral-200/85 p-[2px] shadow-inner dark:bg-neutral-800/90">
            {sysPct > 0.2 && (
              <div
                className={`h-full rounded-l-full rounded-r-[2px] transition-all duration-300 ${usedBarClass}`}
                style={{ width: `${sysPct.toFixed(2)}%` }}
              />
            )}
            {protPct > 0.15 && (
              <div
                className="h-full rounded-[2px] bg-violet-500/90 transition-all duration-300 dark:bg-violet-400/90"
                style={{ width: `${protPct.toFixed(2)}%` }}
              />
            )}
            {selPct > 0.15 && (
              <div
                className="h-full rounded-[2px] bg-emerald-500 transition-all duration-300 dark:bg-emerald-400"
                style={{ width: `${selPct.toFixed(2)}%` }}
              />
            )}
            {remPct > 0.15 && (
              <div
                className="h-full rounded-[2px] bg-amber-400 transition-all duration-300 dark:bg-amber-400/90"
                style={{ width: `${remPct.toFixed(2)}%` }}
              />
            )}
          </div>

          {/* Interactive Legend KPI Cards */}
          <div className="mt-3 grid grid-cols-4 gap-2">
            <button
              onClick={() => {
                setActiveCategory("all");
                setRiskFilter((prev) => (prev === "safe" ? "all" : "safe"));
              }}
              className={`cursor-pointer rounded-lg border px-3 py-2 text-left transition ${
                riskFilter === "safe"
                  ? "border-emerald-500/50 bg-emerald-500/8 ring-1 ring-emerald-500/30"
                  : "border-neutral-200/80 bg-neutral-50/70 hover:bg-neutral-100/80 dark:border-neutral-800 dark:bg-neutral-950/50 dark:hover:bg-neutral-800/60"
              }`}
            >
              <div className="flex items-center gap-1.5 text-[11px] text-neutral-500 dark:text-neutral-400">
                <span className="h-2 w-2 rounded-full bg-emerald-500 dark:bg-emerald-400" />
                {t.kpiSafe}
              </div>
              <div className="mt-0.5 text-sm font-semibold text-emerald-600 tabular-nums dark:text-emerald-400">
                {formatBytes(stats.safe)}
              </div>
            </button>

            <button
              onClick={() => {
                setActiveCategory("all");
                setRiskFilter((prev) => (prev === "caution" ? "all" : "caution"));
              }}
              className={`cursor-pointer rounded-lg border px-3 py-2 text-left transition ${
                riskFilter === "caution"
                  ? "border-amber-500/50 bg-amber-500/8 ring-1 ring-amber-500/30"
                  : "border-neutral-200/80 bg-neutral-50/70 hover:bg-neutral-100/80 dark:border-neutral-800 dark:bg-neutral-950/50 dark:hover:bg-neutral-800/60"
              }`}
            >
              <div className="flex items-center gap-1.5 text-[11px] text-neutral-500 dark:text-neutral-400">
                <span className="h-2 w-2 rounded-full bg-amber-400" />
                {t.kpiCaution}
              </div>
              <div className="mt-0.5 text-sm font-semibold text-amber-600 tabular-nums dark:text-amber-400">
                {formatBytes(stats.caution)}
              </div>
            </button>

            <button
              onClick={() => {
                setActiveCategory("all");
                setRiskFilter((prev) => (prev === "protected" ? "all" : "protected"));
              }}
              className={`cursor-pointer rounded-lg border px-3 py-2 text-left transition ${
                riskFilter === "protected"
                  ? "border-rose-500/50 bg-rose-500/8 ring-1 ring-rose-500/30"
                  : "border-neutral-200/80 bg-neutral-50/70 hover:bg-neutral-100/80 dark:border-neutral-800 dark:bg-neutral-950/50 dark:hover:bg-neutral-800/60"
              }`}
            >
              <div className="flex items-center gap-1.5 text-[11px] text-neutral-500 dark:text-neutral-400">
                <span className="h-2 w-2 rounded-full bg-violet-500 dark:bg-violet-400" />
                {t.kpiProtected}
              </div>
              <div className="mt-0.5 text-sm font-semibold text-violet-600 tabular-nums dark:text-violet-400">
                {formatBytes(stats.prot)}
              </div>
            </button>

            <button
              onClick={() => {
                setActiveCategory("all");
                setRiskFilter("all");
                setSortBy((prev) => (prev === "idle" ? "recommended" : "idle"));
              }}
              className={`cursor-pointer rounded-lg border px-3 py-2 text-left transition ${
                sortBy === "idle"
                  ? "border-neutral-400/70 bg-neutral-200/50 ring-1 ring-neutral-400/40 dark:border-neutral-600 dark:bg-neutral-800/80"
                  : "border-neutral-200/80 bg-neutral-50/70 hover:bg-neutral-100/80 dark:border-neutral-800 dark:bg-neutral-950/50 dark:hover:bg-neutral-800/60"
              }`}
            >
              <div className="flex items-center gap-1.5 text-[11px] text-neutral-500 dark:text-neutral-400">
                <span className="h-2 w-2 rounded-full bg-neutral-400 dark:bg-neutral-500" />
                {t.kpiCold}
              </div>
              <div className="mt-0.5 text-sm font-semibold text-neutral-800 tabular-nums dark:text-neutral-200">
                {formatBytes(stats.coldBytes)}
                <span className="ml-1 text-xs font-normal text-neutral-500 dark:text-neutral-400">
                  {t.itemCountUnit(stats.coldCount)}
                </span>
              </div>
            </button>
          </div>
        </div>
      </section>

      {/* Main 3-Column Body */}
      <div className="grid min-h-0 flex-1 grid-cols-12">
        {/* Left Sidebar */}
        <aside className="col-span-3 flex flex-col justify-between border-r border-neutral-200 bg-neutral-50/70 p-3 dark:border-neutral-800/80 dark:bg-neutral-900/30">
          <nav className="space-y-1">
            {categories.map((cat) => {
              const count = items.filter((it) =>
                cat.id === "all"
                  ? true
                  : cat.id === "protected_view"
                  ? it.risk === "protected"
                  : it.category === cat.id
              ).length;
              const isActive = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  onClick={() => setActiveCategory(cat.id)}
                  className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-xs font-medium transition ${
                    isActive
                      ? "bg-emerald-500/15 text-emerald-700 ring-1 ring-emerald-500/30 dark:text-emerald-300"
                      : "text-neutral-700 hover:bg-neutral-200/60 dark:text-neutral-300 dark:hover:bg-neutral-800/70"
                  }`}
                >
                  <span>{cat.label}</span>
                  <span className="tabular-nums text-neutral-500 dark:text-neutral-400">{count}</span>
                </button>
              );
            })}

            <div className="my-2 border-t border-neutral-200/80 dark:border-neutral-800/80" />
            <button
              onClick={() => setActiveCategory("workspaces")}
              className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-xs font-medium transition ${
                activeCategory === "workspaces"
                  ? "bg-emerald-500/15 text-emerald-700 ring-1 ring-emerald-500/30 dark:text-emerald-300"
                  : "text-neutral-700 hover:bg-neutral-200/60 dark:text-neutral-300 dark:hover:bg-neutral-800/70"
              }`}
            >
              <span className="inline-flex items-center gap-1.5">
                <FolderGit2 className="h-3.5 w-3.5" />
                {t.navWorkspace}
              </span>
              {workspaceCount !== null && (
                <span className="tabular-nums text-neutral-500 dark:text-neutral-400">
                  {workspaceCount}
                </span>
              )}
            </button>
          </nav>

          <div className="space-y-2 border-t border-neutral-200 pt-3 dark:border-neutral-800">
            <button
              onClick={selectAllSafe}
              className="w-full cursor-pointer rounded-lg border border-neutral-300 bg-white px-3 py-2 text-left text-xs font-medium text-neutral-800 transition hover:bg-neutral-100 dark:border-neutral-700/80 dark:bg-neutral-800/80 dark:text-neutral-200 dark:hover:bg-neutral-700"
            >
              {t.selectAllSafe}
            </button>
            <button
              onClick={clearSelection}
              className="w-full cursor-pointer rounded-lg border border-neutral-200 bg-neutral-100/80 px-3 py-2 text-left text-xs text-neutral-600 transition hover:bg-neutral-200/70 hover:text-neutral-900 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-neutral-200"
            >
              {t.clearSelection}
            </button>

            <div className="grid grid-cols-2 gap-1 pt-2 text-[11px] text-neutral-500 dark:text-neutral-400">
              <button
                onClick={() =>
                  handleOpenUrl(
                    "https://github.com/ljinkai/unbloat/issues/new?template=bug_report.yml"
                  )
                }
                className="inline-flex min-w-0 cursor-pointer items-center gap-1.5 rounded px-1.5 py-1 transition hover:bg-neutral-200/60 hover:text-neutral-900 dark:hover:bg-neutral-800 dark:hover:text-neutral-100"
              >
                <Bug className="h-3 w-3 shrink-0" />
                <span className="truncate">{t.feedbackBug}</span>
              </button>
              <button
                onClick={() =>
                  handleOpenUrl(
                    "https://github.com/ljinkai/unbloat/issues/new?template=rule_request.yml"
                  )
                }
                className="inline-flex min-w-0 cursor-pointer items-center gap-1.5 rounded px-1.5 py-1 transition hover:bg-neutral-200/60 hover:text-neutral-900 dark:hover:bg-neutral-800 dark:hover:text-neutral-100"
              >
                <PlusCircle className="h-3 w-3 shrink-0" />
                <span className="truncate">{t.feedbackRule}</span>
              </button>
              <button
                onClick={() => handleOpenUrl("https://discord.gg/zw2nKwFUX7")}
                title={t.feedbackDiscordTitle}
                className="inline-flex min-w-0 cursor-pointer items-center gap-1.5 rounded px-1.5 py-1 transition hover:bg-neutral-200/60 hover:text-neutral-900 dark:hover:bg-neutral-800 dark:hover:text-neutral-100"
              >
                <svg
                  className="h-3 w-3 shrink-0"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d="M20.317 4.37a19.79 19.79 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994.021-.041.001-.09-.041-.106a13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.028ZM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418Zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418Z" />
                </svg>
                <span className="truncate">{t.feedbackDiscord}</span>
              </button>
              <button
                onClick={() => handleOpenUrl("https://github.com/ljinkai/unbloat")}
                className="inline-flex min-w-0 cursor-pointer items-center gap-1.5 rounded px-1.5 py-1 transition hover:bg-neutral-200/60 hover:text-neutral-900 dark:hover:bg-neutral-800 dark:hover:text-neutral-100"
              >
                <ExternalLink className="h-3 w-3 shrink-0" />
                <span className="truncate">{t.feedbackGithub}</span>
              </button>
            </div>
          </div>
        </aside>

        {activeCategory === "workspaces" ? (
          <WorkspaceView
            t={t}
            onReveal={handleReveal}
            onShowToast={showToast}
            onAfterClean={() => runScan(false)}
            onCountChange={setWorkspaceCount}
          />
        ) : (
          <>
            {/* Center List */}
            <main className="col-span-5 flex min-h-0 flex-col border-r border-neutral-200 bg-white dark:border-neutral-800/80 dark:bg-neutral-950">
          <div className="flex shrink-0 items-center gap-2 border-b border-neutral-200 p-2.5 dark:border-neutral-800/80">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-neutral-400 dark:text-neutral-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t.searchPlaceholder}
                className="w-full rounded-lg border border-neutral-200 bg-neutral-50 py-1.5 pl-8 pr-3 text-xs text-neutral-900 placeholder:text-neutral-400 focus:border-emerald-500/60 focus:bg-white focus:outline-none dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-100 dark:placeholder:text-neutral-500 dark:focus:bg-neutral-900"
              />
            </div>
            <select
              value={riskFilter}
              onChange={(e) => setRiskFilter(e.target.value)}
              className="rounded-lg border border-neutral-200 bg-neutral-50 px-2 py-1.5 text-xs text-neutral-800 focus:outline-none dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-200"
            >
              <option value="all">{t.riskAll}</option>
              <option value="safe">{t.riskSafe}</option>
              <option value="caution">{t.riskCaution}</option>
              <option value="protected">{t.riskProtected}</option>
            </select>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as "recommended" | "size" | "idle")}
              className="rounded-lg border border-neutral-200 bg-neutral-50 px-2 py-1.5 text-xs text-neutral-800 focus:outline-none dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-200"
            >
              <option value="recommended">{t.sortRecommended}</option>
              <option value="size">{t.sortSize}</option>
              <option value="idle">{t.sortIdle}</option>
            </select>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto">
            {scanning && items.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center gap-2 text-xs text-neutral-500 dark:text-neutral-400">
                <RefreshCw className="h-5 w-5 animate-spin text-emerald-500 dark:text-emerald-400" />
                {t.scanningBody}
              </div>
            ) : error ? (
              <div className="p-4 text-xs text-rose-600 dark:text-rose-400">{error}</div>
            ) : filteredItems.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center gap-1.5 p-6 text-xs text-neutral-500">
                <CheckCircle2 className="h-6 w-6 text-emerald-500/60" />
                <span>{t.emptyList}</span>
              </div>
            ) : showGroupHeaders ? (
              <div>
                {groupedSections.map((group) => (
                  <div key={group.risk}>
                    <div className="sticky top-0 z-10 flex items-center justify-between border-y border-neutral-200 bg-neutral-100/90 px-3.5 py-1.5 text-[11px] font-medium text-neutral-600 backdrop-blur dark:border-neutral-800/80 dark:bg-neutral-950/90 dark:text-neutral-400">
                      <span className="inline-flex items-center gap-1.5">
                        <span className={`h-1.5 w-1.5 rounded-full ${group.dotClass}`} />
                        {group.title}
                        <span className="text-neutral-400 dark:text-neutral-500">
                          ({group.items.length})
                        </span>
                      </span>
                      <span className="tabular-nums text-neutral-700 dark:text-neutral-300">
                        {formatBytes(group.total)}
                      </span>
                    </div>
                    <div className="divide-y divide-neutral-200/80 dark:divide-neutral-800/60">
                      {group.items.map(renderItemRow)}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="divide-y divide-neutral-200/80 dark:divide-neutral-800/60">
                {filteredItems.map(renderItemRow)}
              </div>
            )}
          </div>
        </main>

        {/* Right Detail Inspector */}
        <section
          ref={detailRef}
          className="col-span-4 min-h-0 overflow-y-auto bg-neutral-50/50 p-4 dark:bg-neutral-900/20"
        >
          {!activeItem || !activeLocalized ? (
            <div className="flex h-full items-center justify-center text-xs text-neutral-500">
              {t.selectItemHint}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="space-y-2 border-b border-neutral-200 pb-3.5 dark:border-neutral-800">
                <div className="flex items-center justify-between gap-2">
                  <RiskBadge risk={activeItem.risk} labels={riskLabels} />
                  <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
                    {activeItem.cleanup_method === "trash"
                      ? t.methodTrash
                      : activeItem.cleanup_method === "command"
                      ? t.methodCommand
                      : t.methodManual}
                  </span>
                </div>
                <h2 className="text-sm font-semibold leading-snug text-neutral-900 dark:text-neutral-100">
                  {activeLocalized.name}
                </h2>
                <div className="text-2xl font-bold tracking-tight text-neutral-950 tabular-nums dark:text-neutral-50">
                  {formatBytes(activeItem.bytes)}
                </div>
                {activeItem.logical_bytes > 0 &&
                  Math.abs(activeItem.logical_bytes - activeItem.bytes) > 10 * 1024 * 1024 &&
                  Math.abs(activeItem.logical_bytes - activeItem.bytes) /
                    Math.max(activeItem.bytes, 1) >
                    0.1 && (
                    <div
                      title={t.apfsEstimateTooltip}
                      className="text-[11px] text-neutral-500 tabular-nums dark:text-neutral-400"
                    >
                      {t.logicalSizeNote(formatBytes(activeItem.logical_bytes))}
                    </div>
                  )}
              </div>

              {activeItem.running_processes.length > 0 && (
                <div className="flex items-start gap-2 rounded-lg border border-sky-500/30 bg-sky-50 p-2.5 text-xs text-sky-900 dark:bg-sky-500/10 dark:text-sky-200">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
                  <span>{t.runningWarning(activeItem.running_processes.join(", "))}</span>
                </div>
              )}

              <div className="space-y-1.5 text-xs">
                <div className="font-medium text-neutral-500 dark:text-neutral-400">
                  {t.whatIsThis}
                </div>
                <p className="leading-relaxed text-neutral-800 dark:text-neutral-200">
                  {activeLocalized.summary}
                </p>
              </div>

              <div className="space-y-1.5 rounded-lg border border-neutral-200 bg-white p-3 text-xs dark:border-neutral-800 dark:bg-neutral-900/70">
                <div className="font-medium text-neutral-800 dark:text-neutral-300">
                  {t.cleanupImpact}
                </div>
                <p className="leading-relaxed text-neutral-600 dark:text-neutral-400">
                  {activeLocalized.impact}
                </p>
              </div>

              {activeItem.cleanup_command && (
                <div className="space-y-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 font-medium text-neutral-500 dark:text-neutral-400">
                      <Terminal className="h-3.5 w-3.5" />
                      {t.recommendedCmd}
                    </div>
                    <button
                      onClick={() => handleOpenInTerminal(activeItem.cleanup_command!)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-700 transition hover:bg-emerald-500/20 dark:text-emerald-300"
                    >
                      <Terminal className="h-3 w-3" />
                      {t.openInTerminal}
                    </button>
                  </div>
                  <div className="flex items-center justify-between gap-2 rounded-lg border border-neutral-200 bg-neutral-100 px-2.5 py-2 dark:border-neutral-800 dark:bg-neutral-950">
                    <code className="select-text truncate font-mono text-[11px] text-emerald-700 dark:text-emerald-300">
                      {activeItem.cleanup_command}
                    </code>
                    <button
                      onClick={() => handleCopyCommand(activeItem.cleanup_command!)}
                      className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded border border-neutral-300 bg-white px-2 py-1 text-[11px] text-neutral-700 hover:bg-neutral-50 dark:border-transparent dark:bg-neutral-800 dark:text-neutral-200 dark:hover:bg-neutral-700"
                    >
                      {copiedCmd ? (
                        <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                      {copiedCmd ? t.copied : t.copy}
                    </button>
                  </div>
                </div>
              )}

              <div className="space-y-2 text-xs">
                <div className="font-medium text-neutral-500 dark:text-neutral-400">
                  {t.matchedPaths(activeItem.matched_paths.length)}
                </div>
                <div className="divide-y divide-neutral-200 rounded-lg border border-neutral-200 bg-white dark:divide-neutral-800/80 dark:border-neutral-800 dark:bg-neutral-900/60">
                  {activeItem.matched_paths.map((mp) => {
                    const canTrashPath =
                      activeItem.risk !== "protected" && activeItem.cleanup_method === "trash";
                    const pathChecked = selectedPaths.has(mp.abs_path);
                    return (
                      <div
                        key={mp.abs_path}
                        onClick={() => canTrashPath && toggleSelectPath(activeItem, mp.abs_path)}
                        className={`flex items-center justify-between gap-2 px-2.5 py-2 transition ${
                          canTrashPath
                            ? "cursor-pointer hover:bg-neutral-50 dark:hover:bg-neutral-800/50"
                            : ""
                        }`}
                      >
                        {canTrashPath && (
                          <input
                            type="checkbox"
                            checked={pathChecked}
                            onChange={() => toggleSelectPath(activeItem, mp.abs_path)}
                            onClick={(e) => e.stopPropagation()}
                            className="h-3.5 w-3.5 shrink-0 cursor-pointer accent-emerald-600 dark:accent-emerald-500"
                          />
                        )}
                        <div className="min-w-0 flex-1">
                          <div
                            className="select-text truncate font-mono text-[11px] text-neutral-700 dark:text-neutral-300"
                            title={mp.abs_path}
                          >
                            {mp.path}
                          </div>
                          <div className="mt-0.5 text-[10px] text-neutral-500 tabular-nums">
                            {formatBytes(mp.bytes)} · {t.filesCount(mp.files.toLocaleString())}
                          </div>
                        </div>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleReveal(mp.abs_path);
                          }}
                          title={t.revealInFinder}
                          className="shrink-0 cursor-pointer rounded-md p-1.5 text-neutral-500 transition hover:bg-neutral-100 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-neutral-100"
                        >
                          <FolderOpen className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </section>
          </>
        )}
      </div>

      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-16 right-4 z-40 flex max-w-lg items-center gap-3 rounded-lg border px-3.5 py-2.5 text-xs shadow-lg ${
            toast.type === "success"
              ? "border-emerald-500/40 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/95 dark:text-emerald-200"
              : "border-amber-500/40 bg-amber-50 text-amber-900 dark:bg-amber-950/95 dark:text-amber-200"
          }`}
        >
          <span className="leading-snug">{toast.text}</span>
          {toast.action && (
            <button
              type="button"
              onClick={toast.action.onClick}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-emerald-500 dark:bg-emerald-500 dark:text-neutral-950 dark:hover:bg-emerald-400"
            >
              <Share2 className="h-3 w-3" />
              {toast.action.label}
            </button>
          )}
        </div>
      )}

      {/* Bottom Action Bar (Rules view) */}
      {activeCategory !== "workspaces" && (
      <footer className="flex shrink-0 items-center justify-between border-t border-neutral-200 bg-neutral-50/95 px-4 py-2.5 dark:border-neutral-800 dark:bg-neutral-900/90">
        <div className="flex items-center gap-4">
          <div title={t.apfsEstimateTooltip}>
            <span className="text-xs text-neutral-500 dark:text-neutral-400">
              {t.selectedSummaryPrefix}{" "}
              <b className="text-neutral-900 tabular-nums dark:text-neutral-100">
                {selectedPathEntries.length}
              </b>{" "}
              {t.selectedItemsUnit}{" "}
            </span>
            <span className="text-sm font-bold text-emerald-600 tabular-nums dark:text-emerald-400">
              {formatBytes(selectedBytes)}
            </span>
          </div>
          <span className="hidden rounded border border-neutral-200 bg-white px-2 py-0.5 text-[11px] text-neutral-500 sm:inline-block dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-400">
            {t.safetyNote}
          </span>
        </div>

        <button
          disabled={selectedPathEntries.length === 0 || cleaning}
          onClick={() => setShowConfirmModal(true)}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-40 dark:bg-emerald-500 dark:text-neutral-950 dark:hover:bg-emerald-400"
        >
          <Trash2 className="h-3.5 w-3.5" />
          {t.trashBtn}
        </button>
      </footer>
      )}

      {/* Confirm Cleanup Modal */}
      {showConfirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs dark:bg-black/65">
          <div className="w-full max-w-lg rounded-xl border border-neutral-200 bg-white p-5 shadow-2xl dark:border-neutral-700 dark:bg-neutral-900">
            <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
              {t.modalTitle(selectedPathEntries.length)}
            </h3>
            <p className="mt-1 text-xs text-neutral-600 dark:text-neutral-400">
              {t.modalDesc(formatBytes(selectedBytes))}
            </p>

            <div className="mt-3 max-h-56 divide-y divide-neutral-200 overflow-y-auto rounded-lg border border-neutral-200 bg-neutral-50 px-3 dark:divide-neutral-800 dark:border-neutral-800 dark:bg-neutral-950/80">
              {selectedPathEntries.map((entry) => (
                <div key={entry.absPath} className="flex items-center justify-between gap-2 py-2 text-xs">
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-mono text-[11px] text-neutral-800 dark:text-neutral-200">
                      {entry.path}
                    </div>
                    <div className="truncate text-[10px] text-neutral-500">
                      {localizeItem(entry.item, locale).name}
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
      {/* Share Report Card Modal */}
      {showShareModal && report && (
        <ShareModal
          report={report}
          cleanSummary={lastCleanSummary}
          initialMode={shareInitialMode}
          t={t}
          onClose={() => setShowShareModal(false)}
        />
      )}

      {/* Update Available Modal */}
      {showUpdateModal && updateInfo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs dark:bg-black/65">
          <div className="w-full max-w-md rounded-xl border border-neutral-200 bg-white p-5 shadow-2xl dark:border-neutral-700 dark:bg-neutral-900">
            <div className="flex items-center gap-2">
              <ArrowUpCircle className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
              <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                {t.updateModalTitle(updateInfo.version)}
              </h3>
            </div>
            <p className="mt-1 text-xs text-neutral-500 tabular-nums dark:text-neutral-400">
              {t.updateVersionLine(currentVersion, updateInfo.version)}
            </p>

            {updateInfo.notes && (
              <div className="mt-3 max-h-40 overflow-y-auto whitespace-pre-wrap rounded-lg border border-neutral-200 bg-neutral-50 p-3 text-xs leading-relaxed text-neutral-700 dark:border-neutral-800 dark:bg-neutral-950/80 dark:text-neutral-300">
                {updateInfo.notes}
              </div>
            )}

            <div className="mt-3 space-y-1.5 text-xs">
              <div className="font-medium text-neutral-500 dark:text-neutral-400">
                {t.updateBrewHint}
              </div>
              <div className="flex items-center justify-between gap-2 rounded-lg border border-neutral-200 bg-neutral-100 px-2.5 py-2 dark:border-neutral-800 dark:bg-neutral-950">
                <code className="select-text truncate font-mono text-[11px] text-emerald-700 dark:text-emerald-300">
                  brew upgrade --cask unbloat
                </code>
                <button
                  onClick={handleCopyBrewUpgrade}
                  className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded border border-neutral-300 bg-white px-2 py-1 text-[11px] text-neutral-700 hover:bg-neutral-50 dark:border-transparent dark:bg-neutral-800 dark:text-neutral-200 dark:hover:bg-neutral-700"
                >
                  {copiedBrew ? (
                    <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                  {copiedBrew ? t.copied : t.copy}
                </button>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-end gap-2">
              <button
                onClick={() => setShowUpdateModal(false)}
                className="cursor-pointer rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs text-neutral-700 hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-700"
              >
                {t.close}
              </button>
              <button
                onClick={() => {
                  handleOpenUrl(updateInfo.url);
                  setShowUpdateModal(false);
                }}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 dark:bg-emerald-500 dark:text-neutral-950 dark:hover:bg-emerald-400"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                {t.updateDownloadBtn}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
