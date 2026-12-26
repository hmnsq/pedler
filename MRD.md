<!-- Copyright (C) 2026 Abhishek Choudhary -->
<!-- SPDX-License-Identifier: GPL-3.0-only -->
# Product requirements: Dedupe workbench and agent-rendered UI

## Purpose

Provide a reliable duplicate-file workbench and a durable interaction boundary between its running UI and assistant/agent processes. The workbench must keep scans read-only until a reviewed plan is applied, preserve resumability, and let a human or agent inspect the UI state without guessing what was rendered.

## Users and actors

- **Human operator:** chooses paths, reviews duplicate plans, controls scans, and approves any quarantine or purge action.
- **UI process:** presents run state and accepts validated display configuration while remaining responsive to keyboard input.
- **Agent process:** requests lifecycle actions, sends declarative UI configuration, and reads back the rendered frame.
- **Scanner worker:** inventories and hashes files, records checkpoints/errors, and never deletes during scan or plan creation.

## Product requirements

1. The CLI accepts any two non-overlapping scan roots, including Unicode and whitespace paths.
2. The scanner groups by size, computes streaming SHA-256, uses a fingerprinted SQLite cache, detects hard links, skips symlinks, and records inaccessible/skipped paths.
3. Runs support start, status, pause, resume, stop/checkpoint, and restart while preserving valid cache entries. A run lock prevents concurrent writers.
4. Plan generation produces reviewable CSV and readable reports with full paths, sizes, hashes, keepers, actions, and estimated savings. Apply rechecks metadata/hash and moves copies to same-volume quarantine. Restore is supported; purge is separate and explicitly confirmed.
5. TUI input remains responsive. Long work and database access run outside the curses input loop.
6. The UI accepts versioned, declarative `ui.configure` data containing title, subtitle, status heading, panel text, clock mode, and registered menu actions. It validates and atomically publishes the accepted configuration, then redraws without restarting.
7. The UI publishes `ui-frame.json` from the actual curses screen buffer when the visible frame changes. `ui.observe` returns rows, dimensions, selected index, selected label, run ID, and observation time. This is text-frame observation, not a pixel screenshot.
8. Menu configuration selects only registered action identifiers. Configuration cannot carry shell commands, Python, or arbitrary executable callbacks.
9. The durable local file-queue transport allows separate processes with access to the same state directory to exchange requests, responses, display configurations, and observations. Network transport across hosts is a later extension; do not claim it exists until implemented and authenticated.
10. Runtime databases, frames, logs, reports, and drive-specific paths remain in ignored state directories. Tests use temporary fixtures only.

## UI protocol

`ui.configure` replaces the current display document with validated JSON. Supported fields:

```json
{
  "title": "Dedupe workbench",
  "subtitle": "Agent-updated display",
  "status": "RUN STATUS",
  "clock": "UTC",
  "panel": {"title": "Agent panel", "lines": ["Configuration accepted"]},
  "menu": [{"action": "codex-message", "label": "Message this Codex session"}]
}
```

`ui.observe` is the readback path. It must report the last frame actually published by the UI, return automated UI-in-the-loop `diagnostics` (flagging duplicate working indicators or repeated status lines), and clearly report when no frame is available. `ui.update` is a status message and must not be described as a display reconfiguration.

## Acceptance criteria

- A running compatible TUI visibly changes title/subtitle/status/panel/menu/clock after an agent sends `ui.configure`, without process restart.
- The agent can call `ui.observe` and receive the actual rendered text rows and selection state.
- Invalid fields, oversized content, and unregistered actions are rejected without replacing the last valid display.
- Restarting the TUI loads the latest durable configuration and then resumes live polling.
- `ui.observe` output is fresh while the TUI is rendering; stale or absent frames are identified.
- Scan lifecycle, plan/apply, restore, purge safeguards, and data preservation remain covered by fixture-only tests.

## Current implementation status

The local durable protocol implements `ui.configure` (including declarative UX fields `lang`, `render_mode`, `profile`, `bottom_right`, `shell`, `ai_profile`), `ui.observe` (with UI-in-the-loop `diagnostics`), a UTC/local/off clock, bidirectional `ui.chat.v1` conversation (`ui.prompt.submit`, `ui.prompt.list`, `ui.prompt.ack`, `ui.chat.reply`, `ui.chat.read`, `ui.chat.status` processing indicator), `ui.shell.v1` (`shell.exec`, `shell.confirm`, `shell.history`, `ai.hardware`, `hindawi.doctor`), and safe in-place reload signaling (`ui.reload.v1`) with registered `"agent-prompt"` and `"codex-message"` menu actions. The TUI provides a classic QBasic / Turbo C++ inspired `Alt+Key` top menu bar (`Alt+F`/`S`/`P`/`T`/`A`/`L`/`V`/`W`/`H`, `F10`), working `F6` / `Tab` window focus cycling across `SCAN` ↔ `AGENT CHAT` ↔ bottom-right pane (`AI SHELL` default, `AGENT MENU`, or `chat-only`), legacy terminal profiles (`turboc`, `mc`, `vt100`, `ascii`, `dos-mono`), selectable **APCISR 3-row (`urdha`/`madhya`/`nimna`) 9-grid** rendering alongside UTF-8 (`dedupe_apcisr.py`), localization across all **76 `hindawi2026.10` languages** + English (`dedupe_i18n.py`), real **Hindawi ILM** toolchain integration under `Alt+W` (`dedupe_hindawi.py`: build, compile, execute, GDB native-name debug, BURP ingest/reverse/check, sovereign stack), an embedded AI-assisted POSIX shell (`dedupe_shell.py`: `bash`/`sh`, persistent cwd, automatic error correction hints, mandatory `[y/N]` NL intention confirmation, single-key `[p]` Ollama model pull), local AI hardware acceleration (`dedupe_ai.py`), xterm bracketed paste, classic vertical scrollbars, centered double-bordered modal dialogs, `Ctrl+R` / `ui.reload` self-reload, and full UTF-8 curses text-frame readback. `restart` defaults to an incremental non-destructive rescan that skips unchanged files by `mtime_ns` and `size` while preserving completed hashes and quarantine records. Architecture and Agile sprint plans (including Sprint 3–4 Web UI/PWA, Android, and Windows Store targets) are in [ARCHITECTURE.md](ARCHITECTURE.md) and [AGILE_BACKLOG.md](AGILE_BACKLOG.md); end-user documentation is in [USER_GUIDE.md](USER_GUIDE.md). See [CONTEXT.md](CONTEXT.md) for the handoff and current run status.
