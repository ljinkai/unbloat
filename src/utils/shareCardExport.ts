import { invoke } from "@tauri-apps/api/core";
import type { ShareCardMode, ShareCardStyle } from "../types";
import {
  getShareCardBackground,
  SHARE_CARD_HEIGHT,
  SHARE_CARD_WIDTH,
} from "./shareCardSvg";

export const EXPORT_SCALE = 2;
export const EXPORT_PNG_WIDTH = SHARE_CARD_WIDTH * EXPORT_SCALE; // 2400
export const EXPORT_PNG_HEIGHT = SHARE_CARD_HEIGHT * EXPORT_SCALE; // 1350

function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

function utf8ToBase64(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

function base64ToBlob(base64: string, mimeType: string): Blob {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

/**
 * Rasterizes a self-contained 1200×675 SVG string onto an offscreen 2400×1350 canvas
 * and returns the raw PNG base64 string (without data URL prefix).
 */
export async function renderSvgToPngBase64(
  svgString: string,
  style: ShareCardStyle
): Promise<string> {
  const dataUrl = `data:image/svg+xml;base64,${utf8ToBase64(svgString)}`;

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.decoding = "async";
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Failed to rasterize SVG image"));
    image.src = dataUrl;
  });

  const canvas = document.createElement("canvas");
  canvas.width = EXPORT_PNG_WIDTH;
  canvas.height = EXPORT_PNG_HEIGHT;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("2D canvas context is unavailable");
  }

  ctx.fillStyle = getShareCardBackground(style);
  ctx.fillRect(0, 0, EXPORT_PNG_WIDTH, EXPORT_PNG_HEIGHT);
  ctx.drawImage(img, 0, 0, EXPORT_PNG_WIDTH, EXPORT_PNG_HEIGHT);

  const pngDataUrl = canvas.toDataURL("image/png");
  const prefix = "data:image/png;base64,";
  if (!pngDataUrl.startsWith(prefix)) {
    throw new Error("Canvas failed to encode PNG");
  }
  return pngDataUrl.slice(prefix.length);
}

export function buildDefaultPngFilename(mode: ShareCardMode, style: ShareCardStyle): string {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  const label = mode === "clean" ? "cleanup" : "scan";
  return `unbloat-${label}-${style}-${yyyy}${mm}${dd}.png`;
}

export async function copyShareCardPng(
  svgString: string,
  style: ShareCardStyle
): Promise<void> {
  const pngBase64 = await renderSvgToPngBase64(svgString, style);

  if (isTauriRuntime()) {
    await invoke("copy_png_to_clipboard", { pngBase64 });
    return;
  }

  // Graceful browser preview fallback
  if (typeof navigator !== "undefined" && navigator.clipboard && "ClipboardItem" in window) {
    const blob = base64ToBlob(pngBase64, "image/png");
    await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
    return;
  }
  throw new Error("Clipboard image copy is unavailable in this environment");
}

export async function saveShareCardPng(
  svgString: string,
  style: ShareCardStyle,
  mode: ShareCardMode
): Promise<string | null> {
  const pngBase64 = await renderSvgToPngBase64(svgString, style);
  const defaultName = buildDefaultPngFilename(mode, style);

  if (isTauriRuntime()) {
    return invoke<string | null>("save_png_file", { pngBase64, defaultName });
  }

  // Graceful browser preview fallback
  const blob = base64ToBlob(pngBase64, "image/png");
  const url = URL.createObjectURL(blob);
  try {
    const a = document.createElement("a");
    a.href = url;
    a.download = defaultName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    return defaultName;
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
