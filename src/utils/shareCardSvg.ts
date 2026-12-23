import type { UiMessages } from "../i18n/types";
import type {
  CleanSummary,
  ScanItem,
  ScanReport,
  ShareCardAspect,
  ShareCardMode,
  ShareCardStyle,
} from "../types";

export const SHARE_CARD_WIDTH = 1200;
export const SHARE_CARD_HEIGHT = 675;
export const SHARE_CARD_PORTRAIT_WIDTH = 900;
export const SHARE_CARD_PORTRAIT_HEIGHT = 1200;

export function getShareCardDimensions(aspect: ShareCardAspect = "landscape"): {
  width: number;
  height: number;
} {
  return aspect === "portrait"
    ? { width: SHARE_CARD_PORTRAIT_WIDTH, height: SHARE_CARD_PORTRAIT_HEIGHT }
    : { width: SHARE_CARD_WIDTH, height: SHARE_CARD_HEIGHT };
}

const FONT_SANS =
  '-apple-system, BlinkMacSystemFont, "SF Pro Display", "PingFang SC", "Hiragino Sans GB", "Apple SD Gothic Neo", "Helvetica Neue", sans-serif';
const FONT_MONO =
  '"SF Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, monospace';

/**
 * Static whitelist mapping built-in rule IDs to short, generic, privacy-safe tool tags.
 * Never derives text from filesystem paths, usernames, hostnames, or project folder names.
 */
const RULE_SHORT_TAG: Record<string, string> = {
  cursor_cache: "Cursor",
  antigravity_cache: "Antigravity",
  codex_desktop_cache: "Codex",
  orca_cache: "Orca",
  orca_speech_models: "Orca Speech",
  t3code_cache: "T3 Code",
  claude_desktop_cache: "Claude",
  windsurf_cache: "Windsurf",
  chatgpt_desktop_cache: "ChatGPT",
  other_ai_clients_cache: "Trae · Kiro",
  vscode_cache: "VS Code",
  ollama_models: "Ollama",
  lm_studio_models: "LM Studio",
  huggingface_cache: "HuggingFace",
  modelscope_cache: "ModelScope",
  npm_pnpm_yarn_cache: "npm · pnpm",
  python_pkg_cache: "pip · uv",
  homebrew_cache: "Brew",
  rust_go_java_cache: "Cargo · Go",
  playwright_puppeteer_browsers: "Playwright",
  xcode_derived_data: "Xcode",
  xcode_simulators: "Simulator",
  docker_orbstack: "Docker · OrbStack",
};

interface CategoryPalette {
  c1: string;
  c2: string;
  stroke: string;
}

const BENTO_SCAN_PALETTE: CategoryPalette[] = [
  { c1: "#f59e0b", c2: "#92400e", stroke: "rgba(251,191,36,0.42)" },
  { c1: "#f97316", c2: "#9a3412", stroke: "rgba(251,146,60,0.38)" },
  { c1: "#10b981", c2: "#065f46", stroke: "rgba(52,211,153,0.40)" },
  { c1: "#64748b", c2: "#1e293b", stroke: "rgba(148,163,184,0.34)" },
];

const BENTO_CLEAN_PALETTE: CategoryPalette[] = [
  { c1: "#10b981", c2: "#065f46", stroke: "rgba(52,211,153,0.45)" },
  { c1: "#14b8a6", c2: "#115e59", stroke: "rgba(45,212,191,0.40)" },
  { c1: "#0ea5e9", c2: "#075985", stroke: "rgba(56,189,248,0.40)" },
  { c1: "#64748b", c2: "#1e293b", stroke: "rgba(148,163,184,0.34)" },
];

const RADIAL_SCAN_COLORS = ["#f59e0b", "#fb7185", "#10b981"];
const RADIAL_CLEAN_COLORS = ["#10b981", "#2dd4bf", "#38bdf8"];

const SWISS_SCAN_COLORS = ["#18181b", "#f59e0b", "#10b981"];
const SWISS_CLEAN_COLORS = ["#10b981", "#18181b", "#71717a"];

export interface SizeParts {
  value: string;
  unit: string;
}

export function splitSizeParts(bytes: number): SizeParts {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return { value: "0", unit: "B" };
  }
  const KB = 1024;
  const MB = KB * 1024;
  const GB = MB * 1024;
  const TB = GB * 1024;

  if (bytes >= TB) {
    const v = bytes / TB;
    return { value: v >= 100 ? Math.round(v).toString() : v.toFixed(v >= 10 ? 1 : 2), unit: "TB" };
  }
  if (bytes >= GB) {
    const v = bytes / GB;
    return { value: v >= 1000 ? Math.round(v).toString() : v.toFixed(1), unit: "GB" };
  }
  if (bytes >= MB) {
    const v = bytes / MB;
    return { value: v >= 100 ? Math.round(v).toString() : v.toFixed(1), unit: "MB" };
  }
  if (bytes >= KB) {
    const v = bytes / KB;
    return { value: v >= 100 ? Math.round(v).toString() : v.toFixed(1), unit: "KB" };
  }
  return { value: String(Math.round(bytes)), unit: "B" };
}

export function formatCompactSize(bytes: number): string {
  const { value, unit } = splitSizeParts(bytes);
  return `${value} ${unit}`;
}

function escXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function isWideChar(code: number): boolean {
  return (
    (code >= 0x2e80 && code <= 0x9fff) ||
    (code >= 0xac00 && code <= 0xd7af) ||
    (code >= 0xf900 && code <= 0xfaff) ||
    (code >= 0xff00 && code <= 0xffef)
  );
}

function estimateTextWidth(text: string, fontSize: number): number {
  let width = 0;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (isWideChar(code)) {
      width += fontSize * 1.02;
    } else if (text[i] === " ") {
      width += fontSize * 0.3;
    } else if (/[A-Z0-9]/.test(text[i])) {
      width += fontSize * 0.62;
    } else if (/[ilI1.,·:|!]/.test(text[i])) {
      width += fontSize * 0.34;
    } else {
      width += fontSize * 0.54;
    }
  }
  return width;
}

function fitFontSize(text: string, baseSize: number, maxWidth: number, minSize: number): number {
  const est = estimateTextWidth(text, baseSize);
  if (est <= maxWidth || est <= 0) return baseSize;
  const scaled = Math.floor((baseSize * maxWidth) / est);
  return Math.max(minSize, scaled);
}

function truncateToWidth(text: string, maxWidth: number, fontSize: number): string {
  if (estimateTextWidth(text, fontSize) <= maxWidth) return text;
  const ellipsis = "…";
  const ellipsisW = estimateTextWidth(ellipsis, fontSize);
  let acc = "";
  let w = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const cw = estimateTextWidth(ch, fontSize);
    if (w + cw + ellipsisW > maxWidth) break;
    acc += ch;
    w += cw;
  }
  return acc.trimEnd() + ellipsis;
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

export interface AggregatedBucket {
  key: string;
  label: string;
  bytes: number;
  pct: number;
  tags: string[];
  sub: string;
}

interface RawBucketSource {
  id: string;
  category: string;
  bytes: number;
}

function categoryLabel(category: string, t: UiMessages): string {
  switch (category) {
    case "ai_model":
      return t.cardCatAiModel;
    case "macos_dev":
      return t.cardCatMacosDev;
    case "ai_client":
      return t.cardCatAiClient;
    case "dev_cache":
      return t.cardCatDevCache;
    default:
      return t.cardCatOther;
  }
}

function computePercentages(bytesList: number[]): number[] {
  const total = bytesList.reduce((sum, b) => sum + b, 0);
  if (total <= 0 || bytesList.length === 0) return bytesList.map(() => 0);

  const exact = bytesList.map((b) => (b / total) * 100);
  const floors = exact.map((v) => Math.floor(v));
  let remainder = 100 - floors.reduce((s, v) => s + v, 0);

  const order = exact
    .map((v, idx) => ({ idx, frac: v - floors[idx] }))
    .sort((a, b) => b.frac - a.frac);

  for (let i = 0; i < remainder; i++) {
    floors[order[i % order.length].idx] += 1;
  }

  // Ensure every non-zero bucket gets at least 1% display when total buckets <= 4
  for (let i = 0; i < floors.length; i++) {
    if (bytesList[i] > 0 && floors[i] === 0) {
      let maxIdx = 0;
      for (let j = 1; j < floors.length; j++) {
        if (floors[j] > floors[maxIdx]) maxIdx = j;
      }
      if (floors[maxIdx] > 1) {
        floors[i] = 1;
        floors[maxIdx] -= 1;
      }
    }
  }

  return floors;
}

function aggregateToBuckets(
  sources: RawBucketSource[],
  t: UiMessages,
  maxBuckets: number
): AggregatedBucket[] {
  const byCat = new Map<string, { bytes: number; ruleBytes: Map<string, number> }>();

  for (const src of sources) {
    if (src.bytes <= 0) continue;
    const catKey = ["ai_model", "macos_dev", "ai_client", "dev_cache"].includes(src.category)
      ? src.category
      : "other";
    let entry = byCat.get(catKey);
    if (!entry) {
      entry = { bytes: 0, ruleBytes: new Map() };
      byCat.set(catKey, entry);
    }
    entry.bytes += src.bytes;
    const tag = RULE_SHORT_TAG[src.id];
    if (tag) {
      entry.ruleBytes.set(tag, (entry.ruleBytes.get(tag) ?? 0) + src.bytes);
    }
  }

  const sorted = [...byCat.entries()]
    .map(([key, val]) => {
      const tags = [...val.ruleBytes.entries()]
        .sort((a, b) => b[1] - a[1])
        .map(([tag]) => tag);
      return {
        key,
        label: categoryLabel(key, t),
        bytes: val.bytes,
        tags,
      };
    })
    .sort((a, b) => b.bytes - a.bytes);

  if (sorted.length === 0) return [];

  const trimmed =
    sorted.length <= maxBuckets
      ? sorted
      : [
          ...sorted.slice(0, maxBuckets - 1),
          {
            key: "combined",
            label:
              maxBuckets === 3 &&
              sorted
                .slice(maxBuckets - 1)
                .every((b) => b.key === "ai_client" || b.key === "dev_cache")
                ? t.cardCatCombined
                : t.cardCatOther,
            bytes: sorted.slice(maxBuckets - 1).reduce((s, b) => s + b.bytes, 0),
            tags: sorted
              .slice(maxBuckets - 1)
              .flatMap((b) => b.tags)
              .filter((tag, idx, arr) => arr.indexOf(tag) === idx),
          },
        ];

  const pcts = computePercentages(trimmed.map((b) => b.bytes));
  return trimmed.map((b, i) => {
    const topTags = b.tags.slice(0, 2);
    return {
      key: b.key,
      label: b.label,
      bytes: b.bytes,
      pct: pcts[i],
      tags: b.tags,
      sub: topTags.length > 0 ? topTags.join(" · ") : b.label,
    };
  });
}

export interface ShareCardViewModel {
  mode: ShareCardMode;
  isClean: boolean;
  heroBytes: number;
  hero: SizeParts;
  usedPct: number;
  elapsedSec: string;
  freeBeforeBytes: number;
  freeAfterBytes: number;
  protectedBytes: number;
  itemCount: number;
  bentoBuckets: AggregatedBucket[];
  summaryBuckets: AggregatedBucket[]; // max 3 for Radial & Swiss
}

export function buildShareCardViewModel(
  report: ScanReport,
  mode: ShareCardMode,
  t: UiMessages,
  cleanSummary?: CleanSummary | null
): ShareCardViewModel {
  const useClean = mode === "clean" && !!cleanSummary && cleanSummary.reclaimedBytes > 0;

  if (useClean && cleanSummary) {
    const sources: RawBucketSource[] = cleanSummary.items.map((it) => ({
      id: it.id,
      category: it.category,
      bytes: it.bytes,
    }));
    const totalDisk = cleanSummary.totalDiskBytes || report.disk.total_bytes || 1;
    const usedAfter = cleanSummary.usedAfterBytes;
    const usedPct = clamp(Math.round((usedAfter / totalDisk) * 100), 0, 100);

    return {
      mode: "clean",
      isClean: true,
      heroBytes: cleanSummary.reclaimedBytes,
      hero: splitSizeParts(cleanSummary.reclaimedBytes),
      usedPct,
      elapsedSec: (report.elapsed_ms / 1000).toFixed(1),
      freeBeforeBytes: cleanSummary.freeBeforeBytes,
      freeAfterBytes: cleanSummary.freeAfterBytes,
      protectedBytes: cleanSummary.protectedBytes,
      itemCount: cleanSummary.cleanedCount,
      bentoBuckets: aggregateToBuckets(sources, t, 4),
      summaryBuckets: aggregateToBuckets(sources, t, 3),
    };
  }

  const reclaimableItems: ScanItem[] = report.items.filter(
    (it) => it.risk !== "protected" && it.bytes > 0
  );
  const reclaimableBytes = reclaimableItems.reduce((s, it) => s + it.bytes, 0);
  const protectedBytes = report.items
    .filter((it) => it.risk === "protected")
    .reduce((s, it) => s + it.bytes, 0);

  const totalDisk = report.disk.total_bytes || 1;
  const usedBytes = report.disk.used_bytes || 0;
  const freeBytes = report.disk.free_bytes || 0;
  const usedPct = clamp(Math.round((usedBytes / totalDisk) * 100), 0, 100);

  const sources: RawBucketSource[] = reclaimableItems.map((it) => ({
    id: it.id,
    category: it.category,
    bytes: it.bytes,
  }));

  return {
    mode: "scan",
    isClean: false,
    heroBytes: reclaimableBytes,
    hero: splitSizeParts(reclaimableBytes),
    usedPct,
    elapsedSec: (report.elapsed_ms / 1000).toFixed(1),
    freeBeforeBytes: freeBytes,
    freeAfterBytes: freeBytes + reclaimableBytes,
    protectedBytes,
    itemCount: reclaimableItems.length,
    bentoBuckets: aggregateToBuckets(sources, t, 4),
    summaryBuckets: aggregateToBuckets(sources, t, 3),
  };
}

function unbloatIcon(x: number, y: number, gradId: string, size = 44): string {
  const s = size / 44;
  return `<g transform="translate(${x}, ${y}) scale(${s})">
    <rect width="44" height="44" rx="11" fill="url(#${gradId})" stroke="rgba(255,255,255,0.22)" stroke-width="1.4"/>
    <path d="M11 12.5 C15.2 12.5 17 14.8 17 19.8 V24.5 C17 29.4 19.6 31.8 23.6 31.5 C27.6 31.2 29.8 27.8 29.8 22.8 V16.8 C26.2 16.8 24.3 19.6 24 24.2 C23.4 31.8 18.4 35.6 13.2 33.8" fill="none" stroke="#ffffff" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="30.6" cy="11.2" r="2.9" fill="#ffffff"/>
  </g>`;
}

function lockIcon(x: number, y: number, color = "#d8b4fe"): string {
  return `<g transform="translate(${x}, ${y})">
    <rect x="2" y="10" width="16" height="11" rx="2.5" fill="none" stroke="${color}" stroke-width="2"/>
    <path d="M5.5 10 V6.5 A4.5 4.5 0 0 1 14.5 6.5 V10" fill="none" stroke="${color}" stroke-width="2"/>
  </g>`;
}

function shieldCheckIcon(x: number, y: number, color = "#6ee7b7"): string {
  return `<g transform="translate(${x}, ${y})">
    <path d="M10 1.5 L18 5 V10.5 C18 15.2 14.6 19.2 10 20.5 C5.4 19.2 2 15.2 2 10.5 V5 Z" fill="none" stroke="${color}" stroke-width="1.9" stroke-linejoin="round"/>
    <path d="M6.8 10.8 L9.1 13.1 L13.5 8.5" fill="none" stroke="${color}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>
  </g>`;
}

function renderBentoCard(vm: ShareCardViewModel, t: UiMessages, idPrefix: string): string {
  const accent = vm.isClean ? "#34d399" : "#fbbf24";
  const accentBg = vm.isClean ? "rgba(16,185,129,0.16)" : "rgba(245,158,11,0.16)";
  const accentBd = vm.isClean ? "rgba(52,211,153,0.36)" : "rgba(251,191,36,0.36)";
  const palette = vm.isClean ? BENTO_CLEAN_PALETTE : BENTO_SCAN_PALETTE;
  const buckets = vm.bentoBuckets;

  const topRight = vm.isClean ? t.cardTopCleaned : t.cardTopUsed(vm.usedPct);
  const eyebrow = vm.isClean ? t.cardCleanEyebrow : t.cardScanEyebrow;
  const eyebrowFontSize = fitFontSize(eyebrow, 19, 376, 15);
  const eyebrowW = clamp(Math.round(estimateTextWidth(eyebrow, eyebrowFontSize) + 46), 176, 420);

  const heroLen = vm.hero.value.length;
  const heroFontSize = heroLen <= 4 ? 132 : heroLen === 5 ? 112 : 96;
  const heroUnitSize = heroLen <= 4 ? 44 : heroLen === 5 ? 40 : 36;
  const heroLetterSpacing = heroLen <= 4 ? -5 : -4;

  const freeLine = t.cardFreeTransition(
    formatCompactSize(vm.freeBeforeBytes),
    formatCompactSize(vm.freeAfterBytes)
  );
  const freeLineFontSize = fitFontSize(freeLine, 23, 436, 17);

  const hasProtected = vm.protectedBytes > 0;
  const protText = hasProtected
    ? vm.isClean
      ? t.cardProtectedClean(formatCompactSize(vm.protectedBytes))
      : t.cardProtectedScan(formatCompactSize(vm.protectedBytes))
    : t.cardSafetyFallback;
  const protFontSize = fitFontSize(protText, 19, 368, 14);
  const protBg = hasProtected ? "rgba(168,85,247,0.11)" : "rgba(16,185,129,0.11)";
  const protStroke = hasProtected ? "rgba(192,132,252,0.28)" : "rgba(52,211,153,0.28)";
  const protFill = hasProtected ? "#e9d5ff" : "#a7f3d0";

  const footerTextFontSize = fitFontSize(t.cardFooterA, 20, 696, 15);

  const tileGradients = buckets
    .map((_b, i) => {
      const p = palette[i % palette.length];
      return `<linearGradient id="${idPrefix}-tm-${i}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${p.c1}" stop-opacity="0.34"/>
        <stop offset="100%" stop-color="${p.c2}" stop-opacity="0.18"/>
      </linearGradient>`;
    })
    .join("");

  let tilesSvg = "";
  if (buckets.length === 0) {
    tilesSvg = `
      <rect x="538" y="148" width="598" height="392" rx="20" fill="rgba(16,185,129,0.10)" stroke="rgba(52,211,153,0.34)" stroke-width="1.4"/>
      <g transform="translate(809, 274)">
        <circle cx="28" cy="28" r="28" fill="rgba(16,185,129,0.18)" stroke="rgba(52,211,153,0.45)" stroke-width="1.5"/>
        <path d="M17 28.5 L24.5 36 L39 21" fill="none" stroke="#34d399" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>
      </g>
      <text x="837" y="376" fill="#ffffff" font-size="30" font-weight="700" text-anchor="middle">${escXml(t.cardEmptyTitle)}</text>
      <text x="837" y="414" fill="rgba(255,255,255,0.58)" font-size="20" font-weight="500" text-anchor="middle">${escXml(truncateToWidth(t.cardEmptySub, 520, 20))}</text>
    `;
  } else if (buckets.length === 1) {
    const b0 = buckets[0];
    const p0 = palette[0];
    const val0 = formatCompactSize(b0.bytes);
    tilesSvg = `
      <rect x="538" y="148" width="598" height="392" rx="20" fill="url(#${idPrefix}-tm-0)" stroke="${p0.stroke}" stroke-width="1.4"/>
      <text x="574" y="198" fill="rgba(255,255,255,0.90)" font-size="28" font-weight="600">${escXml(truncateToWidth(b0.label, 440, 28))}</text>
      <text x="1100" y="198" fill="rgba(255,255,255,0.58)" font-size="24" font-weight="600" text-anchor="end">100%</text>
      <text x="574" y="458" fill="#ffffff" font-size="72" font-weight="800" letter-spacing="-2.5">${escXml(val0)}</text>
      <text x="574" y="504" fill="rgba(255,255,255,0.66)" font-size="22" font-weight="500">${escXml(truncateToWidth(b0.tags.slice(0, 4).join(" · ") || b0.sub, 526, 22))}</text>
    `;
  } else if (buckets.length === 2) {
    tilesSvg = buckets
      .map((b, i) => {
        const x = i === 0 ? 538 : 844;
        const p = palette[i];
        const val = formatCompactSize(b.bytes);
        const valSize = fitFontSize(val, 52, 236, 36);
        const lblSize = fitFontSize(b.label, 24, 186, 18);
        return `
          <rect x="${x}" y="148" width="292" height="392" rx="20" fill="url(#${idPrefix}-tm-${i})" stroke="${p.stroke}" stroke-width="1.4"/>
          <text x="${x + 28}" y="192" fill="rgba(255,255,255,0.88)" font-size="${lblSize}" font-weight="600">${escXml(truncateToWidth(b.label, 186, lblSize))}</text>
          <text x="${x + 264}" y="192" fill="rgba(255,255,255,0.56)" font-size="21" font-weight="600" text-anchor="end">${b.pct}%</text>
          <text x="${x + 28}" y="468" fill="#ffffff" font-size="${valSize}" font-weight="800" letter-spacing="-2">${escXml(val)}</text>
          <text x="${x + 28}" y="508" fill="rgba(255,255,255,0.62)" font-size="20" font-weight="500">${escXml(truncateToWidth(b.sub, 236, 20))}</text>
        `;
      })
      .join("");
  } else if (buckets.length === 3) {
    const [b0, b1, b2] = buckets;
    const v0 = formatCompactSize(b0.bytes);
    const v1 = formatCompactSize(b1.bytes);
    const v2 = formatCompactSize(b2.bytes);
    const l0Size = fitFontSize(b0.label, 24, 186, 18);
    const l1Size = fitFontSize(b1.label, 22, 186, 17);
    const l2Size = fitFontSize(b2.label, 22, 186, 17);
    tilesSvg = `
      <rect x="538" y="148" width="292" height="392" rx="20" fill="url(#${idPrefix}-tm-0)" stroke="${palette[0].stroke}" stroke-width="1.4"/>
      <text x="566" y="192" fill="rgba(255,255,255,0.88)" font-size="${l0Size}" font-weight="600">${escXml(truncateToWidth(b0.label, 186, l0Size))}</text>
      <text x="802" y="192" fill="rgba(255,255,255,0.56)" font-size="21" font-weight="600" text-anchor="end">${b0.pct}%</text>
      <text x="566" y="468" fill="#ffffff" font-size="${fitFontSize(v0, 54, 236, 36)}" font-weight="800" letter-spacing="-2">${escXml(v0)}</text>
      <text x="566" y="508" fill="rgba(255,255,255,0.62)" font-size="20" font-weight="500">${escXml(truncateToWidth(b0.sub, 236, 20))}</text>

      <rect x="844" y="148" width="292" height="190" rx="20" fill="url(#${idPrefix}-tm-1)" stroke="${palette[1].stroke}" stroke-width="1.4"/>
      <text x="872" y="188" fill="rgba(255,255,255,0.88)" font-size="${l1Size}" font-weight="600">${escXml(truncateToWidth(b1.label, 186, l1Size))}</text>
      <text x="1108" y="188" fill="rgba(255,255,255,0.56)" font-size="20" font-weight="600" text-anchor="end">${b1.pct}%</text>
      <text x="872" y="276" fill="#ffffff" font-size="${fitFontSize(v1, 44, 236, 32)}" font-weight="800" letter-spacing="-1.5">${escXml(v1)}</text>
      <text x="872" y="312" fill="rgba(255,255,255,0.60)" font-size="19" font-weight="500">${escXml(truncateToWidth(b1.sub, 236, 19))}</text>

      <rect x="844" y="352" width="292" height="188" rx="20" fill="url(#${idPrefix}-tm-2)" stroke="${palette[2].stroke}" stroke-width="1.4"/>
      <text x="872" y="392" fill="rgba(255,255,255,0.88)" font-size="${l2Size}" font-weight="600">${escXml(truncateToWidth(b2.label, 186, l2Size))}</text>
      <text x="1108" y="392" fill="rgba(255,255,255,0.56)" font-size="20" font-weight="600" text-anchor="end">${b2.pct}%</text>
      <text x="872" y="478" fill="#ffffff" font-size="${fitFontSize(v2, 44, 236, 32)}" font-weight="800" letter-spacing="-1.5">${escXml(v2)}</text>
      <text x="872" y="514" fill="rgba(255,255,255,0.60)" font-size="19" font-weight="500">${escXml(truncateToWidth(b2.sub, 236, 19))}</text>
    `;
  } else {
    const [b0, b1, b2, b3] = buckets;
    const v0 = formatCompactSize(b0.bytes);
    const v1 = formatCompactSize(b1.bytes);
    const v2 = formatCompactSize(b2.bytes);
    const v3 = formatCompactSize(b3.bytes);
    const l0Size = fitFontSize(b0.label, 24, 186, 18);
    const l1Size = fitFontSize(b1.label, 22, 186, 17);
    const l2Size = fitFontSize(b2.label, 20, 140, 15);
    const l3Size = fitFontSize(b3.label, 20, 140, 15);
    const v2Size = fitFontSize(v2, 30, 102, 22);
    const v3Size = fitFontSize(v3, 30, 102, 22);
    tilesSvg = `
      <rect x="538" y="148" width="292" height="392" rx="20" fill="url(#${idPrefix}-tm-0)" stroke="${palette[0].stroke}" stroke-width="1.4"/>
      <text x="566" y="192" fill="rgba(255,255,255,0.88)" font-size="${l0Size}" font-weight="600">${escXml(truncateToWidth(b0.label, 186, l0Size))}</text>
      <text x="802" y="192" fill="rgba(255,255,255,0.56)" font-size="21" font-weight="600" text-anchor="end">${b0.pct}%</text>
      <text x="566" y="468" fill="#ffffff" font-size="${fitFontSize(v0, 54, 236, 36)}" font-weight="800" letter-spacing="-2">${escXml(v0)}</text>
      <text x="566" y="508" fill="rgba(255,255,255,0.62)" font-size="20" font-weight="500">${escXml(truncateToWidth(b0.sub, 236, 20))}</text>

      <rect x="844" y="148" width="292" height="196" rx="20" fill="url(#${idPrefix}-tm-1)" stroke="${palette[1].stroke}" stroke-width="1.4"/>
      <text x="872" y="190" fill="rgba(255,255,255,0.88)" font-size="${l1Size}" font-weight="600">${escXml(truncateToWidth(b1.label, 186, l1Size))}</text>
      <text x="1108" y="190" fill="rgba(255,255,255,0.56)" font-size="20" font-weight="600" text-anchor="end">${b1.pct}%</text>
      <text x="872" y="280" fill="#ffffff" font-size="${fitFontSize(v1, 44, 236, 32)}" font-weight="800" letter-spacing="-1.5">${escXml(v1)}</text>
      <text x="872" y="316" fill="rgba(255,255,255,0.60)" font-size="19" font-weight="500">${escXml(truncateToWidth(b1.sub, 236, 19))}</text>

      <rect x="844" y="358" width="292" height="84" rx="16" fill="url(#${idPrefix}-tm-2)" stroke="${palette[2].stroke}" stroke-width="1.4"/>
      <text x="870" y="394" fill="rgba(255,255,255,0.88)" font-size="${l2Size}" font-weight="600">${escXml(truncateToWidth(b2.label, 140, l2Size))}</text>
      <text x="870" y="423" fill="rgba(255,255,255,0.56)" font-size="16" font-weight="500">${escXml(truncateToWidth(b2.sub, 140, 16))}</text>
      <text x="1110" y="411" fill="#ffffff" font-size="${v2Size}" font-weight="800" letter-spacing="-1" text-anchor="end">${escXml(v2)}</text>

      <rect x="844" y="456" width="292" height="84" rx="16" fill="url(#${idPrefix}-tm-3)" stroke="${palette[3].stroke}" stroke-width="1.4"/>
      <text x="870" y="492" fill="rgba(255,255,255,0.88)" font-size="${l3Size}" font-weight="600">${escXml(truncateToWidth(b3.label, 140, l3Size))}</text>
      <text x="870" y="521" fill="rgba(255,255,255,0.56)" font-size="16" font-weight="500">${escXml(truncateToWidth(b3.sub, 140, 16))}</text>
      <text x="1110" y="509" fill="#ffffff" font-size="${v3Size}" font-weight="800" letter-spacing="-1" text-anchor="end">${escXml(v3)}</text>
    `;
  }

  return `<svg width="${SHARE_CARD_WIDTH}" height="${SHARE_CARD_HEIGHT}" viewBox="0 0 ${SHARE_CARD_WIDTH} ${SHARE_CARD_HEIGHT}" xmlns="http://www.w3.org/2000/svg" font-family='${FONT_SANS}'>
    <defs>
      <linearGradient id="${idPrefix}-bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#0f1214"/>
        <stop offset="55%" stop-color="#090a0c"/>
        <stop offset="100%" stop-color="#0d1015"/>
      </linearGradient>
      <radialGradient id="${idPrefix}-glow1" cx="18%" cy="20%" r="48%">
        <stop offset="0%" stop-color="${vm.isClean ? "#10b981" : "#f59e0b"}" stop-opacity="0.15"/>
        <stop offset="100%" stop-color="#090a0c" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="${idPrefix}-glow2" cx="85%" cy="85%" r="45%">
        <stop offset="0%" stop-color="#10b981" stop-opacity="0.11"/>
        <stop offset="100%" stop-color="#090a0c" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="${idPrefix}-icon" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#2c2c32"/>
        <stop offset="100%" stop-color="#09090b"/>
      </linearGradient>
      ${tileGradients}
    </defs>

    <rect width="1200" height="675" fill="url(#${idPrefix}-bg)"/>
    <rect width="1200" height="675" fill="url(#${idPrefix}-glow1)"/>
    <rect width="1200" height="675" fill="url(#${idPrefix}-glow2)"/>

    ${unbloatIcon(64, 46, `${idPrefix}-icon`, 44)}
    <text x="124" y="77" fill="#ffffff" font-size="28" font-weight="700" letter-spacing="-0.6">Unbloat</text>
    <text x="242" y="76" fill="rgba(255,255,255,0.40)" font-size="21" font-weight="500">·  ${escXml(t.cardSubtitle)}</text>
    <text x="1136" y="76" fill="rgba(255,255,255,0.52)" font-size="21" font-weight="500" text-anchor="end">${escXml(topRight)}</text>
    <line x1="64" y1="114" x2="1136" y2="114" stroke="rgba(255,255,255,0.08)" stroke-width="1"/>

    <rect x="64" y="156" width="${eyebrowW}" height="38" rx="19" fill="${accentBg}" stroke="${accentBd}" stroke-width="1.2"/>
    <text x="${64 + eyebrowW / 2}" y="182" fill="${accent}" font-size="${eyebrowFontSize}" font-weight="600" text-anchor="middle">${escXml(eyebrow)}</text>

    <text x="60" y="330" fill="#ffffff" font-size="${heroFontSize}" font-weight="800" letter-spacing="${heroLetterSpacing}">${escXml(vm.hero.value)}<tspan dx="12" fill="rgba(255,255,255,0.42)" font-size="${heroUnitSize}" font-weight="700" letter-spacing="0">${escXml(vm.hero.unit)}</tspan></text>

    <text x="64" y="394" fill="rgba(255,255,255,0.84)" font-size="${freeLineFontSize}" font-weight="600">${escXml(freeLine)}</text>

    <rect x="64" y="454" width="440" height="56" rx="14" fill="${protBg}" stroke="${protStroke}" stroke-width="1.2"/>
    ${hasProtected ? lockIcon(86, 470, "#d8b4fe") : shieldCheckIcon(86, 471, "#6ee7b7")}
    <text x="118" y="489" fill="${protFill}" font-size="${protFontSize}" font-weight="500">${escXml(protText)}</text>

    ${tilesSvg}

    <line x1="64" y1="578" x2="1136" y2="578" stroke="rgba(255,255,255,0.08)" stroke-width="1"/>
    <text x="64" y="624" fill="rgba(255,255,255,0.50)" font-size="${footerTextFontSize}" font-weight="500">${escXml(t.cardFooterA)}</text>
    <rect x="784" y="596" width="352" height="42" rx="10" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.12)" stroke-width="1.2"/>
    <text x="960" y="624" fill="rgba(255,255,255,0.84)" font-size="19" font-weight="600" font-family='${FONT_MONO}' text-anchor="middle">brew install --cask unbloat</text>
  </svg>`;
}

function computeRadialArcLengths(bytesList: number[], usable: number, minLen = 8): number[] {
  const n = bytesList.length;
  if (n === 0) return [];
  const total = bytesList.reduce((s, b) => s + b, 0);
  if (total <= 0) return bytesList.map(() => usable / n);

  const lens = bytesList.map((b) => (b / total) * usable);
  let deficit = 0;
  for (let i = 0; i < n; i++) {
    if (lens[i] < minLen) {
      deficit += minLen - lens[i];
      lens[i] = minLen;
    }
  }
  if (deficit > 0) {
    // Borrow proportionally from segments strictly above minLen
    const surplusTotal = lens.reduce((s, l) => s + Math.max(0, l - minLen), 0);
    if (surplusTotal > 0) {
      for (let i = 0; i < n; i++) {
        const surplus = Math.max(0, lens[i] - minLen);
        if (surplus > 0) {
          lens[i] -= deficit * (surplus / surplusTotal);
        }
      }
    }
  }
  return lens;
}

function renderRadialCard(vm: ShareCardViewModel, t: UiMessages, idPrefix: string): string {
  const colors = vm.isClean ? RADIAL_CLEAN_COLORS : RADIAL_SCAN_COLORS;
  const items = vm.summaryBuckets;
  const r = 146;
  const C = 2 * Math.PI * r;
  // stroke-width=26 adds 13px round cap overhang at each end (26px total per arc).
  // gap=46 leaves an exact 20px visual clearance between neighboring arc caps.
  const gap = 46;

  let arcs = "";
  if (items.length === 0) {
    arcs = `<circle cx="272" cy="346" r="${r}" fill="none" stroke="rgba(16,185,129,0.55)" stroke-width="26"/>`;
  } else if (items.length === 1) {
    arcs = `<circle cx="272" cy="346" r="${r}" fill="none" stroke="${colors[0]}" stroke-width="26"/>`;
  } else {
    const usable = C - gap * items.length;
    const lengths = computeRadialArcLengths(
      items.map((it) => it.bytes),
      usable,
      8
    );
    let offset = 0;
    arcs = items
      .map((_it, idx) => {
        const len = lengths[idx];
        const color = colors[idx % colors.length];
        const el = `<circle cx="272" cy="346" r="${r}" fill="none" stroke="${color}" stroke-width="26" stroke-linecap="round" stroke-dasharray="${len.toFixed(1)} ${(C - len).toFixed(1)}" stroke-dashoffset="${(-offset).toFixed(1)}"/>`;
        offset += len + gap;
        return el;
      })
      .join("");
  }

  const topRight = vm.isClean ? t.cardTopCleaned : t.cardTopUsed(vm.usedPct);
  const tagColor = vm.isClean ? "#34d399" : "#fcd34d";
  const tagBg = vm.isClean ? "rgba(16,185,129,0.16)" : "rgba(245,158,11,0.16)";
  const tagBd = vm.isClean ? "rgba(52,211,153,0.36)" : "rgba(251,191,36,0.36)";
  const ringLabel = vm.isClean ? t.cardRingCleanLabel : t.cardRingScanLabel;
  const ringLabelSize = fitFontSize(ringLabel, 17, 148, 13);
  const ringPillW = clamp(Math.round(estimateTextWidth(ringLabel, ringLabelSize) + 34), 98, 176);

  const heroLen = vm.hero.value.length;
  const heroSize = heroLen <= 4 ? 78 : heroLen === 5 ? 66 : 56;

  const title1 = vm.isClean ? t.cardRadialCleanTitle1 : t.cardRadialScanTitle1;
  const title2 = vm.isClean
    ? t.cardRadialCleanTitle2(formatCompactSize(vm.heroBytes))
    : t.cardRadialScanTitle2;
  const title1Size = fitFontSize(title1, 40, 596, 28);
  const title2Size = fitFontSize(title2, 32, 596, 22);

  let rowsSvg = "";
  if (items.length === 0) {
    rowsSvg = `
      <rect x="540" y="290" width="596" height="156" rx="16" fill="rgba(16,185,129,0.08)" stroke="rgba(52,211,153,0.28)" stroke-width="1.2"/>
      <text x="572" y="352" fill="#ffffff" font-size="26" font-weight="700">${escXml(t.cardEmptyTitle)}</text>
      <text x="572" y="392" fill="rgba(255,255,255,0.58)" font-size="20" font-weight="500">${escXml(truncateToWidth(t.cardEmptySub, 532, 20))}</text>
    `;
  } else {
    const startY = items.length === 1 ? 372 : items.length === 2 ? 334 : 304;
    const stepY = items.length === 2 ? 96 : 78;
    rowsSvg = items
      .map((it, idx) => {
        const y = startY + idx * stepY;
        const color = colors[idx % colors.length];
        const val = formatCompactSize(it.bytes);
        const subText = it.tags.slice(0, 3).join(" / ") || it.sub;
        return `
          <rect x="540" y="${y - 24}" width="7" height="44" rx="3.5" fill="${color}"/>
          <text x="566" y="${y - 2}" fill="#ffffff" font-size="25" font-weight="600">${escXml(truncateToWidth(it.label, 380, 25))}</text>
          <text x="566" y="${y + 24}" fill="rgba(255,255,255,0.48)" font-size="19" font-weight="500">${escXml(truncateToWidth(subText, 380, 19))}</text>
          <text x="1136" y="${y + 8}" fill="#ffffff" font-size="34" font-weight="800" letter-spacing="-1" text-anchor="end">${escXml(val)}</text>
        `;
      })
      .join("");
  }

  const hasProtected = vm.protectedBytes > 0;
  const protText = hasProtected
    ? vm.isClean
      ? t.cardProtectedClean(formatCompactSize(vm.protectedBytes))
      : t.cardProtectedScan(formatCompactSize(vm.protectedBytes))
    : t.cardSafetyFallback;
  const protFontSize = fitFontSize(protText, 19, 520, 15);
  const protBg = hasProtected ? "rgba(168,85,247,0.11)" : "rgba(16,185,129,0.11)";
  const protStroke = hasProtected ? "rgba(192,132,252,0.28)" : "rgba(52,211,153,0.28)";
  const protFill = hasProtected ? "#e9d5ff" : "#a7f3d0";

  return `<svg width="${SHARE_CARD_WIDTH}" height="${SHARE_CARD_HEIGHT}" viewBox="0 0 ${SHARE_CARD_WIDTH} ${SHARE_CARD_HEIGHT}" xmlns="http://www.w3.org/2000/svg" font-family='${FONT_SANS}'>
    <defs>
      <linearGradient id="${idPrefix}-bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#111319"/>
        <stop offset="100%" stop-color="#07080b"/>
      </linearGradient>
      <radialGradient id="${idPrefix}-glow1" cx="23%" cy="51%" r="36%">
        <stop offset="0%" stop-color="#10b981" stop-opacity="0.18"/>
        <stop offset="100%" stop-color="#07080b" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="${idPrefix}-glow2" cx="84%" cy="18%" r="34%">
        <stop offset="0%" stop-color="#a855f7" stop-opacity="0.13"/>
        <stop offset="100%" stop-color="#07080b" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="${idPrefix}-icon" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#2c2c32"/>
        <stop offset="100%" stop-color="#09090b"/>
      </linearGradient>
      <filter id="${idPrefix}-ringGlow" x="-25%" y="-25%" width="150%" height="150%">
        <feGaussianBlur stdDeviation="6.5" result="blur"/>
        <feMerge>
          <feMergeNode in="blur"/>
          <feMergeNode in="SourceGraphic"/>
        </feMerge>
      </filter>
    </defs>

    <rect width="1200" height="675" fill="url(#${idPrefix}-bg)"/>
    <rect width="1200" height="675" fill="url(#${idPrefix}-glow1)"/>
    <rect width="1200" height="675" fill="url(#${idPrefix}-glow2)"/>

    ${unbloatIcon(64, 46, `${idPrefix}-icon`, 44)}
    <text x="124" y="77" fill="#ffffff" font-size="28" font-weight="700" letter-spacing="-0.6">Unbloat</text>
    <text x="1136" y="76" fill="rgba(255,255,255,0.50)" font-size="21" font-weight="500" text-anchor="end">${escXml(topRight)}</text>

    <circle cx="272" cy="346" r="174" fill="none" stroke="rgba(255,255,255,0.08)" stroke-width="1.5" stroke-dasharray="3 10"/>
    <circle cx="272" cy="346" r="146" fill="none" stroke="rgba(255,255,255,0.07)" stroke-width="26"/>
    <g transform="rotate(-90 272 346)" filter="url(#${idPrefix}-ringGlow)">
      ${arcs}
    </g>

    <text x="272" y="346" fill="#ffffff" font-size="${heroSize}" font-weight="800" letter-spacing="-3.5" text-anchor="middle">${escXml(vm.hero.value)}</text>
    <text x="272" y="382" fill="rgba(255,255,255,0.48)" font-size="24" font-weight="700" text-anchor="middle">${escXml(vm.hero.unit)}</text>
    <rect x="${272 - ringPillW / 2}" y="400" width="${ringPillW}" height="32" rx="16" fill="${tagBg}" stroke="${tagBd}" stroke-width="1.2"/>
    <text x="272" y="422" fill="${tagColor}" font-size="${ringLabelSize}" font-weight="700" text-anchor="middle">${escXml(ringLabel)}</text>

    <text x="540" y="186" fill="#ffffff" font-size="${title1Size}" font-weight="800" letter-spacing="-1.2">${escXml(title1)}</text>
    <text x="540" y="232" fill="rgba(255,255,255,0.48)" font-size="${title2Size}" font-weight="600" letter-spacing="-0.8">${escXml(title2)}</text>

    ${rowsSvg}

    <rect x="540" y="498" width="596" height="48" rx="12" fill="${protBg}" stroke="${protStroke}" stroke-width="1.2"/>
    ${hasProtected ? lockIcon(562, 511, "#d8b4fe") : shieldCheckIcon(562, 512, "#6ee7b7")}
    <text x="594" y="529" fill="${protFill}" font-size="${protFontSize}" font-weight="500">${escXml(protText)}</text>

    <line x1="64" y1="582" x2="1136" y2="582" stroke="rgba(255,255,255,0.08)" stroke-width="1"/>
    <text x="64" y="626" fill="rgba(255,255,255,0.50)" font-size="20" font-weight="500">${escXml(t.cardFooterShort)}</text>
    <text x="1136" y="626" fill="rgba(255,255,255,0.78)" font-size="20" font-weight="600" font-family='${FONT_MONO}' text-anchor="end">ljinkai.github.io/unbloat</text>
  </svg>`;
}

function renderSwissCard(vm: ShareCardViewModel, t: UiMessages, idPrefix: string): string {
  const colors = vm.isClean ? SWISS_CLEAN_COLORS : SWISS_SCAN_COLORS;
  const cols = vm.summaryBuckets;

  const metaRight = vm.isClean
    ? t.cardSwissMetaClean
    : t.cardSwissMetaScan(vm.usedPct, vm.elapsedSec);
  const rightTop = vm.isClean ? t.cardSwissRightCleanTop : t.cardSwissRightScanTop;
  const rightVal = formatCompactSize(vm.freeAfterBytes);
  const protLabel = vm.protectedBytes > 0 ? formatCompactSize(vm.protectedBytes) : null;
  const rightSub = vm.isClean
    ? t.cardSwissRightCleanSub(vm.itemCount, protLabel)
    : t.cardSwissRightScanSub(vm.itemCount, protLabel);
  const rightSubSize = fitFontSize(rightSub, 20, 520, 15);

  const heroLen = vm.hero.value.length;
  const heroFontSize = heroLen <= 4 ? 160 : heroLen === 5 ? 136 : 116;
  const heroUnitSize = heroLen <= 4 ? 50 : heroLen === 5 ? 44 : 38;
  const heroLetterSpacing = heroLen <= 4 ? -7 : -5;

  let rulerContent = "";
  if (cols.length === 0) {
    rulerContent = `
      <rect x="96" y="394" width="1008" height="28" rx="6" fill="rgba(16,185,129,0.22)"/>
      <text x="96" y="476" fill="#09090b" font-size="30" font-weight="800">${escXml(t.cardEmptyTitle)}</text>
      <text x="96" y="512" fill="#52525b" font-size="20" font-weight="500">${escXml(truncateToWidth(t.cardEmptySub, 980, 20))}</text>
    `;
  } else {
    const barW = 1008;
    const gap = 6;
    const usable = barW - gap * (cols.length - 1);
    const widths = computeRadialArcLengths(
      cols.map((c) => c.bytes),
      usable,
      14
    );
    let cx = 96;
    const segs = cols
      .map((_c, idx) => {
        const w = widths[idx];
        const color = colors[idx % colors.length];
        const rect = `<rect x="${cx.toFixed(1)}" y="394" width="${w.toFixed(1)}" height="28" rx="6" fill="${color}"/>`;
        cx += w + gap;
        return rect;
      })
      .join("");

    const colSpan = cols.length === 1 ? 1008 : cols.length === 2 ? 504 : 344;
    const colsSvg = cols
      .map((c, idx) => {
        const x = 96 + idx * colSpan;
        const color = colors[idx % colors.length];
        const val = formatCompactSize(c.bytes);
        const maxLabelW = colSpan - 44;
        const valFontSize = fitFontSize(val, 40, colSpan - 80, 28);
        return `
          <rect x="${x}" y="452" width="14" height="14" rx="3.5" fill="${color}"/>
          <text x="${x + 24}" y="466" fill="#52525b" font-size="21" font-weight="600">${escXml(truncateToWidth(c.label, maxLabelW, 21))}</text>
          <text x="${x}" y="515" fill="#09090b" font-size="${valFontSize}" font-weight="800" letter-spacing="-1.5">${escXml(val)}<tspan dx="12" fill="#a1a1aa" font-size="21" font-weight="600" letter-spacing="0">${c.pct}%</tspan></text>
        `;
      })
      .join("");

    rulerContent = `${segs}${colsSvg}`;
  }

  return `<svg width="${SHARE_CARD_WIDTH}" height="${SHARE_CARD_HEIGHT}" viewBox="0 0 ${SHARE_CARD_WIDTH} ${SHARE_CARD_HEIGHT}" xmlns="http://www.w3.org/2000/svg" font-family='${FONT_SANS}'>
    <defs>
      <pattern id="${idPrefix}-dotGrid" width="24" height="24" patternUnits="userSpaceOnUse">
        <circle cx="2" cy="2" r="1.4" fill="rgba(0,0,0,0.09)"/>
      </pattern>
      <linearGradient id="${idPrefix}-icon" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#2c2c32"/>
        <stop offset="100%" stop-color="#09090b"/>
      </linearGradient>
    </defs>

    <rect width="1200" height="675" fill="#f5f5f2"/>
    <rect width="1200" height="675" fill="url(#${idPrefix}-dotGrid)"/>

    <circle cx="72" cy="70" r="6" fill="#10b981"/>
    <text x="90" y="77" fill="#18181b" font-size="20" font-weight="700" font-family='${FONT_MONO}' letter-spacing="1">${escXml(t.cardSwissHeader)}</text>
    <text x="1136" y="77" fill="#52525b" font-size="20" font-weight="600" font-family='${FONT_MONO}' letter-spacing="0.6" text-anchor="end">${escXml(metaRight)}</text>
    <line x1="64" y1="104" x2="1136" y2="104" stroke="#18181b" stroke-width="2.5"/>

    <text x="60" y="294" fill="#09090b" font-size="${heroFontSize}" font-weight="800" letter-spacing="${heroLetterSpacing}">${escXml(vm.hero.value)}<tspan dx="14" fill="#71717a" font-size="${heroUnitSize}" font-weight="700" letter-spacing="0">${escXml(vm.hero.unit)}</tspan></text>

    <text x="1136" y="196" fill="#71717a" font-size="22" font-weight="600" text-anchor="end">${escXml(rightTop)}</text>
    <text x="1136" y="262" fill="#09090b" font-size="56" font-weight="800" letter-spacing="-2" text-anchor="end">${escXml(rightVal)}</text>
    <text x="1136" y="302" fill="#52525b" font-size="${rightSubSize}" font-weight="500" text-anchor="end">${escXml(rightSub)}</text>

    <rect x="64" y="360" width="1072" height="184" rx="20" fill="#ffffff" stroke="rgba(0,0,0,0.12)" stroke-width="1.5"/>
    ${rulerContent}

    ${unbloatIcon(64, 582, `${idPrefix}-icon`, 46)}
    <text x="126" y="606" fill="#09090b" font-size="24" font-weight="800" letter-spacing="-0.5">Unbloat</text>
    <text x="126" y="630" fill="#52525b" font-size="18" font-weight="500">${escXml(t.cardFooterShort)}</text>

    <rect x="780" y="584" width="356" height="44" rx="10" fill="#ffffff" stroke="#18181b" stroke-width="2"/>
    <text x="958" y="613" fill="#09090b" font-size="19" font-weight="700" font-family='${FONT_MONO}' text-anchor="middle">brew install --cask unbloat</text>
  </svg>`;
}

function renderPortraitBentoCard(
  vm: ShareCardViewModel,
  t: UiMessages,
  idPrefix: string
): string {
  const accent = vm.isClean ? "#34d399" : "#fbbf24";
  const accentBg = vm.isClean ? "rgba(16,185,129,0.16)" : "rgba(245,158,11,0.16)";
  const accentBd = vm.isClean ? "rgba(52,211,153,0.36)" : "rgba(251,191,36,0.36)";
  const palette = vm.isClean ? BENTO_CLEAN_PALETTE : BENTO_SCAN_PALETTE;
  const buckets = vm.bentoBuckets;

  const topRight = vm.isClean ? t.cardTopCleaned : t.cardTopUsed(vm.usedPct);
  const topRightSize = fitFontSize(topRight, 22, 500, 17);

  const eyebrow = vm.isClean ? t.cardCleanEyebrow : t.cardScanEyebrow;
  const eyebrowSize = fitFontSize(eyebrow, 21, 410, 16);
  const eyebrowW = clamp(Math.round(estimateTextWidth(eyebrow, eyebrowSize) + 52), 196, 460);

  const heroLen = vm.hero.value.length;
  const heroFontSize = heroLen <= 4 ? 148 : heroLen === 5 ? 128 : 108;
  const heroUnitSize = heroLen <= 4 ? 48 : heroLen === 5 ? 42 : 38;
  const heroLetterSpacing = heroLen <= 4 ? -6 : -4.5;

  const freeLine = t.cardFreeTransition(
    formatCompactSize(vm.freeBeforeBytes),
    formatCompactSize(vm.freeAfterBytes)
  );
  const freeLineSize = fitFontSize(freeLine, 26, 780, 19);

  const hasProtected = vm.protectedBytes > 0;
  const protText = hasProtected
    ? vm.isClean
      ? t.cardProtectedClean(formatCompactSize(vm.protectedBytes))
      : t.cardProtectedScan(formatCompactSize(vm.protectedBytes))
    : t.cardSafetyFallback;
  const protSize = fitFontSize(protText, 22, 696, 16);
  const protBg = hasProtected ? "rgba(168,85,247,0.11)" : "rgba(16,185,129,0.11)";
  const protStroke = hasProtected ? "rgba(192,132,252,0.28)" : "rgba(52,211,153,0.28)";
  const protFill = hasProtected ? "#e9d5ff" : "#a7f3d0";

  const footerSize = fitFontSize(t.cardFooterShort, 22, 392, 16);

  const tileGradients = buckets
    .map((_b, i) => {
      const p = palette[i % palette.length];
      return `<linearGradient id="${idPrefix}-tm-${i}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${p.c1}" stop-opacity="0.34"/>
        <stop offset="100%" stop-color="${p.c2}" stop-opacity="0.18"/>
      </linearGradient>`;
    })
    .join("");

  let tilesSvg = "";
  if (buckets.length === 0) {
    tilesSvg = `
      <rect x="60" y="520" width="780" height="520" rx="22" fill="rgba(16,185,129,0.10)" stroke="rgba(52,211,153,0.34)" stroke-width="1.5"/>
      <g transform="translate(418, 696)">
        <circle cx="32" cy="32" r="32" fill="rgba(16,185,129,0.18)" stroke="rgba(52,211,153,0.45)" stroke-width="1.6"/>
        <path d="M19 32.5 L28 41.5 L45 24" fill="none" stroke="#34d399" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
      </g>
      <text x="450" y="814" fill="#ffffff" font-size="34" font-weight="700" text-anchor="middle">${escXml(t.cardEmptyTitle)}</text>
      <text x="450" y="856" fill="rgba(255,255,255,0.58)" font-size="22" font-weight="500" text-anchor="middle">${escXml(truncateToWidth(t.cardEmptySub, 680, 22))}</text>
    `;
  } else if (buckets.length === 1) {
    const b0 = buckets[0];
    const v0 = formatCompactSize(b0.bytes);
    tilesSvg = `
      <rect x="60" y="520" width="780" height="520" rx="22" fill="url(#${idPrefix}-tm-0)" stroke="${palette[0].stroke}" stroke-width="1.5"/>
      <text x="96" y="578" fill="rgba(255,255,255,0.90)" font-size="32" font-weight="700">${escXml(truncateToWidth(b0.label, 560, 32))}</text>
      <text x="804" y="578" fill="rgba(255,255,255,0.58)" font-size="26" font-weight="600" text-anchor="end">100%</text>
      <text x="96" y="944" fill="#ffffff" font-size="84" font-weight="800" letter-spacing="-3">${escXml(v0)}</text>
      <text x="96" y="996" fill="rgba(255,255,255,0.66)" font-size="24" font-weight="500">${escXml(truncateToWidth(b0.tags.slice(0, 4).join(" · ") || b0.sub, 680, 24))}</text>
    `;
  } else if (buckets.length === 2) {
    tilesSvg = buckets
      .map((b, i) => {
        const y = i === 0 ? 520 : 788;
        const val = formatCompactSize(b.bytes);
        const lSize = fitFontSize(b.label, 28, 460, 22);
        return `
          <rect x="60" y="${y}" width="780" height="252" rx="22" fill="url(#${idPrefix}-tm-${i})" stroke="${palette[i].stroke}" stroke-width="1.5"/>
          <text x="92" y="${y + 52}" fill="rgba(255,255,255,0.90)" font-size="${lSize}" font-weight="700">${escXml(truncateToWidth(b.label, 460, lSize))}</text>
          <text x="92" y="${y + 92}" fill="rgba(255,255,255,0.62)" font-size="22" font-weight="500">${escXml(truncateToWidth(b.sub, 440, 22))}</text>
          <text x="808" y="${y + 52}" fill="rgba(255,255,255,0.58)" font-size="24" font-weight="600" text-anchor="end">${b.pct}%</text>
          <text x="808" y="${y + 210}" fill="#ffffff" font-size="68" font-weight="800" letter-spacing="-2" text-anchor="end">${escXml(val)}</text>
        `;
      })
      .join("");
  } else if (buckets.length === 3) {
    const [b0, b1, b2] = buckets;
    const v0 = formatCompactSize(b0.bytes);
    const v1 = formatCompactSize(b1.bytes);
    const v2 = formatCompactSize(b2.bytes);
    const l0 = fitFontSize(b0.label, 28, 460, 22);
    const l1 = fitFontSize(b1.label, 25, 250, 19);
    const l2 = fitFontSize(b2.label, 25, 250, 19);
    tilesSvg = `
      <rect x="60" y="520" width="780" height="236" rx="22" fill="url(#${idPrefix}-tm-0)" stroke="${palette[0].stroke}" stroke-width="1.5"/>
      <text x="92" y="572" fill="rgba(255,255,255,0.90)" font-size="${l0}" font-weight="700">${escXml(truncateToWidth(b0.label, 460, l0))}</text>
      <text x="92" y="610" fill="rgba(255,255,255,0.62)" font-size="22" font-weight="500">${escXml(truncateToWidth(b0.sub, 440, 22))}</text>
      <text x="808" y="572" fill="rgba(255,255,255,0.58)" font-size="24" font-weight="600" text-anchor="end">${b0.pct}%</text>
      <text x="808" y="718" fill="#ffffff" font-size="64" font-weight="800" letter-spacing="-2" text-anchor="end">${escXml(v0)}</text>

      <rect x="60" y="772" width="382" height="268" rx="22" fill="url(#${idPrefix}-tm-1)" stroke="${palette[1].stroke}" stroke-width="1.5"/>
      <text x="90" y="820" fill="rgba(255,255,255,0.88)" font-size="${l1}" font-weight="700">${escXml(truncateToWidth(b1.label, 250, l1))}</text>
      <text x="412" y="820" fill="rgba(255,255,255,0.56)" font-size="22" font-weight="600" text-anchor="end">${b1.pct}%</text>
      <text x="90" y="962" fill="#ffffff" font-size="${fitFontSize(v1, 52, 322, 38)}" font-weight="800" letter-spacing="-1.5">${escXml(v1)}</text>
      <text x="90" y="1002" fill="rgba(255,255,255,0.60)" font-size="20" font-weight="500">${escXml(truncateToWidth(b1.sub, 322, 20))}</text>

      <rect x="458" y="772" width="382" height="268" rx="22" fill="url(#${idPrefix}-tm-2)" stroke="${palette[2].stroke}" stroke-width="1.5"/>
      <text x="488" y="820" fill="rgba(255,255,255,0.88)" font-size="${l2}" font-weight="700">${escXml(truncateToWidth(b2.label, 250, l2))}</text>
      <text x="810" y="820" fill="rgba(255,255,255,0.56)" font-size="22" font-weight="600" text-anchor="end">${b2.pct}%</text>
      <text x="488" y="962" fill="#ffffff" font-size="${fitFontSize(v2, 52, 322, 38)}" font-weight="800" letter-spacing="-1.5">${escXml(v2)}</text>
      <text x="488" y="1002" fill="rgba(255,255,255,0.60)" font-size="20" font-weight="500">${escXml(truncateToWidth(b2.sub, 322, 20))}</text>
    `;
  } else {
    const [b0, b1, b2, b3] = buckets;
    const v0 = formatCompactSize(b0.bytes);
    const v1 = formatCompactSize(b1.bytes);
    const v2 = formatCompactSize(b2.bytes);
    const v3 = formatCompactSize(b3.bytes);
    const l0 = fitFontSize(b0.label, 28, 460, 22);
    const l1 = fitFontSize(b1.label, 25, 290, 19);
    const l2 = fitFontSize(b2.label, 25, 224, 18);
    const l3 = fitFontSize(b3.label, 25, 420, 19);
    tilesSvg = `
      <rect x="60" y="520" width="780" height="196" rx="22" fill="url(#${idPrefix}-tm-0)" stroke="${palette[0].stroke}" stroke-width="1.5"/>
      <text x="92" y="570" fill="rgba(255,255,255,0.90)" font-size="${l0}" font-weight="700">${escXml(truncateToWidth(b0.label, 460, l0))}</text>
      <text x="92" y="608" fill="rgba(255,255,255,0.62)" font-size="22" font-weight="500">${escXml(truncateToWidth(b0.sub, 420, 22))}</text>
      <text x="808" y="570" fill="rgba(255,255,255,0.58)" font-size="24" font-weight="600" text-anchor="end">${b0.pct}%</text>
      <text x="808" y="680" fill="#ffffff" font-size="${fitFontSize(v0, 64, 340, 44)}" font-weight="800" letter-spacing="-2" text-anchor="end">${escXml(v0)}</text>

      <rect x="60" y="732" width="416" height="188" rx="22" fill="url(#${idPrefix}-tm-1)" stroke="${palette[1].stroke}" stroke-width="1.5"/>
      <text x="90" y="778" fill="rgba(255,255,255,0.88)" font-size="${l1}" font-weight="700">${escXml(truncateToWidth(b1.label, 290, l1))}</text>
      <text x="446" y="778" fill="rgba(255,255,255,0.56)" font-size="22" font-weight="600" text-anchor="end">${b1.pct}%</text>
      <text x="90" y="856" fill="#ffffff" font-size="${fitFontSize(v1, 48, 356, 34)}" font-weight="800" letter-spacing="-1.5">${escXml(v1)}</text>
      <text x="90" y="894" fill="rgba(255,255,255,0.60)" font-size="20" font-weight="500">${escXml(truncateToWidth(b1.sub, 356, 20))}</text>

      <rect x="492" y="732" width="348" height="188" rx="22" fill="url(#${idPrefix}-tm-2)" stroke="${palette[2].stroke}" stroke-width="1.5"/>
      <text x="522" y="778" fill="rgba(255,255,255,0.88)" font-size="${l2}" font-weight="700">${escXml(truncateToWidth(b2.label, 224, l2))}</text>
      <text x="810" y="778" fill="rgba(255,255,255,0.56)" font-size="22" font-weight="600" text-anchor="end">${b2.pct}%</text>
      <text x="522" y="856" fill="#ffffff" font-size="${fitFontSize(v2, 48, 288, 34)}" font-weight="800" letter-spacing="-1.5">${escXml(v2)}</text>
      <text x="522" y="894" fill="rgba(255,255,255,0.60)" font-size="20" font-weight="500">${escXml(truncateToWidth(b2.sub, 288, 20))}</text>

      <rect x="60" y="936" width="780" height="104" rx="20" fill="url(#${idPrefix}-tm-3)" stroke="${palette[3].stroke}" stroke-width="1.5"/>
      <text x="92" y="980" fill="rgba(255,255,255,0.88)" font-size="${l3}" font-weight="700">${escXml(truncateToWidth(b3.label, 420, l3))}</text>
      <text x="92" y="1014" fill="rgba(255,255,255,0.58)" font-size="20" font-weight="500">${escXml(truncateToWidth(b3.sub, 420, 20))}</text>
      <text x="808" y="998" fill="#ffffff" font-size="${fitFontSize(v3, 40, 240, 30)}" font-weight="800" letter-spacing="-1.2" text-anchor="end">${escXml(v3)}<tspan dx="12" fill="rgba(255,255,255,0.52)" font-size="22" font-weight="600" letter-spacing="0">${b3.pct}%</tspan></text>
    `;
  }

  return `<svg width="${SHARE_CARD_PORTRAIT_WIDTH}" height="${SHARE_CARD_PORTRAIT_HEIGHT}" viewBox="0 0 ${SHARE_CARD_PORTRAIT_WIDTH} ${SHARE_CARD_PORTRAIT_HEIGHT}" xmlns="http://www.w3.org/2000/svg" font-family='${FONT_SANS}'>
    <defs>
      <linearGradient id="${idPrefix}-bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#101316"/>
        <stop offset="55%" stop-color="#090a0c"/>
        <stop offset="100%" stop-color="#0e1117"/>
      </linearGradient>
      <radialGradient id="${idPrefix}-glow1" cx="20%" cy="14%" r="50%">
        <stop offset="0%" stop-color="${vm.isClean ? "#10b981" : "#f59e0b"}" stop-opacity="0.16"/>
        <stop offset="100%" stop-color="#090a0c" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="${idPrefix}-glow2" cx="85%" cy="82%" r="48%">
        <stop offset="0%" stop-color="#10b981" stop-opacity="0.12"/>
        <stop offset="100%" stop-color="#090a0c" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="${idPrefix}-icon" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#2c2c32"/>
        <stop offset="100%" stop-color="#09090b"/>
      </linearGradient>
      ${tileGradients}
    </defs>

    <rect width="900" height="1200" fill="url(#${idPrefix}-bg)"/>
    <rect width="900" height="1200" fill="url(#${idPrefix}-glow1)"/>
    <rect width="900" height="1200" fill="url(#${idPrefix}-glow2)"/>

    ${unbloatIcon(60, 54, `${idPrefix}-icon`, 48)}
    <text x="124" y="88" fill="#ffffff" font-size="31" font-weight="700" letter-spacing="-0.6">Unbloat</text>
    <text x="840" y="87" fill="rgba(255,255,255,0.52)" font-size="${topRightSize}" font-weight="500" text-anchor="end">${escXml(topRight)}</text>
    <line x1="60" y1="126" x2="840" y2="126" stroke="rgba(255,255,255,0.08)" stroke-width="1"/>

    <rect x="60" y="160" width="${eyebrowW}" height="42" rx="21" fill="${accentBg}" stroke="${accentBd}" stroke-width="1.3"/>
    <text x="${60 + eyebrowW / 2}" y="189" fill="${accent}" font-size="${eyebrowSize}" font-weight="600" text-anchor="middle">${escXml(eyebrow)}</text>

    <text x="56" y="344" fill="#ffffff" font-size="${heroFontSize}" font-weight="800" letter-spacing="${heroLetterSpacing}">${escXml(vm.hero.value)}<tspan dx="14" fill="rgba(255,255,255,0.44)" font-size="${heroUnitSize}" font-weight="700" letter-spacing="0">${escXml(vm.hero.unit)}</tspan></text>
    <text x="60" y="400" fill="rgba(255,255,255,0.84)" font-size="${freeLineSize}" font-weight="600">${escXml(freeLine)}</text>

    <rect x="60" y="432" width="780" height="58" rx="15" fill="${protBg}" stroke="${protStroke}" stroke-width="1.3"/>
    ${hasProtected ? lockIcon(84, 449, "#d8b4fe") : shieldCheckIcon(84, 450, "#6ee7b7")}
    <text x="120" y="469" fill="${protFill}" font-size="${protSize}" font-weight="500">${escXml(protText)}</text>

    ${tilesSvg}

    <line x1="60" y1="1082" x2="840" y2="1082" stroke="rgba(255,255,255,0.08)" stroke-width="1"/>
    <text x="60" y="1140" fill="rgba(255,255,255,0.52)" font-size="${footerSize}" font-weight="500">${escXml(t.cardFooterShort)}</text>
    <rect x="468" y="1108" width="372" height="48" rx="11" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.13)" stroke-width="1.2"/>
    <text x="654" y="1140" fill="rgba(255,255,255,0.86)" font-size="20" font-weight="600" font-family='${FONT_MONO}' text-anchor="middle">brew install --cask unbloat</text>
  </svg>`;
}

function renderPortraitRadialCard(
  vm: ShareCardViewModel,
  t: UiMessages,
  idPrefix: string
): string {
  const colors = vm.isClean ? RADIAL_CLEAN_COLORS : RADIAL_SCAN_COLORS;
  const items = vm.summaryBuckets;
  const r = 166;
  const C = 2 * Math.PI * r;
  // stroke-width=28 adds 14px round cap overhang on each end (28px total per arc).
  // gap=50 leaves an exact 22px crisp visual clearance between neighboring round caps.
  const gap = 50;

  let arcs = "";
  if (items.length === 0) {
    arcs = `<circle cx="450" cy="366" r="${r}" fill="none" stroke="rgba(16,185,129,0.55)" stroke-width="28"/>`;
  } else if (items.length === 1) {
    arcs = `<circle cx="450" cy="366" r="${r}" fill="none" stroke="${colors[0]}" stroke-width="28"/>`;
  } else {
    const usable = C - gap * items.length;
    const lengths = computeRadialArcLengths(
      items.map((it) => it.bytes),
      usable,
      10
    );
    let offset = 0;
    arcs = items
      .map((_it, idx) => {
        const len = lengths[idx];
        const color = colors[idx % colors.length];
        const el = `<circle cx="450" cy="366" r="${r}" fill="none" stroke="${color}" stroke-width="28" stroke-linecap="round" stroke-dasharray="${len.toFixed(1)} ${(C - len).toFixed(1)}" stroke-dashoffset="${(-offset).toFixed(1)}"/>`;
        offset += len + gap;
        return el;
      })
      .join("");
  }

  const topRight = vm.isClean ? t.cardTopCleaned : t.cardTopUsed(vm.usedPct);
  const topRightSize = fitFontSize(topRight, 22, 500, 17);

  const tagColor = vm.isClean ? "#34d399" : "#fcd34d";
  const tagBg = vm.isClean ? "rgba(16,185,129,0.16)" : "rgba(245,158,11,0.16)";
  const tagBd = vm.isClean ? "rgba(52,211,153,0.36)" : "rgba(251,191,36,0.36)";
  const ringLabel = vm.isClean ? t.cardRingCleanLabel : t.cardRingScanLabel;
  const ringLabelSize = fitFontSize(ringLabel, 20, 170, 14);
  const ringPillW = clamp(Math.round(estimateTextWidth(ringLabel, ringLabelSize) + 42), 116, 206);

  const heroLen = vm.hero.value.length;
  const heroSize = heroLen <= 4 ? 90 : heroLen === 5 ? 76 : 64;

  const title1 = vm.isClean ? t.cardRadialCleanTitle1 : t.cardRadialScanTitle1;
  const title2 = vm.isClean
    ? t.cardRadialCleanTitle2(formatCompactSize(vm.heroBytes))
    : t.cardRadialScanTitle2;
  const combinedHeadline = `${title1} · ${title2}`;
  const headlineSize = fitFontSize(combinedHeadline, 36, 780, 22);

  let rowsSvg = "";
  if (items.length === 0) {
    rowsSvg = `
      <rect x="64" y="688" width="772" height="252" rx="18" fill="rgba(16,185,129,0.08)" stroke="rgba(52,211,153,0.28)" stroke-width="1.3"/>
      <text x="450" y="800" fill="#ffffff" font-size="30" font-weight="700" text-anchor="middle">${escXml(t.cardEmptyTitle)}</text>
      <text x="450" y="844" fill="rgba(255,255,255,0.58)" font-size="22" font-weight="500" text-anchor="middle">${escXml(truncateToWidth(t.cardEmptySub, 680, 22))}</text>
    `;
  } else {
    const startY = items.length === 1 ? 808 : items.length === 2 ? 758 : 716;
    const stepY = items.length === 2 ? 108 : 88;
    rowsSvg = items
      .map((it, idx) => {
        const y = startY + idx * stepY;
        const color = colors[idx % colors.length];
        const val = formatCompactSize(it.bytes);
        const subText = it.tags.slice(0, 3).join(" / ") || it.sub;
        return `
          <rect x="64" y="${y - 26}" width="8" height="48" rx="4" fill="${color}"/>
          <text x="94" y="${y - 2}" fill="#ffffff" font-size="27" font-weight="600">${escXml(truncateToWidth(it.label, 520, 27))}</text>
          <text x="94" y="${y + 27}" fill="rgba(255,255,255,0.48)" font-size="20" font-weight="500">${escXml(truncateToWidth(subText, 520, 20))}</text>
          <text x="836" y="${y + 10}" fill="#ffffff" font-size="38" font-weight="800" letter-spacing="-1" text-anchor="end">${escXml(val)}</text>
        `;
      })
      .join("");
  }

  const hasProtected = vm.protectedBytes > 0;
  const protText = hasProtected
    ? vm.isClean
      ? t.cardProtectedClean(formatCompactSize(vm.protectedBytes))
      : t.cardProtectedScan(formatCompactSize(vm.protectedBytes))
    : t.cardSafetyFallback;
  const protSize = fitFontSize(protText, 22, 688, 16);
  const protBg = hasProtected ? "rgba(168,85,247,0.11)" : "rgba(16,185,129,0.11)";
  const protStroke = hasProtected ? "rgba(192,132,252,0.28)" : "rgba(52,211,153,0.28)";
  const protFill = hasProtected ? "#e9d5ff" : "#a7f3d0";

  const footerSize = fitFontSize(t.cardFooterShort, 22, 430, 16);

  return `<svg width="${SHARE_CARD_PORTRAIT_WIDTH}" height="${SHARE_CARD_PORTRAIT_HEIGHT}" viewBox="0 0 ${SHARE_CARD_PORTRAIT_WIDTH} ${SHARE_CARD_PORTRAIT_HEIGHT}" xmlns="http://www.w3.org/2000/svg" font-family='${FONT_SANS}'>
    <defs>
      <linearGradient id="${idPrefix}-bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#111319"/>
        <stop offset="100%" stop-color="#07080b"/>
      </linearGradient>
      <radialGradient id="${idPrefix}-glow1" cx="50%" cy="30%" r="44%">
        <stop offset="0%" stop-color="#10b981" stop-opacity="0.18"/>
        <stop offset="100%" stop-color="#07080b" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="${idPrefix}-glow2" cx="80%" cy="76%" r="42%">
        <stop offset="0%" stop-color="#a855f7" stop-opacity="0.13"/>
        <stop offset="100%" stop-color="#07080b" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="${idPrefix}-icon" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#2c2c32"/>
        <stop offset="100%" stop-color="#09090b"/>
      </linearGradient>
      <filter id="${idPrefix}-ringGlow" x="-25%" y="-25%" width="150%" height="150%">
        <feGaussianBlur stdDeviation="7" result="blur"/>
        <feMerge>
          <feMergeNode in="blur"/>
          <feMergeNode in="SourceGraphic"/>
        </feMerge>
      </filter>
    </defs>

    <rect width="900" height="1200" fill="url(#${idPrefix}-bg)"/>
    <rect width="900" height="1200" fill="url(#${idPrefix}-glow1)"/>
    <rect width="900" height="1200" fill="url(#${idPrefix}-glow2)"/>

    ${unbloatIcon(60, 54, `${idPrefix}-icon`, 48)}
    <text x="124" y="88" fill="#ffffff" font-size="31" font-weight="700" letter-spacing="-0.6">Unbloat</text>
    <text x="840" y="87" fill="rgba(255,255,255,0.52)" font-size="${topRightSize}" font-weight="500" text-anchor="end">${escXml(topRight)}</text>

    <circle cx="450" cy="366" r="198" fill="none" stroke="rgba(255,255,255,0.08)" stroke-width="1.5" stroke-dasharray="3 10"/>
    <circle cx="450" cy="366" r="166" fill="none" stroke="rgba(255,255,255,0.07)" stroke-width="28"/>
    <g transform="rotate(-90 450 366)" filter="url(#${idPrefix}-ringGlow)">
      ${arcs}
    </g>

    <text x="450" y="364" fill="#ffffff" font-size="${heroSize}" font-weight="800" letter-spacing="-4" text-anchor="middle">${escXml(vm.hero.value)}</text>
    <text x="450" y="406" fill="rgba(255,255,255,0.48)" font-size="28" font-weight="700" text-anchor="middle">${escXml(vm.hero.unit)}</text>
    <rect x="${450 - ringPillW / 2}" y="426" width="${ringPillW}" height="38" rx="19" fill="${tagBg}" stroke="${tagBd}" stroke-width="1.3"/>
    <text x="450" y="452" fill="${tagColor}" font-size="${ringLabelSize}" font-weight="700" text-anchor="middle">${escXml(ringLabel)}</text>

    <text x="450" y="624" fill="#ffffff" font-size="${headlineSize}" font-weight="800" letter-spacing="-1" text-anchor="middle">${escXml(title1)} · <tspan fill="rgba(255,255,255,0.50)" font-weight="600">${escXml(title2)}</tspan></text>

    ${rowsSvg}

    <rect x="64" y="982" width="772" height="58" rx="15" fill="${protBg}" stroke="${protStroke}" stroke-width="1.3"/>
    ${hasProtected ? lockIcon(88, 999, "#d8b4fe") : shieldCheckIcon(88, 1000, "#6ee7b7")}
    <text x="124" y="1019" fill="${protFill}" font-size="${protSize}" font-weight="500">${escXml(protText)}</text>

    <line x1="60" y1="1084" x2="840" y2="1084" stroke="rgba(255,255,255,0.08)" stroke-width="1"/>
    <text x="60" y="1140" fill="rgba(255,255,255,0.52)" font-size="${footerSize}" font-weight="500">${escXml(t.cardFooterShort)}</text>
    <text x="840" y="1140" fill="rgba(255,255,255,0.82)" font-size="22" font-weight="600" font-family='${FONT_MONO}' text-anchor="end">ljinkai.github.io/unbloat</text>
  </svg>`;
}

function renderPortraitSwissCard(
  vm: ShareCardViewModel,
  t: UiMessages,
  idPrefix: string
): string {
  const colors = vm.isClean ? SWISS_CLEAN_COLORS : SWISS_SCAN_COLORS;
  const items = vm.summaryBuckets;

  const specLeft = vm.isClean ? t.cardSwissHeaderClean : t.cardSwissHeader;
  const specLeftSize = fitFontSize(specLeft, 22, 430, 16);
  const specRight = vm.isClean
    ? t.cardSwissMetaCleanShort
    : t.cardSwissMetaScanShort(vm.usedPct, vm.elapsedSec);
  const specRightSize = fitFontSize(specRight, 21, 310, 15);

  const rightTop = vm.isClean ? t.cardSwissRightCleanTop : t.cardSwissRightScanTop;
  const rightVal = formatCompactSize(vm.freeAfterBytes);
  const statLine = `${rightTop}${t.cardSwissStatColon}${rightVal}`;
  const statLineSize = fitFontSize(statLine, 30, 780, 22);

  const protLabel = vm.protectedBytes > 0 ? formatCompactSize(vm.protectedBytes) : null;
  const rightSub = vm.isClean
    ? t.cardSwissRightCleanSub(vm.itemCount, protLabel)
    : t.cardSwissRightScanSub(vm.itemCount, protLabel);
  const rightSubSize = fitFontSize(rightSub, 23, 780, 17);

  const heroLen = vm.hero.value.length;
  const heroFontSize = heroLen <= 4 ? 184 : heroLen === 5 ? 156 : 132;
  const heroUnitSize = heroLen <= 4 ? 56 : heroLen === 5 ? 48 : 42;
  const heroLetterSpacing = heroLen <= 4 ? -9 : -6.5;

  const footerSubSize = fitFontSize(t.cardFooterShort, 20, 326, 15);

  let cardInner = "";
  if (items.length === 0) {
    cardInner = `
      <rect x="96" y="536" width="708" height="34" rx="8" fill="rgba(16,185,129,0.22)"/>
      <text x="450" y="758" fill="#09090b" font-size="34" font-weight="800" text-anchor="middle">${escXml(t.cardEmptyTitle)}</text>
      <text x="450" y="802" fill="#52525b" font-size="22" font-weight="500" text-anchor="middle">${escXml(truncateToWidth(t.cardEmptySub, 660, 22))}</text>
    `;
  } else {
    const barW = 708;
    const gap = 8;
    const usable = barW - gap * (items.length - 1);
    const widths = computeRadialArcLengths(
      items.map((c) => c.bytes),
      usable,
      16
    );
    let cx = 96;
    const segs = items
      .map((_c, idx) => {
        const w = widths[idx];
        const color = colors[idx % colors.length];
        const rect = `<rect x="${cx.toFixed(1)}" y="536" width="${w.toFixed(1)}" height="34" rx="8" fill="${color}"/>`;
        cx += w + gap;
        return rect;
      })
      .join("");

    const startY = items.length === 1 ? 768 : items.length === 2 ? 706 : 648;
    const stepY = items.length === 2 ? 140 : 116;
    const rows = items
      .map((c, idx) => {
        const y = startY + idx * stepY;
        const color = colors[idx % colors.length];
        const val = formatCompactSize(c.bytes);
        const subText = c.tags.slice(0, 3).join(" / ") || c.sub;
        const valSize = fitFontSize(val, 42, 220, 30);
        const divider =
          idx < items.length - 1
            ? `<line x1="96" y1="${y + Math.round(stepY / 2) - 2}" x2="804" y2="${y + Math.round(stepY / 2) - 2}" stroke="rgba(0,0,0,0.08)" stroke-width="1.2"/>`
            : "";
        return `
          <rect x="96" y="${y - 16}" width="18" height="18" rx="4" fill="${color}"/>
          <text x="128" y="${y}" fill="#18181b" font-size="26" font-weight="700">${escXml(truncateToWidth(c.label, 400, 26))}</text>
          <text x="128" y="${y + 32}" fill="#71717a" font-size="20" font-weight="500">${escXml(truncateToWidth(subText, 400, 20))}</text>
          <text x="804" y="${y + 12}" fill="#09090b" font-size="${valSize}" font-weight="800" letter-spacing="-1.5" text-anchor="end">${escXml(val)}<tspan dx="12" fill="#a1a1aa" font-size="22" font-weight="600" letter-spacing="0">${c.pct}%</tspan></text>
          ${divider}
        `;
      })
      .join("");

    cardInner = `${segs}${rows}`;
  }

  return `<svg width="${SHARE_CARD_PORTRAIT_WIDTH}" height="${SHARE_CARD_PORTRAIT_HEIGHT}" viewBox="0 0 ${SHARE_CARD_PORTRAIT_WIDTH} ${SHARE_CARD_PORTRAIT_HEIGHT}" xmlns="http://www.w3.org/2000/svg" font-family='${FONT_SANS}'>
    <defs>
      <pattern id="${idPrefix}-dotGrid" width="24" height="24" patternUnits="userSpaceOnUse">
        <circle cx="2" cy="2" r="1.5" fill="rgba(0,0,0,0.09)"/>
      </pattern>
      <linearGradient id="${idPrefix}-icon" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#2c2c32"/>
        <stop offset="100%" stop-color="#09090b"/>
      </linearGradient>
    </defs>

    <rect width="900" height="1200" fill="#f5f5f2"/>
    <rect width="900" height="1200" fill="url(#${idPrefix}-dotGrid)"/>

    <circle cx="70" cy="76" r="7" fill="#10b981"/>
    <text x="90" y="84" fill="#18181b" font-size="${specLeftSize}" font-weight="700" font-family='${FONT_MONO}'>${escXml(specLeft)}</text>
    <text x="840" y="84" fill="#52525b" font-size="${specRightSize}" font-weight="600" font-family='${FONT_MONO}' text-anchor="end">${escXml(specRight)}</text>
    <line x1="60" y1="114" x2="840" y2="114" stroke="#18181b" stroke-width="3"/>

    <text x="54" y="314" fill="#09090b" font-size="${heroFontSize}" font-weight="800" letter-spacing="${heroLetterSpacing}">${escXml(vm.hero.value)}<tspan dx="14" fill="#71717a" font-size="${heroUnitSize}" font-weight="700" letter-spacing="0">${escXml(vm.hero.unit)}</tspan></text>

    <text x="60" y="388" fill="#18181b" font-size="${statLineSize}" font-weight="700">${escXml(rightTop)}${escXml(t.cardSwissStatColon)}<tspan fill="#059669" font-weight="800">${escXml(rightVal)}</tspan></text>
    <text x="60" y="432" fill="#52525b" font-size="${rightSubSize}" font-weight="500">${escXml(rightSub)}</text>

    <rect x="60" y="492" width="780" height="516" rx="24" fill="#ffffff" stroke="rgba(0,0,0,0.12)" stroke-width="1.6"/>
    ${cardInner}

    ${unbloatIcon(60, 1084, `${idPrefix}-icon`, 52)}
    <text x="128" y="1108" fill="#09090b" font-size="27" font-weight="800" letter-spacing="-0.5">Unbloat</text>
    <text x="128" y="1136" fill="#52525b" font-size="${footerSubSize}" font-weight="500">${escXml(t.cardFooterShort)}</text>

    <rect x="468" y="1086" width="372" height="50" rx="11" fill="#ffffff" stroke="#18181b" stroke-width="2.2"/>
    <text x="654" y="1119" fill="#09090b" font-size="20" font-weight="700" font-family='${FONT_MONO}' text-anchor="middle">brew install --cask unbloat</text>
  </svg>`;
}

export function getShareCardBackground(style: ShareCardStyle): string {
  switch (style) {
    case "bento":
      return "#090a0c";
    case "radial":
      return "#07080b";
    case "swiss":
      return "#f5f5f2";
  }
}

export function renderShareCardSvg(params: {
  report: ScanReport;
  style: ShareCardStyle;
  mode: ShareCardMode;
  t: UiMessages;
  aspect?: ShareCardAspect;
  cleanSummary?: CleanSummary | null;
  idPrefix?: string;
}): string {
  const { report, style, mode, t, cleanSummary } = params;
  const aspect: ShareCardAspect = params.aspect ?? "landscape";
  const idPrefix = params.idPrefix ?? `unbloat-sc-${aspect}-${style}-${mode}`;
  const vm = buildShareCardViewModel(report, mode, t, cleanSummary);

  if (aspect === "portrait") {
    switch (style) {
      case "bento":
        return renderPortraitBentoCard(vm, t, idPrefix);
      case "radial":
        return renderPortraitRadialCard(vm, t, idPrefix);
      case "swiss":
        return renderPortraitSwissCard(vm, t, idPrefix);
    }
  }

  switch (style) {
    case "bento":
      return renderBentoCard(vm, t, idPrefix);
    case "radial":
      return renderRadialCard(vm, t, idPrefix);
    case "swiss":
      return renderSwissCard(vm, t, idPrefix);
  }
}
