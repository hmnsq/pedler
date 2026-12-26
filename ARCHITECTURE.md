<!-- Copyright (C) 2026 Abhishek Choudhary -->
<!-- SPDX-License-Identifier: GPL-3.0-only -->
# System Architecture: Multi-Surface Dedupe Workbench, AI-Assisted Shell, and Local AI

## 1. Architectural Principles

Aligned with [ARCHITECT.md](ARCHITECT.md), [CONTRACT.md](CONTRACT.md), and [MRD.md](MRD.md):

1. **Protocol-first, substrate-independent UI**: One versioned, declarative JSON protocol drives every interface surface (Terminal TUI, Web UI / PWA, Android, Windows Store). UI clients render declarative configuration (`ui.configure`) and publish observable state (`ui.observe` + automated `diagnostics`).
2. **Non-destructive safety invariants**: Scans remain read-only; incremental `restart` skips unchanged files by `(size, mtime_ns)` without destroying completed hashes or quarantine `actions`; natural-language shell translations **always** require explicit human intention confirmation before execution.
3. **Zero-regression strict TDD**: Every new subsystem (`dedupe_ai.py`, `dedupe_shell.py`, TUI `F6` focus cycling, terminal profiles, configurable panes, future web gateway) is developed Red → Green → Refactor using fixture-only unit tests under `tests/`.
4. **Standard-library core**: Runtime core and TUI remain Python 3.10+ standard-library-only; optional local AI runtimes (Ollama / OpenAI-compatible HTTP endpoints) are accessed over stdlib `urllib.request` with graceful offline fallback.
5. **Private state isolation**: Databases, shell histories, chat logs, AI configs, and drive paths live under ignored `.dedupe-state/`.

## 2. Layered Architecture

```mermaid
flowchart TB
    subgraph Surfaces["Layer 5: Multi-Surface UI Clients"]
        TUI["Terminal TUI (dedupe_tui.py + dedupe_i18n.py)<br/>Profiles: turboc | mc | vt100 | ascii | dos-mono"]
        WEB["Web UI / PWA (Sprint 3)<br/>Desktop & Mobile Browser"]
        AND["Android App (Sprint 4)<br/>Installable PWA / WebView Wrapper"]
        WIN["Windows Store App (Sprint 4)<br/>MSIX / PWABuilder Wrapper"]
    end

    subgraph Transport["Layer 4: Transport & Control Protocol"]
        AFQ["Local Durable Queue (atomic_file_queue.py)<br/>Shared local filesystem, zero sockets"]
        GW["Authenticated HTTP/WS Gateway (Sprint 3)<br/>Bearer token, localhost default, opt-in LAN"]
        AGENT["Run Controller (dedupe_agent.py)<br/>ui.configure, ui.observe+diagnostics, ui.chat.v1, ui.reload.v1, shell.v1"]
    end

    subgraph Intelligence["Layer 3: Pluggable AI & Assisted Shell"]
        SHELL["AI-Assisted Shell (dedupe_shell.py)<br/>bash/sh/zsh · Error Observer · NL-to-Cmd Confirmation"]
        AI["Local AI Adapter (dedupe_ai.py)<br/>Backends: auto | ollama-cuda (RTX 3050 4GiB) | ollama-igpu | ollama-cpu | connected-agent | heuristic"]
    end

    subgraph Core["Layer 1-2: Dedupe Engine & Provenance"]
        ENGINE["Scanner, SQLite WAL Cache, Plan/Quarantine/Restore/Purge (dedupe_tool.py)"]
        OPS["File Utilities (dedupe_ops.py)"]
        PROV["Hash-Chained Provenance & RSS Citations (news_provenance.py)"]
    end

    TUI <--> AFQ
    WEB <--> GW
    AND <--> GW
    WIN <--> GW
    AFQ <--> AGENT
    GW <--> AGENT
    AGENT <--> ENGINE
    AGENT <--> OPS
    AGENT <--> SHELL
    SHELL <--> AI
    AGENT <--> PROV
```

## 3. Terminal UI Design & Legacy Compatibility

Reviewing classic keyboard-driven text interfaces (Turbo C++, QBasic, Midnight Commander, PC Tools, VT100):

- **Window Focus Cycling (`F6`)**: Standard QBasic / Turbo C++ window switch. Cycles active focus across all visible workspace windows (`SCAN` → `AGENT CHAT` → `BOTTOM-RIGHT PANE` → `SCAN`), highlighting the focused window with double borders (`╔═══╗` in UTF-8 profiles or `===` in ASCII profile).
- **Configurable UX Layout (`ux_config` / `ui.configure`)**:
  - `bottom_right`: `"shell"` (default: AI-Assisted Shell), `"agent-menu"` (classic quick action menu), or `"chat-only"` (expands `AGENT CHAT` to full right-column height).
  - `terminal_profile`:
    - `turboc` — Classic Turbo C++ / QBasic silver-white bars, red hotkeys, blue active selections, UTF-8 box drawing.
    - `mc` — Midnight Commander inspired deep-blue panel accents, cyan borders, yellow highlights.
    - `vt100` — Classic monochrome VT100 (`A_REVERSE`/`A_BOLD`/`A_DIM` only, zero color pairs).
    - `ascii` — Pure 7-bit ASCII borders (`+`, `-`, `|`, `=`, `^`, `v`, `#`, `.`) for legacy serial/dumb terminals without Unicode box-drawing support.
    - `dos-mono` — Classic green-on-black monochrome CRT aesthetic.
  - AI customization: An agent (local or connected) can customize `terminal_profile`, `bottom_right`, `lang`, `title`, `subtitle`, `panel`, `clock`, and `menu` live via validated declarative `ui.configure` without code edits or restarts.

## 4. AI-Assisted Shell Design (`dedupe_shell.py`)

Replaces the redundant bottom-right `AGENT MENU` box by default (while preserving `Alt+A` and the `"agent-menu"` layout option):

1. **Standard POSIX execution**: Uses the user's chosen shell (`/usr/bin/bash`, `/usr/bin/sh`, etc.), preserving working directory across commands inside the pane.
2. **Direct vs Natural Language Classification**:
   - Inspects the first token (handling env assignments, pipes, redirections, and POSIX/bash builtins like `cd`, `export`, `pwd`, `echo`, `test`, `[`, `source`, `.`, `alias`, `type`, `history`, `set`, `unset`, `true`, `false`, etc., plus `shutil.which` executables and `./relative` scripts).
   - **Direct command**: Runs immediately, streams output into the shell pane with scrollbar, and logs to private `.agent/shell-history.jsonl`.
   - **Natural language input** (e.g., *"show largest 5 files in tmp"*): Never executes blindly. Translates to a concrete shell command + short explanation via `dedupe_ai.py` (or queues to the connected agent if local AI is unavailable) and displays an explicit **Intention Confirmation prompt (`Run proposed command? [y/N]`)**.
3. **Error Observation & Correction**:
   - Any non-zero exit code triggers `observe_shell_error(command, exit_code, stdout, stderr)`:
     - Immediately produces a correction suggestion (using local AI when configured, plus fast deterministic diagnostics for common errors like typos, missing flags, permission issues, or git hook trailers).
     - Also appends a structured `shell_error` event to `.agent/shell-events.jsonl` so an attached external agent can inspect and assist.

## 5. Local AI Compute Profiles (`dedupe_ai.py`)

Hardware profiles explicitly target heterogeneous local hardware:

| Profile | Target Hardware | Runtime Strategy | Recommended Models |
|---|---|---|---|
| `cuda` / `rtx3050` | Discrete NVIDIA GPU (e.g., 4 GiB VRAM RTX 3050 Laptop GPU in WSL2 CUDA) | Ollama/llama.cpp with VRAM-safe `num_gpu` & `num_ctx: 4096` | Q4_K_M 1.5B–3B (`qwen2.5-coder:3b`, `llama3.2:3b`) |
| `igpu` | Integrated GPU (e.g., AMD Radeon 740M via ROCm/Vulkan/DirectML on host) | Host Ollama/Vulkan/DirectML endpoint (`http://<host>:11434`) with shared-RAM budget | Q4_K_M 3B–7B |
| `cpu` | Multi-core CPU (e.g., 6C/12T Ryzen 7 7445HS) | `num_gpu: 0`, `num_thread` set to physical cores | Q4_K_M 0.5B–3B (`qwen2.5-coder:1.5b`) |
| `connected-agent` | External attached assistant over `.agent/` queue | Zero local GPU/RAM footprint | Antigravity / Codex / peer agent |
| `auto` | Automatic probe | Probes local Ollama `/api/tags`, picks best available profile & loaded model, falls back cleanly to deterministic heuristics + connected agent | First available local model |

All AI configuration stays in ignored `.dedupe-state/<run_id>/.agent/ai-config.json` (never committed to Git).

## 6. Cross-Platform Roadmap (Web, Android, Windows Store)

Because all UI state and commands are already declarative JSON over `dedupe_agent.py`:

- **Web UI / PWA (Sprint 3)**: Single-origin static SPA + Web App Manifest + Service Worker served by an authenticated local gateway (`dedupe_web.py` using stdlib `http.server` + RFC 6455 WebSocket upgrade, bearer-token auth, localhost default). Reuses the exact same `ui.configure`, `ui.observe`, `ui.chat.*`, `shell.*`, and `scan.*` contracts.
- **Android App (Sprint 4)**: Installable PWA via Chrome/Firefox on LAN/VPN, optionally packaged via Capacitor / Trusted Web Activity (TWA) with zero business-logic duplication.
- **Windows Store App (Sprint 4)**: Packaged via PWABuilder / MSIX wrapping the Web UI + optional local Windows/WSL bridge launcher.
