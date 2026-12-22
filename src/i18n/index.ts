import { useCallback, useState } from "react";
import type { ScanItem } from "../types";
import { en } from "./locales/en";
import { ja } from "./locales/ja";
import { ko } from "./locales/ko";
import { zhCN } from "./locales/zh-CN";
import { zhTW } from "./locales/zh-TW";
import type { Locale, LocaleBundle, RuleTranslation } from "./types";

export type { Locale };

export const LOCALE_OPTIONS: { code: Locale; label: string }[] = [
  { code: "en", label: "English" },
  { code: "zh-CN", label: "简体中文" },
  { code: "zh-TW", label: "繁體中文" },
  { code: "ja", label: "日本語" },
  { code: "ko", label: "한국어" },
];

const BUNDLES: Record<Locale, LocaleBundle> = {
  en,
  "zh-CN": zhCN,
  "zh-TW": zhTW,
  ja,
  ko,
};

const STORAGE_KEY = "unbloat.locale";

function detectInitialLocale(): Locale {
  try {
    const saved = localStorage.getItem(STORAGE_KEY) as Locale | null;
    if (saved && saved in BUNDLES) return saved;
  } catch {
    // ignore storage errors
  }

  const lang = (navigator.language || "en").toLowerCase();
  if (lang.startsWith("zh-tw") || lang.startsWith("zh-hk") || lang.startsWith("zh-mo") || lang.includes("hant")) {
    return "zh-TW";
  }
  if (lang.startsWith("zh")) return "zh-CN";
  if (lang.startsWith("ja")) return "ja";
  if (lang.startsWith("ko")) return "ko";
  return "en";
}

export function localizeItem(item: ScanItem, locale: Locale): RuleTranslation {
  const override = BUNDLES[locale]?.rules[item.id];
  if (override) return override;
  return { name: item.name, summary: item.summary, impact: item.impact };
}

export function useI18n() {
  const [locale, setLocaleState] = useState<Locale>(detectInitialLocale);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore
    }
  }, []);

  return {
    locale,
    t: BUNDLES[locale].ui,
    setLocale,
  };
}
