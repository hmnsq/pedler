<!-- Copyright (C) 2026 Abhishek Choudhary; SPDX-License-Identifier: GPL-3.0-only -->
# dedupe-tool: Why This Workbench Is Different

Most duplicate-file tools (`fdupes`, `rmlint`, `czkawka`), classic terminal commanders (`mc`), AI CLIs, and web dashboards each solve one narrow slice of the problem and keep everything else separate. **dedupe-tool** unites them into a single zero-bloat, Python standard-library workbench — designed for real multi-terabyte audits, legacy and modern terminals alike, local GPU/CPU AI, genuine multilingual computing, and tamper-evident provenance.

---

## Core Positioning

> **One durable protocol. Classic keyboard speed. Local RTX/CPU AI with explicit safety gates. 76 Hindawi languages and authentic APCISR 3-row rendering. Cryptographic provenance from prompt to commit.**

---

## Six Differentiators

### 1. Live Agent-Controllable TUI with Frame Readback (`ui.observe` + `ui.configure`)
- **The status quo:** Static TUI and GUI codebases force agents to edit source files blindly or rely on brittle screen scraping to guess what rendered.
- **dedupe-tool:** A durable atomic-file protocol (`ui.configure`, `ui.observe`, `ui.chat.v1`, `ui.shell.v1`, `ui.reload`) over shared local state. The running TUI publishes its actual rendered frame plus automated `diagnostics` (catching duplicate lines, clipping, and indicator regressions) so an agent can optimize UI **in the loop** and hot-reload cleanly in place (`os.execv`) without disturbing active background hash workers.
- **Honest scope:** Local shared-state transport only today; cross-host remote transport is not implemented yet.

### 2. Zero-Token Local Watcher & Bidirectional In-TUI Chat
- **The status quo:** Operators have to alt-tab out of the terminal to talk to a coding assistant or pay for polling loops.
- **dedupe-tool:** An in-place right-pane **AGENT CHAT** sits beside the live **SCAN** dashboard, wired to a zero-token local `FileSystemWatcher` on `ui-chat.json`, live `ui.chat.status` processing indicators, and bracketed multi-line paste.

### 3. Hardware-Aware Local AI Shell with Intention Confirmation & Persistent Memory
- **The status quo:** AI shell wrappers either force command-only output (wrapping Q&A in `echo '...'`), run generated shell commands blindly, or forget the conversation on every turn.
- **dedupe-tool:**
  - Two-mode local Ollama adapter (`answer` vs `command`) tuned for **CPU**, **iGPU**, and **4 GiB CUDA (RTX 3050)** — conversational replies render directly with zero prompt, while **executable natural-language translations always require `[y/N]` confirmation**.
  - Observes real command failures and suggests targeted corrections (including collapsed-duplicate typos such as `lss` -> `ls`).
  - Persists multi-turn memory in private `.agent/shell-events.jsonl` across `ui.reload` restarts, with explicit model switching (`Alt+V`, `/model <name|auto>`, `--ai-model`, and `ui.configure` `"ai_model"`).

### 4. Legacy-First Aesthetics + Multi-Surface Parity
- **The status quo:** Tools are either modern-only UTF-8/web apps or retro terminals with no mobile/browser path.
- **dedupe-tool:** Classic QBasic / Turbo C++ / Midnight Commander ergonomics (`Alt+Key` pulldowns, `F6` / `Tab` pane cycling, centered double-bordered modals, vertical scrollbars) plus selectable `vt100`, `dos-mono`, and pure **7-bit `ascii`** profiles — all driven by the same controller protocol that powers the stdlib-only authenticated Web UI/PWA (`dedupe_web.py`) with Android TWA and Windows Store MSIX packaging manifests.

### 5. Authentic APCISR 3-Row 9-Grid & Real Hindawi ILM Integration (76 Languages)
- **The status quo:** Terminal tools force non-Latin scripts into single-row UTF-8 cells (breaking Indic matra/stacking geometry) and treat localization as shallow string replacement.
- **dedupe-tool:**
  - Selectable **APCISR 3-row (`urdha` / `madhya` / `nimna`) 9-grid** rendering mode alongside UTF-8 (`dedupe_apcisr.py`).
  - Localized across **all 76 `hindawi2026.10` languages** (+ English = 77) with native autonyms and script metadata (`dedupe_i18n.py`).
  - Integrates the real **Hindawi ILM** sovereign-stack toolchain (`Alt+W`: `burp.py`, `hindawicc`, `ide/gdbinit`, `hindawi doctor`, 9 Chintamani Shailis, and live native-ELF proof) — never keyword replacement or mockups.

### 6. Safety-First Dedupe + Continuous Cryptographic Provenance
- **The status quo:** Dedupe utilities optimize for deletion speed while design intent and operational failures vanish into ephemeral chat history.
- **dedupe-tool:** Non-destructive incremental restarts (`seen_gen` + `(size, mtime_ns)` skipping unchanged files without wiping hashes or quarantine records), review-bound plan SHA-256 confirmation, same-volume quarantine with restore, separate double-confirmed purge, zero personal data in Git, and continuous provenance (`INTENTIONS.md` + digest-matched OpenTimestamps sidecars, `provenance/ledger.jsonl` SHA-256 chain, `CYAPA.md`, and mandatory pre-commit quality/conduct trailers).

---

## Feature Comparison at a Glance

| Capability | Classic Dedupe CLI/TUI (`fdupes`, `rmlint`, `czkawka`) | Generic AI Shell Wrapper | dedupe-tool Workbench |
| :--- | :--- | :--- | :--- |
| Streaming SHA-256 + SQLite cache + non-destructive restart | Partial / varies | No | **Yes** |
| Same-volume quarantine + review-hash bound apply + restore | Varies | No | **Yes** |
| Live declarative UI config + rendered frame readback (`ui.observe`) | No | No | **Yes** (local shared state) |
| In-place Agent Chat + zero-token local file watcher | No | Rare | **Yes** |
| Local RTX/iGPU/CPU AI shell with `[y/N]` NL safety gate + persistent memory | No | Partial | **Yes** |
| Retro terminal profiles (`turboc`, `mc`, `vt100`, `dos-mono`, 7-bit `ascii`) | Rare | No | **Yes** |
| Web UI / PWA gateway + Android TWA / Windows MSIX manifests | Rare | Rare | **Yes** |
| Authentic APCISR 3-row 9-grid + 76 Hindawi languages + real Hindawi ILM menu | No | No | **Yes** |
| Hash-chained ledger + OpenTimestamps intention provenance | No | No | **Yes** (OTS status tracked honestly) |

---

## Honest Scope & Boundaries

Each building block (curses menus, SHA-256 caching, Ollama JSON mode, OpenTimestamps, PWA gateways) exists independently in open-source software. What distinguishes **dedupe-tool** is combining **live protocol-driven TUI readback, a safety-gated multi-turn local AI shell, authentic APCISR / Hindawi ILM multilingual computing, and continuous tamper-evident provenance** inside a single zero-bloat Python standard-library architecture.

- OpenTimestamps calendar submissions are reported accurately as **pending Bitcoin confirmation** until upgraded.
- Cross-host network transport for the TUI file-queue protocol is future work (currently shared local state).
- Tests always run on temporary fixtures and never touch target drives.

---

## Learn More

- End-user manual: [USER_GUIDE.md](USER_GUIDE.md)
- Architecture & multi-surface roadmap: [ARCHITECTURE.md](ARCHITECTURE.md)
- Product requirements & protocol acceptance criteria: [MRD.md](MRD.md)
- Provenance & ledger verification: [PROVENANCE.md](PROVENANCE.md)
