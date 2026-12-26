<!-- Copyright (C) 2026 Abhishek Choudhary -->
<!-- SPDX-License-Identifier: GPL-3.0-only -->
# Agile Product Backlog & Sprint Plan

Local-first Agile backlog structured for GitHub Issues / Projects sync when the human owner chooses to push or open remote issues. Remote GitHub operations remain strictly human-authorized per [CONTRACT.md](CONTRACT.md).

## Engineering Definition of Done (DoD)

Every story is complete only when:
1. **Strict TDD**: Failing unit tests written first (Red), minimal clean implementation passes all fixture tests (Green), refactored without regressions.
2. **Zero personal data**: No real drive paths, scan databases, or private logs tracked in Git; tests use repo-local `tmp/tests/` only.
3. **UI-in-the-loop verified**: Any UI change is verified via `ui.observe` (and `diagnostics.ok == True`) or PTY smoke test.
4. **Provenance & docs updated**: `INTENTIONS.md` (with digest-matched OTS sidecar), `CONTEXT.md`, `USER_GUIDE.md`, and `provenance/ledger.jsonl` updated alongside local Git commits.

---

## Epics

- **E1 — Core Dedupe & Recovery Engine** (Done: incremental `mtime_ns`/`size` restart, SQLite WAL, quarantine/restore/purge)
- **E2 — Classic Multi-Terminal TUI & Configurable UX** (Done: `F6` focus cycling, 5 terminal profiles, configurable bottom-right pane, model switcher)
- **E3 — AI-First POSIX Shell & Read-Only Tools** (Done: AI-first pipeline, `!cmd` raw bypass, `yes`/`ok` smart correction, `sudo`/`apt-get -y` fail-fast, `/api/chat` tools)
- **E4 — Local AI Acceleration (CPU / iGPU / RTX 3050 CUDA)** (Done: `qwen2.5-coder:3b` / `1.5b` + `7b-instruct-q3_K_M` `num_ctx: 2048` auto-tuning)
- **E5 — Multilingual Indic Support & Real Hindawi ILM IDE** (Done: 76 languages, original APCISR `libapcisr.so` + `devnagri.f08/f16` VGA bitmap fonts, multi-file IDE in TUI/Web/App)
- **E6 — Multi-Surface Clients (Web UI / PWA, Android, Windows Store)** (Manifests ready; store signing & publishing remain human-only)

---

## Sprint 0 — Architecture, Governance & Agile Setup (Done)
- [x] **S0-1**: Author [ARCHITECTURE.md](ARCHITECTURE.md) defining layered protocol, legacy terminal profiles, AI-assisted shell, local GPU/CPU AI profiles, and Web/Android/Windows Store roadmap.
- [x] **S0-2**: Add local GitHub Issue & PR templates (`.github/ISSUE_TEMPLATE/`, `.github/PULL_REQUEST_TEMPLATE.md`) and [AGILE_BACKLOG.md](AGILE_BACKLOG.md).

## Sprint 1 — F6 Window Switching, Legacy Terminal Profiles, Configurable UX & AI-Assisted Shell (Done — `530aab0`)
- [x] **S1-1 (TDD)**: Implement `F6` window focus cycling across `SCAN` ↔ `AGENT CHAT` ↔ bottom-right pane (`AI SHELL` / `AGENT MENU`) with active double-border focus indicator (including raw VT100 `ESC [ 1 7 ~` fallback and PTY verification).
- [x] **S1-2 (TDD)**: Add terminal profiles (`turboc`, `mc`, `vt100`, `ascii`, `dos-mono`) selectable via `Alt+V`, `/profile`, `--profile`, and declarative `ui.configure` `"profile"`.
- [x] **S1-3 (TDD)**: Make the bottom-right pane user/AI-configurable (`"shell"` default, `"agent-menu"`, `"chat-only"`) via `ui.configure` `"bottom_right"`, `/layout`, `--bottom-right`, and `Alt+V` so nothing is lost.
- [x] **S1-4 (TDD)**: Build `dedupe_shell.py` supporting `bash`/`sh`/`zsh`/`dash` execution, persistent cwd, command vs natural-language classification, **explicit `[y/N]` intention confirmation** for NL translations, and **automatic error observation + correction suggestions** logged to `.agent/shell-history.jsonl` and `.agent/shell-events.jsonl`.
- [x] **S1-5 (TDD)**: Wire `AI SHELL` cleanly into the bottom-right pane with vertical scrollbar, inline prompt, `[y/N]` confirmation, and error-suggestion banner.

## Sprint 2 — Local AI Provider (`dedupe_ai.py`: CPU / iGPU / RTX 3050 CUDA) (Done — `530aab0`)
- [x] **S2-1 (TDD)**: Implement `dedupe_ai.py` hardware probe & profile config (`auto`, `cuda`/`rtx3050`, `igpu`, `cpu`, `connected-agent`, `heuristic`) with 4 GiB VRAM-safe Ollama options (`num_gpu`, `num_thread`, `num_ctx`).
- [x] **S2-2 (TDD)**: Connect `dedupe_shell.py` error diagnostics and NL-to-command translation to `dedupe_ai.py` with deterministic offline heuristic fallback when no local model is loaded.
- [x] **S2-3 (TDD)**: Expose `ai.hardware`, `shell.exec`, `shell.confirm`, and `shell.history` over `dedupe_agent.py` (`ui.shell.v1`) & `agentctl`.

## Sprint 2.5 — APCISR 3-Row 9-Grid, All 76 Hindawi 2026.10 Languages, Hindawi ILM Menu & Single-Key AI Pull (Done — `162ecc3`, `d4521a4`)
- [x] **S2.5-1 (TDD)**: Fix NL intent matching (`how to see free disk` → `df -h`, honest untranslated fallback), typo ranking (`lss` → `ls`), and xterm bracketed paste (`\x1b[?2004h/l`) for multi-line pastes (`162ecc3`).
- [x] **S2.5-2 (TDD)**: Add single-key `[p]` quick action in AI Shell (and `Alt+V` menu item) to run `ollama pull qwen2.5-coder:3b` when no local Ollama model is loaded (`d4521a4`).
- [x] **S2.5-3 (TDD)**: Implement `dedupe_apcisr.py` authentic 3-row (`urdha` / `madhya` / `nimna`) 9-grid renderer as a selectable option (`--render-mode apcisr`, `Alt+V`, `/render apcisr`, `ui.configure` `"render_mode"`).
- [x] **S2.5-4 (TDD)**: Expand `dedupe_i18n.py` to all 76 languages of `hindawiai/hindawi2026.10` (+ English = 77) with native autonyms, scripts, LTR/RTL metadata, localized catalogs, and a 76-language picker in `Alt+L`.
- [x] **S2.5-5 (TDD)**: Implement `dedupe_hindawi.py` and `Alt+W` (`Hindawi`) TUI menu wrapping the real Hindawi ILM toolchain (`hindawi build`, `hindawi cc`/`hindawicc`, `execute`/`hindawi gate`, `gdb -x ide/gdbinit` native-name debug, BURP `ingest`/`reverse`/`check`, `hindawi stack`, `hindawi doctor`) without reinventing the compiler or libraries.

## Sprint 3 — Authenticated Web UI / PWA Gateway (Done — `3a56884`)
- [x] **S3-1 (TDD)**: Implement stdlib HTTP gateway (`dedupe_web.py`) wrapping `dedupe_agent.py` with bearer-token auth (localhost default, opt-in `--host 0.0.0.0` for LAN/phone), live scan/chat/shell/Hindawi/APCISR API endpoints, and PWA `manifest.json` + `sw.js`.
- [x] **S3-2 (TDD)**: Serve responsive Web UI / PWA (`dedupe-tool web --run-id <id>`) supporting `ui.configure`, live chat, AI-assisted shell with `[y/N]` NL confirmation, APCISR 3-row preview, and scan monitor.

## Sprint 4 — Mobile & Desktop Packaging, AI-First Shell, Original APCISR & Live Hindawi ILM IDE (Engineering Complete — Remaining Items Human-Only)
- [x] **S4-1 (TDD)**: Add direct atomic `progress.json` feed to `GET /api/status` (zero SQLite, Zistgah Office Act II ready), `GET /api/i18n/export` (76 languages), `POST /api/hindawi`, and Android TWA (`packaging/android-twa.json`) + Windows Store MSIX (`packaging/windows-msix-manifest.xml`, `packaging/README.md`) manifests (`e6d98d5`).
- [x] **S4-2**: Pull local Ollama models (`qwen2.5-coder:3b` for RTX 3050 + `qwen2.5-coder:1.5b` for CPU/iGPU) and install/prove real `hindawiai/hindawi2026.10` locally under repo-local `tmp/hindawi2026.10` / `tmp/hindawi-local` (Urdu & Telugu `quick_sort.c` compiled with native ELF symbols).
- [x] **S4-3 (TDD)**: Surface real Hindawi ILM status (9 Shailis, `hindawi`/`hindawicc` detection, BURP IDE View/Save, Live ILM Proof) and active Ollama model name directly in the TUI (`b8fab7b`).
- [x] **S4-4 (TDD)**: Auto-tune `7b-instruct-q3_K_M` to `num_ctx: 2048` and 75s timeout on 4 GiB RTX 3050 CUDA, fix misleading fallback, preserve multi-line command output in AI context (`18b4ae1`, `ad6d888`, `d59b46c`).
- [x] **S4-5 (TDD)**: Switch local AI to Ollama `/api/chat` with read-only tools (`web_search`, `fetch_url`, `read_file`, `list_dir`, `search_files`), ground answers in execution environment, prevent bare `yes` hang, switch AI Shell to AI-first intention pipeline with `!cmd` raw bypass, and fail fast on interactive `sudo` / `apt-get -y` notice (`068601d`, `79d7f0c`, `b866eb9`, `567e7fc`, `b28f546`, `7fc8045`, `c4968de`).
- [x] **S4-6 (TDD)**: Integrate original APCISR C engine (`tmp/hindawi-local/lib/libapcisr.so`) + `devnagri.f08/f16` VGA bitmap fonts and real Hindawi ILM Multi-File Code Editor IDE across TUI (`Alt+W`), Web (`/ide`), and App manifests (`packaging/android-twa.json`, `packaging/windows-msix-manifest.xml`) (`e2c32f7`, `134e1d2`).
- [x] **S4-7 (Live Proof)**: Verified end-to-end `dedupe_ide.ai_write_file` (local Ollama `qwen2.5-coder:3b` on CUDA, `transduce_burp=True`, `lang="hindi"`) → `tmp/hindawi-projects/ai-proof/fib.c` + Hindi BURP view → `hindawicc` build → binary run (`Fibonacci numbers: 0 1 1 2 3 5 8 13 21 34 `). Note: passing a relative `Path` to `build_project` failed under `hindawicc` cwd; resolved absolute path succeeded cleanly.

### Remaining Human-Action-Only Items
See [WORK_LEDGER.md](WORK_LEDGER.md) for the complete FAKIR × ILM permutations matrix, RepSynth/AyeDrive blockers, and ready-to-paste pickup prompts for other AI seats.
- [ ] **H-1**: Install `gdb` locally (`sudo apt-get install -y gdb`) for native-symbol debugging (`gdb -x ide/gdbinit`); currently `gdb` is not installed in WSL.
- [ ] **H-2**: Upgrade pending Bitcoin OpenTimestamps (OTS) calendar proofs (`ots upgrade`) once Bitcoin block attestations settle.
- [ ] **H-3**: Live Android phone LAN verification (`dedupe-tool web --host 0.0.0.0`), keystore/certificate creation, and Google Play / Microsoft Store signing & publishing (manifests are ready for Bubblewrap/PWABuilder packaging only; not published).
- [ ] **H-4**: Human-authorized `git push` to GitHub remote & GitHub Issues/Projects sync.
