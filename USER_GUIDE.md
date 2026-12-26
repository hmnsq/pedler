<!-- Copyright (C) 2026 Abhishek Choudhary -->
<!-- SPDX-License-Identifier: GPL-3.0-only -->
# `dedupe-tool` User Guide

`dedupe-tool` is a Python 3.10+ standard-library CLI and classic keyboard-driven `ncurses` workbench for finding exact byte-for-byte duplicate files across arbitrary non-overlapping paths, reviewing deduplication plans, quarantining redundant copies safely, and collaborating with a local agent through a durable file-queue protocol.

## 1. Safety Model

- **Scans are strictly read-only.** Scanning and plan generation never modify, move, or delete user files.
- **No silent overwrites.** Applying a plan moves redundant copies into a same-volume `.dedupe-quarantine/<run_id>/` directory using atomic no-overwrite rename (`renameat2`/`RENAME_NOREPLACE` on Linux, `os.rename` on Windows) and writes an append-only `restore-manifest.jsonl`.
- **Approval is bound to the exact report.** `apply` requires `--confirm-plan <PLAN_SHA256>` matching `reports/dedupe-plan.csv`, and re-verifies every file's metadata and SHA-256 hash immediately before moving it.
- **Two-step permanent purge.** Running `purge <run_id>` prints file count and total bytes without deleting anything. Permanent removal requires a second call with `--confirm-run-id <run_id>`.
- **Hard links and symlinks.** Symlinks and non-regular files are skipped and recorded in `skipped.csv`. Hard links are detected so shared inodes are neither wrongly quarantined nor double-counted in reclaimed bytes.
- **Private state stays out of Git.** All scan databases, progress snapshots, logs, reports, and custom RSS feeds live in `.dedupe-state/` (ignored by Git).

## 2. Installation & Quick Start

No third-party Python packages are required at runtime.

```sh
python3 -m pip install .
# or run directly from the repository:
python3 dedupe_tool.py --help
```

Basic workflow on two disjoint directories `/path/a` and `/path/b`:

```sh
# 1. Start a read-only scan across two or more non-overlapping paths
python3 dedupe_tool.py --state-dir .dedupe-state scan --run-id my-audit --workers 8 /path/a /path/b

# 2. Check progress at any time
python3 dedupe_tool.py --state-dir .dedupe-state status my-audit

# 3. Generate reviewable plan and audit CSVs once the scan completes
python3 dedupe_tool.py --state-dir .dedupe-state plan my-audit
python3 dedupe_tool.py --state-dir .dedupe-state reports my-audit
python3 dedupe_tool.py --state-dir .dedupe-state show-plan my-audit

# 4. Apply ONLY after reviewing the CSV and copying its Plan SHA-256
python3 dedupe_tool.py --state-dir .dedupe-state apply my-audit --confirm-plan <PLAN_SHA256>

# 5. Restore quarantined files if needed
python3 dedupe_tool.py --state-dir .dedupe-state restore my-audit

# 6. Optional two-step permanent purge
python3 dedupe_tool.py --state-dir .dedupe-state purge my-audit
python3 dedupe_tool.py --state-dir .dedupe-state purge my-audit --confirm-run-id my-audit
```

## 3. Resumable Scans & Incremental Restart

The run database (`.dedupe-state/<run_id>/state.sqlite3`) uses SQLite WAL journaling with `synchronous=FULL` and an exclusive OS run lock (`run.lock`).

- **`pause <run_id>` / `stop <run_id>`**: Writes a control marker; the active scanner commits its current directory/hash batch, saves a checkpoint, and releases `run.lock`.
- **`resume <run_id>`**: Continues from the saved checkpoint after the prior scanner exits.
- **`restart <run_id>` (incremental by default)**:
  - **Preserves completed hashes, `files` records, `hash_cache`, and all quarantined/restored/purged `actions`.**
  - Re-walks directories and skips unchanged files whose `(size, mtime_ns)` match the database—so already-hashed files are not re-hashed.
  - Prunes vanished paths only after a complete inventory pass finishes (pausing or stopping mid-inventory discards nothing).
  - Resets `scan_started_at` and `progress.json` for accurate ETA.
- **`restart <run_id> --full`**: Explicitly clears the `files` table before re-walking, while still preserving `hash_cache` and all non-planned quarantine/restore `actions`.

## 4. Classic `Alt+Key` TUI Workbench

Launch the interactive `ncurses` workbench:

```sh
python3 dedupe_tool.py --state-dir .dedupe-state tui --run-id my-audit
# Or open directly into the live Agent Shell:
python3 dedupe_tool.py --state-dir .dedupe-state tui --run-id my-audit --view chat
```

### Top Menu Bar (`Alt+Key` Pulldowns)

| Shortcut | Menu | Actions |
|---|---|---|
| `Alt+F` | **File** | Compare files, Analyze file, Hex view/edit with backup, Split, Join, OpenTimestamps stamp, Reload UI in-place (`Ctrl+R`), Quit |
| `Alt+S` | **Scan** | Dashboard refresh, Start scan (new run), Pause, Stop, Resume, Incremental rescan (keep hashes), Full restart (keep hash cache) |
| `Alt+P` | **Plan** | Generate dedupe plan, View plan summary, Apply reviewed plan, Restore quarantined files, Purge quarantine (two-step) |
| `Alt+T` | **Tools** | Sync RSS headlines, TRIM dry-run/apply, Defrag analysis/apply (ext4 only) |
| `Alt+A` | **Agent** | Focus Agent Chat (right pane), Send prompt to agent, plus live agent-injected actions (`agent-prompt`, `codex-message`) |
| `Alt+L` | **Lang** | Switch UI language live across all **76 `hindawi2026.10` languages** + English (with quick picks, 76-language selector, and Romenagri phonetic input) |
| `Alt+V` | **View** | Configure UX live: Script Renderer (**UTF-8 1-row** vs **APCISR 3-row `urdha`/`madhya`/`nimna` 9-grid**), Bottom-right pane (`AI-Assisted Shell`, `Classic Agent Menu`, `Chat Only`), Legacy Terminal Profile (`Turbo C++`, `Midnight Commander`, `VT100 Mono`, `7-bit ASCII`, `DOS Mono`), Shell (`bash`/`sh`), Local AI Profile (`Auto`, `CUDA/RTX 3050`, `iGPU`, `CPU`, `Heuristic`), Local AI **Model Switcher** (`auto` or any installed Ollama model), One-Click `ollama pull qwen2.5-coder:3b`, and Local AI Hardware Probe |
| `Alt+W` | **Hindawi** | Real **Hindawi ILM** sovereign-stack toolchain & multi-file **Code Editor IDE** (zero reinvention): open/edit/bookmark multi-file projects, AI coder (`local` Ollama or `remote` OpenAI-compat), Build (`hindawi build` / `hindawicc`), Execute binary / GATE demos (`hindawi gate`), Debug with native names (`gdb -x ide/gdbinit` when `gdb` is installed), BURP Ingest / Reverse / Check, Sovereign Stack (`hindawi stack`), List 76 languages, Doctor, and original APCISR 3-row 9-grid preview |
| `Alt+H` | **Help** | Keyboard & `Alt+Key` shortcut reference, About & provenance summary (centered modal dialogs with scrollbars) |

### Navigation & Global Keys

- **`F6`** (and **`Tab`**): Cycle focus cleanly across windows — `SCAN` ↔ `AGENT CHAT` ↔ bottom-right pane (`AI SHELL` or `AGENT MENU`), highlighting the focused window with double borders.
- **`F10`**: Open or close the top menu bar.
- **`Left` / `Right`** (or `h` / `l` while a menu is open): Switch between top-level pulldown menus.
- **`Up` / `Down`** (or `j` / `k`): Move through pulldown items, scroll focused `SCAN`/`CHAT`, or browse `AI SHELL` command history.
- **`Enter`**: Run the highlighted menu item, submit chat message, or run shell command.
- **`Esc`**: Close an open pulldown menu, cancel a pending NL shell confirmation, or return focus to `SCAN`.
- **`F2`**, **`c`**, or **`Alt+C`**: Jump straight into/out of **AGENT CHAT**.
- **`Ctrl+R`**: Reload the TUI in place (`os.execv`) preserving active view, language, terminal profile, layout, shell, and AI profile without touching any running background scan.
- **`r`**: Refresh run status, conversation, and headlines immediately.
- **`q`** or **`Alt+X`**: Quit the TUI (detached scan workers keep running safely).

### Legacy Terminal Profiles & Configurable UX (`Alt+V` / `ui.configure`)

The TUI preserves every feature while letting both humans and connected AI agents tailor the interface declaratively:

- **Terminal Profiles** (`--profile`, `Alt+V`, `/profile <name>`, or `ui.configure` `"profile"`):
  - `turboc` (default): Classic high-contrast Turbo C++ / QBasic color workbench with double-border active frames.
  - `mc`: Midnight Commander classic blue panels with cyan/black selection bars.
  - `vt100`: Monochrome single-line Unicode box drawing for classic VT100/serial terminals.
  - `ascii`: Pure 7-bit printable ASCII borders (`+-|`, `#=|`) and scrollbars (`^#v:`) for antique or constrained terminals.
  - `dos-mono`: Hercules / DOS monochrome high-contrast reverse-video bars with double borders.
- **Configurable Bottom-Right Pane** (`--bottom-right`, `Alt+V`, `/layout <mode>`, or `ui.configure` `"bottom_right"`):
  - `shell` (default): Live **AI-Assisted POSIX Shell** (`bash`/`sh`) below Agent Chat.
  - `agent-menu`: Classic quick-launch Agent Menu.
  - `chat-only`: Expands Agent Chat to the full right column height.

### AI-First Shell Pipeline (`dedupe_shell.py`), Model Switcher & Built-In Read-Only AI Tools (`dedupe_ai.py`)

By default, the bottom-right pane runs an **AI-first POSIX shell** (`bash`, `sh`, `zsh`, or `dash`):

- **AI-first intention pipeline & `!cmd` raw bypass**: Inputs are evaluated for natural-language intent, typo correction, and context (preserving prior `STDOUT`+`STDERR` from `.agent/shell-history.jsonl`). Prefix any command with **`!`** (for example `!ls -la`) to bypass AI routing and execute the raw shell command directly.
- **`yes` / `ok` smart confirmation & correction**: Bare `yes` or `ok` confirms a pending AI suggestion or proposed command instead of hanging by invoking the GNU `yes` binary. Proposed NL-to-shell commands are **never executed automatically** — the pane displays the proposed command, explanation, and `[y:run / n:cancel]` prompt (`y` runs, `n`/`Esc` cancels).
- **Non-interactive `sudo` & `apt-get -y` notice**: Because the embedded pane is non-interactive, interactive `sudo` prompts fail fast instead of hanging. Privileged installs (for example `sudo apt-get install -y gdb`) should be run in a regular interactive terminal with `-y` when non-interactive flags are appropriate.
- **Automatic error observation**: Non-zero exits log a `shell_error` event to `.agent/shell-events.jsonl` and display a concise **`AI hint:`** correction suggestion right in the pane.
- **Local AI hardware profiles** (`--ai-profile`, `Alt+V`, `/ai <profile>`, or `ui.configure` `"ai_profile"`):
  - `auto` (default): Prefers NVIDIA CUDA → iGPU → CPU (via local Ollama at `DEDUPE_OLLAMA_URL`, default `http://127.0.0.1:11434`), falling back cleanly to deterministic offline heuristics when no model is loaded.
  - `cuda` / `rtx3050`: Tuned for 4 GiB VRAM GPUs (`qwen2.5-coder:3b` runs fast with full GPU offload; larger `7b-instruct-q3_K_M` models automatically tune `num_ctx: 2048` and a 75s timeout so they fit safely within 4 GiB VRAM).
  - `igpu`: Partial GPU layer offload for integrated Radeon/Intel GPUs (or host Ollama URL in WSL2).
  - `cpu`: Multi-threaded CPU-only inference (`num_gpu: 0`, recommended `qwen2.5-coder:1.5b`).
  - `heuristic`: Zero-VRAM deterministic offline typo/error/NL helper.
- **Local AI model switcher**: Switch active Ollama models live via **`Alt+V`**, typing **`/model <name|auto>`** in chat/shell, or launching with **`--ai-model <name>`**. Inspect detected hardware anytime via `Alt+V` → **Inspect Local AI Hardware** or `dedupe-tool agentctl <run_id> ai.hardware`.
- **Built-in read-only AI tools (Ollama `/api/chat`)**: During local AI turns, the model can invoke five read-only tools — `web_search`, `fetch_url`, `read_file`, `list_dir`, and `search_files` — to ground answers in real files and web results without modifying your workspace.

### Original APCISR C Engine, VGA Bitmap Fonts & Hindawi ILM Multi-File IDE

The repository integrates the real **Hindawi ILM** toolchain and original **APCISR** assets rather than reimplementing the compiler or glyph renderer:

- **Original APCISR C engine & VGA bitmap fonts**: Local builds expose `tmp/hindawi-local/lib/libapcisr.so` alongside the original `devnagri.f08` (8×8) and `devnagri.f16` (8×16) VGA bitmap fonts (`tmp/hindawi2026.10/docs/trace/apcisr/src/`). The Web IDE pairs these with an APCISR WASM + `devnagri.f16` 8×16 bitmap canvas.
- **Three real surfaces** for the **Hindawi ILM Multi-File Code Editor IDE** (bookmarks, multi-file editing, BURP Hindi/Indic view transduction, build/run/debug, and selectable local/remote AI coder):
  - **Text / TUI**: Press **`Alt+W`** (`Hindawi`) in the `ncurses` workbench.
  - **Web**: Open **`http://127.0.0.1:8765/ide`** from `dedupe-tool web`.
  - **App (PWA / TWA / MSIX)**: Launch directly from the **Hindawi ILM IDE** app shortcut defined in `packaging/android-twa.json` and `packaging/windows-msix-manifest.xml` (manifests are ready for Bubblewrap/PWABuilder packaging; not yet published to app stores).
- **Debugger note**: Native-symbol debugging (`gdb -x ide/gdbinit`) requires `gdb` to be installed separately by the user (`sudo apt-get install -y gdb`).

### Right-Side Agent Chat (`F2` / `c` / `Tab`), Scrollbars & Indic Languages

- **In-place right-pane chat (no modal surprise)**: Pressing `F2`, `c`, `Alt+C`, or `Tab` focuses the right-side **AGENT CHAT** window directly in place (highlighting its border as `╔═ AGENT CHAT [ACTIVE] ═╗` while keeping the left `SCAN` pane live beside it).
- **Classic vertical scrollbars (`▲ █ ░ ▼`)**: Rendered along the right edge of the Agent Chat pane, scrollable `SCAN` pane, and Help/Result modal dialogs.
- **Classic QBasic / Turbo C++ modal dialogs**: Help, About, Results, Input Prompts, and the Hex Viewer open as centered double-bordered (`╔═══╗`) modal windows with drop shadows and `[ OK ]` / `[ Enter: OK ] [ Esc: Cancel ]` controls.
- **Devanagari & Gujarati localization (`dedupe_i18n.py`)**: Informed by Hindawi's APCISR (2003–2006) & Romenagri lineage and modernized for UTF-8 `ncursesw` with grapheme-aware display width:
  - Launch with `--lang en|hi|mr|sa|gu`, switch live via **`Alt+L`**, type `/lang hi|mr|sa|gu|en` in chat, or set `"lang"` declaratively via `ui.configure`.
  - Type natively using your OS Unicode IME, or enable phonetic Romenagri → Devanagari/Gujarati conversion via `/translit on` (or `Alt+L`).

The right-side Agent Chat places a natural, always-active multi-line shell prompt (`dedupe:<run_id>> `) **inside** the chat body box below an inner divider (`╟───╢`), with zero cursor flicker:

- **No blind typing**: Long messages wrap naturally across up to 5 visible lines with a live character count and full cursor editing (`Left`/`Right`, `Home`/`End`, `Backspace`, `Delete`, `Ctrl+U` to clear).
- **Live processing indicator**: Immediately shows an animated spinner (`⠋ Processing prompt (1 pending, Ns)...`) on submit and switches to `⠋ <Agent> is working: <detail> (Ns)` when the connected agent reports status via `ui.chat.status`, clearing automatically when a reply arrives.
- **Live streaming**: Replies appear in the transcript automatically—even while you are typing—with `[HH:MM:SS]` UTC timestamps and turn separators.
- **Built-in slash commands**:
  - `/back`, `/dashboard`, or `/exit` — return to the twin-pane Dashboard.
  - `/reload` — reload the TUI in place right back into the Agent Shell.
  - `/clear` — clear the current composer buffer.

## 5. Standalone File & Filesystem Utilities

All utilities in `dedupe_ops.py` are available from both the CLI and `Alt+F` / `Alt+T` menus:

```sh
dedupe-tool compare /path/a/file1 /path/b/file2
dedupe-tool analyze /path/a/file1 [--no-hash]
dedupe-tool hex-view /path/a/file1 --offset 0 --length 256
dedupe-tool hex-edit /path/a/file1 --edit 0x10=ff --fingerprint <FP> --apply
dedupe-tool split /path/a/large.bin /path/a/parts-dir --part-size 104857600
dedupe-tool join /path/a/parts-dir/split-manifest.json /path/a/rejoined.bin
dedupe-tool timestamp /path/a/file1 [--wait]
dedupe-tool trim /mount/point [--apply --confirm /mount/point]
dedupe-tool defrag /ext4/path [--apply --confirm /ext4/path]
```

- `hex-edit` verifies the file fingerprint and saves a verified backup before applying byte edits atomically.
- `split` / `join` verify every part and the whole-file SHA-256 and refuse to overwrite existing destinations.
- `trim` defaults to `--dry-run` and `defrag` defaults to analysis-only (`-c`, ext4 only); applying requires exact mount/path confirmation.

## 6. Local Agent Protocol (`agentctl`)

The local controller uses `.dedupe-state/<run_id>/.agent/` via `atomic_file_queue.py` (no Unix sockets or network server required).

```sh
# Start/ensure controller for a run
dedupe-tool agent start my-audit

# Scan lifecycle control
dedupe-tool agentctl my-audit status
dedupe-tool agentctl my-audit pause
dedupe-tool agentctl my-audit stop
dedupe-tool agentctl my-audit resume
dedupe-tool agentctl my-audit restart [--full]
dedupe-tool agentctl my-audit plan

# Live declarative UI display & curses text-frame readback
dedupe-tool agentctl my-audit ui.configure --display-json '{"title":"DEDUPE WORKBENCH","clock":"UTC","profile":"turboc","bottom_right":"shell","shell":"/bin/bash","ai_profile":"auto"}'
dedupe-tool agentctl my-audit ui.observe
dedupe-tool agentctl my-audit ui.update --message "Status note" --severity info
dedupe-tool agentctl my-audit ui.reload --reason "Load updated UI"
dedupe-tool agentctl my-audit ui.self_heal [--full]

# Local-AI self-diagnosis & bounded self-healing (never touches target drives or scan DBs)
dedupe-tool self-heal my-audit [--apply] [--no-llm] [--ai-profile auto] [--ai-model qwen2.5-coder:3b]

# Cassette-mountable workbench & challenge-gated config provenance
# Challenge prompt: "Gabbar Singh ka Fauj Hai" -> reply: "Yes Sir" (case-insensitive; bare y/yes refused)
dedupe-tool --list-cassettes
dedupe-tool --mount-cassette ui.web --web-port 8766 --challenge-reply "Yes Sir"
dedupe-tool --unmount-cassette ui.apcisr --challenge-reply "Yes Sir"
dedupe-tool --cassette-config path/to/cassettes.json --challenge-reply "Yes Sir"
dedupe-tool agentctl my-audit cassette.list
dedupe-tool agentctl my-audit cassette.mount --cassette-id ui.web --port 8766 --challenge-reply "Yes Sir"
dedupe-tool agentctl my-audit cassette.unmount --cassette-id ui.apcisr --challenge-reply "Yes Sir"
dedupe-tool agentctl my-audit ui.configure --display-json '{"title":"DEDUPE"}' --challenge-reply "Yes Sir"

# AI-assisted shell & local AI hardware probe (ui.shell.v1)
dedupe-tool agentctl my-audit ai.hardware
dedupe-tool agentctl my-audit shell.exec --message "pwd"
dedupe-tool agentctl my-audit shell.confirm --message "yes"
dedupe-tool agentctl my-audit shell.history

# Bidirectional agent conversation (ui.chat.v1)
dedupe-tool agentctl my-audit ui.prompt.submit --message "Check scan progress"
dedupe-tool agentctl my-audit ui.prompt.list [--all]
dedupe-tool agentctl my-audit ui.chat.status --state working --sender Agent --message "Inspecting run..."
dedupe-tool agentctl my-audit ui.chat.reply --sender Agent --message-id <ID> --message "Done."
dedupe-tool agentctl my-audit ui.chat.read
dedupe-tool agentctl my-audit ui.prompt.ack --message-id <ID>
```

Display configurations are strictly declarative JSON and never carry shell commands or executable code. `ui.observe` returns rendered curses text rows, dimensions, active view, selection state, and freshness (`fresh: true` when heartbeat age ≤ 5 seconds).

## 7. Authenticated Web UI / PWA (Desktop, Android & Windows Store)

Launch the stdlib-only Web UI / PWA gateway wrapping the same `dedupe_agent.py` protocol:

```sh
# Localhost only (default):
python3 dedupe_tool.py --state-dir .dedupe-state web --run-id my-audit --port 8765

# Opt-in LAN access for Android phone (uses bearer token stored in .agent/web-token.json):
python3 dedupe_tool.py --state-dir .dedupe-state web --run-id my-audit --host 0.0.0.0 --port 8765
```

- All `/api/*` endpoints require `Authorization: Bearer <token>` (persisted privately in `.dedupe-state/<run_id>/.agent/web-token.json` with `0600` permissions).
- Serves `/manifest.json` (`display: standalone`) and `/sw.js` with two launch surfaces: **`/`** (Dedupe Workbench) and **`/ide`** (Lekhak / Hindawi ILM Multilingual IDE with 9 classic menus `File`/`Edit`/`Search`/`Shaili`/`Lang`/`Compile`/`Run`/`AI`/`Help`, all 9 shailis, all 76 `project-ilm/ilm_<lang>` languages and notebooks/GATE demos, Compilation Stages, `Hin2Std`/`Std2Hin`, `stdin` `प्रविष्टियाँ`, ELF `nm` symbols, Keyword Reference, authentic APCISR WASM + `devnagri.f16` 8×16 bitmap canvas, bookmarks, build/run/debug, and local/remote AI coder). The same 9-menu Lekhak IDE opens in the TUI via `F4` or `Alt+W` (defaulting to native Hindawi source such as `hindawi_main.c` for Hindi). Manifests in `packaging/` are ready for Bubblewrap (Android TWA) and PWABuilder/`makeappx` (Windows MSIX) packaging; store signing and publication have not been performed yet.
- Provides live Scan & Hardware status, bidirectional Agent Chat, AI-Assisted Shell with `[y/N]` NL confirmation, live TUI `ui.configure` controls, and APCISR 3-row 9-grid preview.

## 8. Provenance Ledger & RSS News Ticker

The repository maintains a local append-only SHA-256 hash chain at `provenance/ledger.jsonl` covering contract snapshots, existing Git commit anchors, and minimal RSS headline citations (metadata, timestamps, link, and Wayback availability checks only—never article bodies).

```sh
dedupe-tool ledger verify
dedupe-tool ledger record-contracts
dedupe-tool ledger anchor-git

dedupe-tool news feeds
dedupe-tool news add "Feed Name" https://example.org/rss.xml --keyword robotics
dedupe-tool news remove "Feed Name"
dedupe-tool news update [--per-feed 4]
dedupe-tool news ticker
```

## 9. Running the Fixture Test Suite

All tests run exclusively on temporary fixtures under repo-local `tmp/tests/` and never touch real user drives:

```sh
python3 -m unittest discover -s tests -v
```
