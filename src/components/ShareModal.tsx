import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  Check,
  Copy,
  Download,
  Loader2,
  ShieldCheck,
  X,
} from "lucide-react";
import type { UiMessages } from "../i18n/types";
import type {
  CleanSummary,
  ScanReport,
  ShareCardAspect,
  ShareCardMode,
  ShareCardStyle,
} from "../types";
import {
  copyShareCardPng,
  saveShareCardPng,
} from "../utils/shareCardExport";
import { renderShareCardSvg } from "../utils/shareCardSvg";

interface ShareModalProps {
  report: ScanReport;
  cleanSummary: CleanSummary | null;
  initialMode: ShareCardMode;
  initialAspect?: ShareCardAspect;
  t: UiMessages;
  onClose: () => void;
}

type FeedbackState =
  | { kind: "copied" }
  | { kind: "saved" }
  | { kind: "error"; message: string }
  | null;

export function ShareModal({
  report,
  cleanSummary,
  initialMode,
  initialAspect = "landscape",
  t,
  onClose,
}: ShareModalProps) {
  const hasCleanSummary = !!cleanSummary && cleanSummary.reclaimedBytes > 0;
  const [style, setStyle] = useState<ShareCardStyle>("bento");
  const [aspect, setAspect] = useState<ShareCardAspect>(initialAspect);
  const [mode, setMode] = useState<ShareCardMode>(
    initialMode === "clean" && hasCleanSummary ? "clean" : "scan"
  );
  const [busy, setBusy] = useState<"copy" | "save" | null>(null);
  const [feedback, setFeedback] = useState<FeedbackState>(null);

  const rawUid = useId();
  const uid = rawUid.replace(/[^a-zA-Z0-9_-]/g, "");
  const feedbackTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
      }
    };
  }, [onClose]);

  const showFeedback = (next: FeedbackState, durationMs = 2400) => {
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
    }
    setFeedback(next);
    if (next) {
      feedbackTimerRef.current = window.setTimeout(() => {
        setFeedback(null);
        feedbackTimerRef.current = null;
      }, durationMs);
    }
  };

  const svgMarkup = useMemo(
    () =>
      renderShareCardSvg({
        report,
        style,
        mode,
        aspect,
        t,
        cleanSummary,
        idPrefix: `sc-${uid}-${aspect}-${style}-${mode}`,
      }),
    [report, style, mode, aspect, t, cleanSummary, uid]
  );

  const handleCopy = async () => {
    if (busy) return;
    setBusy("copy");
    setFeedback(null);
    try {
      await copyShareCardPng(svgMarkup, style, aspect);
      showFeedback({ kind: "copied" });
    } catch (err) {
      showFeedback(
        { kind: "error", message: `${t.shareExportFailed}: ${String(err)}` },
        4000
      );
    } finally {
      setBusy(null);
    }
  };

  const handleSave = async () => {
    if (busy) return;
    setBusy("save");
    setFeedback(null);
    try {
      const savedPath = await saveShareCardPng(svgMarkup, style, mode, aspect);
      if (savedPath) {
        showFeedback({ kind: "saved" });
      }
    } catch (err) {
      showFeedback(
        { kind: "error", message: `${t.shareExportFailed}: ${String(err)}` },
        4000
      );
    } finally {
      setBusy(null);
    }
  };

  const styles: { id: ShareCardStyle; label: string }[] = [
    { id: "bento", label: t.shareStyleBento },
    { id: "radial", label: t.shareStyleRadial },
    { id: "swiss", label: t.shareStyleSwiss },
  ];

  const aspects: { id: ShareCardAspect; label: string }[] = [
    { id: "landscape", label: t.shareAspectLandscape },
    { id: "portrait", label: t.shareAspectPortrait },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.shareModalTitle}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs dark:bg-black/70"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[calc(100vh-2rem)] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-2xl dark:border-neutral-800 dark:bg-neutral-900"
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-neutral-200/80 px-4 py-3 dark:border-neutral-800">
          <div className="flex min-w-0 items-center gap-2.5">
            <h3 className="truncate text-sm font-semibold text-neutral-900 dark:text-neutral-100">
              {t.shareModalTitle}
            </h3>
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
              <ShieldCheck className="h-3 w-3 shrink-0" />
              {t.sharePrivacyBadge}
            </span>
          </div>
          <button
            onClick={onClose}
            aria-label={t.close}
            className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-neutral-500 transition hover:bg-neutral-100 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-neutral-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Main Stage: Crisp Live SVG Preview (fits viewport in both 16:9 and 3:4) */}
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center bg-neutral-100/80 p-4 dark:bg-neutral-950/75">
          <div
            className={`w-full overflow-hidden rounded-xl border shadow-lg [&>svg]:block [&>svg]:h-full [&>svg]:w-full ${
              aspect === "portrait"
                ? "aspect-[3/4] max-w-[min(370px,calc((100vh-12rem)*3/4))]"
                : "aspect-video max-w-[min(100%,calc((100vh-12rem)*16/9))]"
            } ${
              style === "swiss"
                ? "border-neutral-300/90 bg-[#f5f5f2] dark:border-neutral-700"
                : "border-neutral-800/70 bg-[#090a0c]"
            }`}
            dangerouslySetInnerHTML={{ __html: svgMarkup }}
          />
          {feedback?.kind === "error" && (
            <p className="mt-2.5 w-full truncate text-right text-[11px] font-medium text-rose-600 dark:text-rose-400">
              {feedback.message}
            </p>
          )}
        </div>

        {/* Compact Footer Bar */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-neutral-200/80 bg-neutral-50/90 px-4 py-3 dark:border-neutral-800 dark:bg-neutral-900/95">
          {/* Left: Style Switcher + Aspect Ratio Switcher (+ optional Scan/Clean toggle) */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-0.5 rounded-lg border border-neutral-200/90 bg-neutral-100 p-0.5 dark:border-neutral-800 dark:bg-neutral-950">
              {styles.map((item) => {
                const active = style === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setStyle(item.id)}
                    className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium transition ${
                      active
                        ? "bg-white text-neutral-900 shadow-xs dark:bg-neutral-800 dark:text-neutral-100"
                        : "text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-200"
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            <div className="inline-flex items-center gap-0.5 rounded-lg border border-neutral-200/90 bg-neutral-100 p-0.5 dark:border-neutral-800 dark:bg-neutral-950">
              {aspects.map((item) => {
                const active = aspect === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setAspect(item.id)}
                    className={`cursor-pointer rounded-md px-2 py-1 text-xs font-medium transition ${
                      active
                        ? "bg-white text-neutral-900 shadow-xs dark:bg-neutral-800 dark:text-neutral-100"
                        : "text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-200"
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            {hasCleanSummary && (
              <div className="inline-flex items-center gap-0.5 rounded-lg border border-neutral-200/90 bg-neutral-100 p-0.5 dark:border-neutral-800 dark:bg-neutral-950">
                <button
                  type="button"
                  onClick={() => setMode("scan")}
                  className={`cursor-pointer rounded-md px-2 py-1 text-xs font-medium transition ${
                    mode === "scan"
                      ? "bg-white text-neutral-900 shadow-xs dark:bg-neutral-800 dark:text-neutral-100"
                      : "text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-200"
                  }`}
                >
                  {t.shareModeScan}
                </button>
                <button
                  type="button"
                  onClick={() => setMode("clean")}
                  className={`cursor-pointer rounded-md px-2 py-1 text-xs font-medium transition ${
                    mode === "clean"
                      ? "bg-white text-neutral-900 shadow-xs dark:bg-neutral-800 dark:text-neutral-100"
                      : "text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-200"
                  }`}
                >
                  {t.shareModeClean}
                </button>
              </div>
            )}
          </div>

          {/* Right: Save PNG & Copy Image */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSave}
              disabled={busy !== null}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs font-medium text-neutral-800 transition hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-55 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200 dark:hover:bg-neutral-700"
            >
              {busy === "save" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : feedback?.kind === "saved" ? (
                <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              {feedback?.kind === "saved" ? t.shareSaved : t.shareSavePng}
            </button>

            <button
              type="button"
              onClick={handleCopy}
              disabled={busy !== null}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-55 dark:bg-emerald-500 dark:text-neutral-950 dark:hover:bg-emerald-400"
            >
              {busy === "copy" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : feedback?.kind === "copied" ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {feedback?.kind === "copied" ? t.shareCopied : t.shareCopyImg}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
