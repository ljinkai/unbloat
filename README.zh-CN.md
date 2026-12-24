<p align="center">
  <img src="./app-icon.png" width="96" height="96" alt="Unbloat Icon" />
</p>

<h1 align="center">你的 AI 编程工具，偷偷吃掉了多少硬盘空间？</h1>

<p align="center">
  Unbloat 是一款开源的 Mac 磁盘清理工具，帮你找出 Cursor、Codex、Claude、Ollama 等工具留下的缓存、模型文件和开发环境残留。
</p>

<p align="center">
  <a href="https://ljinkai.github.io/unbloat/">官网</a> ·
  <a href="https://github.com/ljinkai/unbloat/releases">下载</a> ·
  <a href="https://discord.gg/zw2nKwFUX7">Discord 社区</a> ·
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
  <img src="./docs/Unbloat.gif" alt="Unbloat 扫描磁盘占用，展示 Cursor 缓存和受保护的 Claude 文件" width="920" /><br />
  <em>主线版本预览，使用模拟数据。</em> · <a href="./docs/preview-dark.png">静态截图</a>
</p>

---

## 为什么做 Unbloat？

在日常使用 AI 编程与本地大模型时，电脑硬盘经常莫名其妙被吃掉几十上百 GB：
- **AI 桌面客户端**（Cursor、Orca、T3 Code、Codex 桌面端、Claude Desktop、Antigravity、Windsurf、ChatGPT、VS Code）会不断堆积 Chromium 渲染缓存与动辄数百 MB 的 `.ShipIt` / 更新残留包。
- **本地大模型**（Ollama、LM Studio、HuggingFace、ModelScope）下载后吃灰数月甚至数年。
- **开发工具链缓存**（`npm`、`pnpm`、`uv`、`pip`、`conda`、`go`、`cargo`、`Homebrew`、`Playwright`、`Xcode`、`Docker`）藏在各种隐藏目录中悄悄膨胀。

传统清理软件不懂 AI 工具的目录结构，也不敢告诉你**删了会不会丢聊天记录和本地配置**。

**Unbloat** 基于 Rust 极速扫描，用人话解释每一项占用的来源与删后影响，按风险分级呈现，并坚持**只移入系统原生废纸篓**，绝不盲目物理删除。

---

## 核心特性

- **极速 APFS 物理块扫描（Rust + Rayon）**：基于 `st_blocks * 512` 计算真实物理占用并去重硬链接 inode，提供诚实的 **预计可释放（Est. Reclaim）** 标注与 APFS 逻辑/物理大小差异说明，兼顾准确性与 ~2 秒级扫描体验。
- **代码工作区专项扫描**：扫描本地代码目录中的闲置 `node_modules`、Python `.venv`、Rust `target`、构建缓存与孤儿 Git Worktree，并自动提示未提交变更。
- **可分享磁盘与清理报告卡片**：100% 本地生成并隐藏路径与隐私信息的 2× PNG 卡片，支持 **16:9 横版** 与 **3:4 竖版** 以及 **Bento / Radial / Swiss** 三种风格，一键复制或保存，零上传。
- **三层安全分级体系**：
  - **🟢 安全可清理**：客户端渲染缓存、`.ShipIt` 更新残留、包管理器缓存（`npm`、`uv`、`pip`、`conda`、`Homebrew`、`Xcode DerivedData`）。
  - **🟡 按需评估**：本地大模型权重、自动化浏览器二进制、Go/Cargo 缓存、Docker 镜像等。
  - **🟣 受保护（只读审计）**：对话历史与状态库（`Cursor globalStorage`、`~/.claude`、`~/.codex`、`~/.gemini/antigravity/brain`）——透明展示体积，**严格禁止一键删除**。
- **安全优先的清理机制**：
  - 绝不执行 `rm -rf`，全部通过原生接口安全移入 macOS 废纸篓，随时可放回原处。
  - 支持**单条路径精细勾选**（例如只清 `~/miniconda3/pkgs` 而保留 `~/.cache/uv`）。
  - 自动检测目标客户端是否正在运行，避免缓存锁冲突。
  - Docker、Ollama、Xcode 模拟器等命令行清理项支持 **「终端中打开」**（白名单校验 + 回车二次确认）。
- **冷数据洞察与智能排序**：自动标出超过 30 天未变动的冷缓存/模型，支持 **推荐排序 / 体积最大 / 最久未用** 一键切换。
- **原生质感与多语言**：
  - 支持 **跟随系统 / 浅色 / 深色** 外观切换，磁盘占用条随健康度自动变色预警。
  - 内置 **5 种语言**：English、简体中文、繁體中文、日本語、한국어。

---

## 技术栈

<p align="center">
  <img src="https://img.shields.io/badge/Tauri-2.x-24C8DB?logo=tauri&amp;logoColor=white" alt="Tauri 2" />
  <img src="https://img.shields.io/badge/Rust-1.85+-000000?logo=rust&amp;logoColor=white" alt="Rust" />
  <img src="https://img.shields.io/badge/React-19-61DAFB?logo=react&amp;logoColor=black" alt="React" />
</p>

---

## 下载安装

### Homebrew 一行安装（推荐，自动绕过未签名拦截）

```bash
brew install --cask --no-quarantine ljinkai/tap/unbloat
```

### 手动下载 `.dmg`

前往 [GitHub Releases](https://github.com/ljinkai/unbloat/releases) 下载对应芯片的 macOS `.dmg` 安装包：
- **Apple Silicon（M1 / M2 / M3 / M4）**：`Unbloat_*_aarch64.dmg`（3.3 MB）
- **Intel Mac**：`Unbloat_*_x64.dmg`（3.4 MB）

> **首次打开排障（未签名构建）**：由于开源初期尚未配置 Apple Developer ID 公证，将 `Unbloat.app` 拖入「应用程序」后如遇系统提示「已损坏，无法打开」或拦截，请在终端执行一次：
> ```bash
> xattr -cr /Applications/Unbloat.app
> ```
> 如仍提示拦截，请前往 **系统设置 → 隐私与安全性** 点击 **「仍要打开」**。如仍有安装问题，欢迎前往 [Discord（`#help` 频道）](https://discord.gg/zw2nKwFUX7) 求助，或在 [GitHub Issues](https://github.com/ljinkai/unbloat/issues) 反馈。

---

## 社区与反馈

- **Discord 社区**：加入 [discord.gg/zw2nKwFUX7](https://discord.gg/zw2nKwFUX7)，在 `#help` 获取 macOS 安装帮助、交流使用体验或直接反馈建议。
- **GitHub Issues**：前往 [GitHub Issues](https://github.com/ljinkai/unbloat/issues) 反馈 Bug、申请新增 AI 客户端或缓存规则。

---

## 本地开发

### 环境要求
- macOS 13+（Apple Silicon / Intel）
- Node.js 20+ 与 `pnpm`
- Rust 1.85+（`rustc` 与 `cargo`）

### 启动开发模式

```bash
git clone https://github.com/ljinkai/unbloat.git
cd unbloat
pnpm install
pnpm tauri dev
```

### 打包正式版

```bash
pnpm tauri build
```

---

## 路线图

- [x] macOS MVP：Rust APFS 多线程扫描、23 条 AI/开发规则、废纸篓安全清理、单路径勾选、5 语言、浅/深色主题
- [x] 代码工作区专项扫描：闲置 `node_modules`、`.venv`、Rust `target` 与孤儿 Git Worktree
- [x] 本地可分享磁盘与清理报告卡片（16:9 横版 & 3:4 竖版，Bento / Radial / Swiss 风格）
- [ ] 按单个模型粒度拆解 Ollama / LM Studio / HuggingFace 缓存
- [ ] Windows 平台与规则库支持（`%LOCALAPPDATA%`、`%APPDATA%`）
- [ ] GitHub Actions 自动构建 `.dmg` 与 Homebrew Cask 分发

---

## 开源协议

[MIT](./LICENSE) © 2026 [ljinkai](https://github.com/ljinkai)
