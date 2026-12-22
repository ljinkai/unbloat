export type Locale = "en" | "zh-CN" | "zh-TW" | "ja" | "ko";

export interface RuleTranslation {
  name: string;
  summary: string;
  impact: string;
}

export interface UiMessages {
  appTag: string;
  scanStats: (sec: string, matched: number, total: number) => string;
  scanningBtn: string;
  rescanBtn: string;
  fdaWarning: string;
  fdaBtn: string;
  fdaShort: string;
  diskLabel: string;
  diskUsed: string;
  diskFree: string;
  diskAfter: (size: string) => string;
  kpiSafe: string;
  kpiCaution: string;
  kpiProtected: string;
  kpiCold: string;
  itemCountUnit: (n: number) => string;
  catAll: string;
  catAiClient: string;
  catAiModel: string;
  catDevCache: string;
  catMacosDev: string;
  catProtected: string;
  selectAllSafe: string;
  clearSelection: string;
  searchPlaceholder: string;
  riskAll: string;
  riskSafe: string;
  riskCaution: string;
  riskProtected: string;
  sortRecommended: string;
  sortSize: string;
  sortIdle: string;
  groupSafe: string;
  groupCaution: string;
  groupProtected: string;
  scanningBody: string;
  emptyList: string;
  idleDays: (d: number) => string;
  runningTag: string;
  filesCount: (n: string) => string;
  selectItemHint: string;
  methodTrash: string;
  methodCommand: string;
  methodManual: string;
  runningWarning: (procs: string) => string;
  whatIsThis: string;
  cleanupImpact: string;
  recommendedCmd: string;
  copy: string;
  copied: string;
  openInTerminal: string;
  partialSelected: (selected: number, total: number) => string;
  matchedPaths: (n: number) => string;
  revealInFinder: string;
  selectedSummaryPrefix: string;
  selectedItemsUnit: string;
  safetyNote: string;
  trashBtn: string;
  modalTitle: (n: number) => string;
  modalDesc: (size: string) => string;
  cancel: string;
  movingToTrash: string;
  confirmTrash: string;
  toastPartial: (size: string, ok: number, fail: number) => string;
  toastSuccess: (size: string, ok: number) => string;
  cleanErrorPrefix: string;
  feedbackBug: string;
  feedbackRule: string;
  feedbackGithub: string;
  updateAvailable: (v: string) => string;
  updateModalTitle: (v: string) => string;
  updateVersionLine: (cur: string, next: string) => string;
  updateBrewHint: string;
  updateDownloadBtn: string;
  close: string;
}

export interface LocaleBundle {
  ui: UiMessages;
  rules: Record<string, RuleTranslation>;
}
