<p align="center">
  <img src="./app-icon.png" width="96" height="96" alt="Unbloat Icon" />
</p>

<h1 align="center">How much disk space are your AI tools eating?</h1>

<p align="center">
  Unbloat is an open-source Mac cleaner that finds hidden caches, forgotten local models and developer leftovers from Cursor, Codex, Claude, Ollama and more.
</p>

<p align="center">
  <a href="https://ljinkai.github.io/unbloat/">Website</a> ·
  <a href="https://github.com/ljinkai/unbloat/releases">Download</a> ·
  <a href="https://discord.gg/zw2nKwFUX7">Discord</a> ·
  <a href="https://github.com/ljinkai/unbloat/issues">GitHub Issues</a> ·
  <a href="./README.md">English</a> ·
  <a href="./README.zh-CN.md">简体中文</a>
</p>

<p align="center">
  <a href="https://github.com/ljinkai/unbloat"><img src="https://img.shields.io/badge/Free%20%26%20Open%20Source-10B981" alt="Free &amp; Open Source" /></a>
  <a href="https://github.com/ljinkai/unbloat/releases/latest"><img src="https://img.shields.io/badge/macOS-222222?logo=apple&amp;logoColor=white" alt="macOS" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/MIT%20License-blue" alt="MIT License" /></a>
  <a href="https://discord.gg/zw2nKwFUX7"><img src="https://img.shields.io/badge/Discord-Join%20Community-5865F2?logo=discord&amp;logoColor=white" alt="Discord Community" /></a>
  <a href="https://github.com/ljinkai/unbloat/releases"><img src="https://img.shields.io/github/downloads/ljinkai/unbloat/total?label=GitHub%20Downloads" alt="GitHub Downloads" /></a>
  <a href="https://github.com/ljinkai/unbloat/releases/latest"><img src="https://img.shields.io/github/v/release/ljinkai/unbloat?label=Latest%20Release" alt="Latest Release" /></a>
</p>

<p align="center">
  <img src="./docs/Unbloat.gif" alt="Unbloat scans disk usage, shows Cursor caches and flags protected Claude files" width="920" /><br />
  <em>Preview of the main branch using simulated data.</em> · <a href="./docs/preview-dark.png">Static screenshot</a>
</p>

---

## Why Unbloat?

Modern AI-assisted development quietly eats tens of gigabytes of disk space:
- **AI desktop clients** (Cursor, Orca, T3 Code, Codex Desktop, Claude Desktop, Antigravity, Windsurf, ChatGPT, VS Code) accumulate Chromium render caches and hundreds of MB of `.ShipIt` / updater leftovers.
- **Local models** (Ollama, LM Studio, HuggingFace, ModelScope) sit idle on disk for months or years.
- **Dev toolchains** (`npm`, `pnpm`, `uv`, `pip`, `conda`, `go`, `cargo`, `Homebrew`, `Playwright`, `Xcode`, `Docker`) balloon silently in hidden directories.

Traditional disk cleaners either blindly treat everything as "system junk" or fail to tell you **what is safe to remove without losing your chats, API keys, or local state**.

**Unbloat** scans your machine in seconds using Rust, explains every finding in plain language, classifies risk clearly, and moves only what you explicitly select to the **native OS Trash**.

---

## Features

- **Fast APFS Physical Block Scanner (Rust + Rayon)**: Calculates true physical disk usage (`st_blocks * 512`) with hard-link inode deduplication, honest **Est. Reclaim** labels, and conditional APFS logical vs. physical space notes — accurate and fast enough to scan in ~2 seconds.
- **Code Workspaces Scanner**: Scans your project directories for stale `node_modules`, Python `.venv`, Rust `target`, build caches, and orphan Git worktrees — with uncommitted-changes warnings before cleanup.
- **Shareable Disk & Cleanup Report Cards**: Exports 100% local, anonymized 2× PNG cards in **16:9** and **3:4** formats across **Bento**, **Radial**, and **Swiss** styles — copy to clipboard or save in one click with zero uploads.
- **3-Tier Safety Classification**:
  - **Safe to Clean**: Render caches, `.ShipIt` updater leftovers, package caches (`npm`, `uv`, `pip`, `conda`, `Homebrew`, `Xcode DerivedData`).
  - **Review Needed**: Local LLM weights, browser automation binaries, Go/Cargo caches, Docker images.
  - **Protected (Read-Only Audit)**: Chat histories & state databases (`Cursor globalStorage`, `~/.claude`, `~/.codex`, `~/.gemini/antigravity/brain`) — visible for transparency, **strictly blocked from auto-deletion**.
- **Trash-First & Whitelisted CLI Safety**:
  - Never runs `rm -rf`. All deletions move files to the native macOS Finder Trash via the `trash` crate.
  - Granular **per-path checkboxes** so you can clean `~/miniconda3/pkgs` while keeping `~/.cache/uv`.
  - Running-process detection warns you before cleaning active apps.
  - Built-in CLI rules (Docker, Ollama, Xcode Simulators) support **1-click "Run in Terminal"** with interactive Enter-to-confirm safety.
- **Stale Data Insights**: Highlights caches and models untouched for 30+ days, with **Recommended / Largest / Most Stale** sorting.
- **Native Look & Multi-Language**:
  - Auto-follows macOS **Light / Dark** appearance with manual toggle.
  - Built-in **5 languages**: English, 简体中文, 繁體中文, 日本語, 한국어.

---

## Tech Stack

<p align="center">
  <img src="https://img.shields.io/badge/Tauri-2.x-24C8DB?logo=tauri&amp;logoColor=white" alt="Tauri 2" />
  <img src="https://img.shields.io/badge/Rust-1.85+-000000?logo=rust&amp;logoColor=white" alt="Rust" />
  <img src="https://img.shields.io/badge/React-19-61DAFB?logo=react&amp;logoColor=black" alt="React" />
</p>

- **Desktop Shell & Backend**: [Tauri 2](https://v2.tauri.app/) + Rust (`rayon`, `trash`, `glob`, `libc`)
- **Frontend**: React 19 + TypeScript + Tailwind CSS v4 + Lucide Icons
- **Rule Engine**: Declarative JSON rule catalog (`src-tauri/rules/macos_rules.json`)

---

## Download & Install

### Homebrew (Recommended)

```bash
brew install --cask --no-quarantine ljinkai/tap/unbloat
```

### Manual DMG Download

Download the latest macOS `.dmg` from [GitHub Releases](https://github.com/ljinkai/unbloat/releases):
- **Apple Silicon (M1 / M2 / M3 / M4)**: `Unbloat_*_aarch64.dmg` (3.3 MB)
- **Intel Mac**: `Unbloat_*_x64.dmg` (3.4 MB)

> **Unsigned Build & Gatekeeper Troubleshooting:** Until Apple Developer ID notarization is set up, macOS Gatekeeper may block the first launch ("Unbloat is damaged and can't be opened" or "unidentified developer"). After dragging `Unbloat.app` into `/Applications`, run:
> ```bash
> xattr -cr /Applications/Unbloat.app
> ```
> If prompted again, allow it once under **System Settings → Privacy & Security → Open Anyway**. Still having trouble installing? Ask in [Discord (`#help`)](https://discord.gg/zw2nKwFUX7) or open a [GitHub Issue](https://github.com/ljinkai/unbloat/issues).

---

## Community & Support

- **Discord Community**: Join [discord.gg/zw2nKwFUX7](https://discord.gg/zw2nKwFUX7) for macOS installation help (`#help`), quick questions, and product feedback.
- **GitHub Issues**: Report bugs, request support for a new AI tool or cache rule, or share suggestions on [GitHub Issues](https://github.com/ljinkai/unbloat/issues).

---

## Getting Started (Development)

### Prerequisites
- macOS 13+ (Apple Silicon or Intel)
- Node.js 20+ & `pnpm`
- Rust 1.85+ (`rustc` & `cargo`)

### Run Locally

```bash
git clone https://github.com/ljinkai/unbloat.git
cd unbloat
pnpm install
pnpm tauri dev
```

### Build Production Bundle

```bash
pnpm tauri build
```

> **Note on macOS Full Disk Access**: To inspect protected app directories (such as `~/Library/Application Support` or Safari/Mail probes), grant Full Disk Access via the top-bar **Full Disk Access** pill in Unbloat.

---

## Contributing

Contributions are welcome!

- **Add a new cleanup rule**: Edit [`src-tauri/rules/macos_rules.json`](./src-tauri/rules/macos_rules.json) (English canonical descriptions).
- **Add or improve translations**: Add or update a locale file in [`src/i18n/locales/`](./src/i18n/locales/).

---

## Roadmap

- [x] macOS MVP: Fast Rust APFS scanner, 23 AI & dev rules, Trash-first cleanup, per-path selection, 5 languages, Light/Dark theme
- [x] Code workspace scanner for stale `node_modules`, `.venv`, Rust `target`, and orphan Git worktrees
- [x] Shareable local disk & cleanup report cards (16:9 & 3:4 portrait, Bento / Radial / Swiss styles)
- [ ] Per-model breakdown for Ollama, LM Studio, and HuggingFace
- [ ] Windows support & Windows rule library (`%LOCALAPPDATA%`, `%APPDATA%`)
- [ ] GitHub Actions CI for signed macOS `.dmg` & Homebrew Cask distribution

---

## License

[MIT](./LICENSE) © 2026 [ljinkai](https://github.com/ljinkai)
