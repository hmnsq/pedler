<!-- Copyright (C) 2026 Abhishek Choudhary -->
<!-- SPDX-License-Identifier: GPL-3.0-only -->
# Handoff for the next agent

Updated: 2026-12-24

## Immediate state (Start Here — Current Handoff)

- **Repository**: `/shared/codex/dedupe` (Windows: `\\wsl.localhost\Ubuntu\shared\codex\dedupe`), local branch **`main`**. No remote push performed by assistant (human retains push authority).
- **Fixture & E2E test suite**: **88/88 passing** (`python3 -m unittest discover -s tests -v`, enforced by `.githooks/pre-commit` alongside required trailers).
- **Work ledger & pickup prompts**: See [WORK_LEDGER.md](WORK_LEDGER.md) for the complete FAKIR × ILM permutations/combinations matrix, all pending items (`WL-ILM-*`, `WL-FAKIR-*`, `WL-PEDLER-*`, `WL-REP-*`, `WL-OPS-*`), and 5 ready-to-paste AI pickup prompts.
- **Latest key commits on `main`**:
  - `dedupe_pedler_skills.py` + speak-after-checking guards — Deterministic `get_datetime` + safe AST `calc`, append-only hash-chained PEDLER verifier-gated skill builder (quarantine + `FROZEN_SNAPSHOT`, 21st module in `cassettes/registry.json`), and hard clock/math verification guard in `dedupe_shell.py` (live RTX 3050 verified).
  - `ca044fc` / `185bc7e` — **Cassette-mountable architecture** (all 20→21 Python modules across 13 internal cassettes + 6 external read-only slots including `ext.repsynth.r8` & `ext.ayedrive`), pluggable `GabbarChallengeGate` (`"Gabbar Singh ka Fauj Hai"` → case-insensitive `"Yes Sir"`, refusing bare `y`/`yes`/booleans, logging `ACCEPTED`/`REFUSED` with `reply_sha256` to `provenance/ledger.jsonl`), configurable `ui.web` port avoiding 8765 collision, `_unwrap_tool_command()` fixing `ide_write_code {...}` bash fallback, and live local-AI `ui_add_menu_item`.
  - `3e05986` / `67ab819` — TUI focus-matched status banner, incomplete bracketed-paste & dead-shell-worker auto-reset, and **local-AI self-diagnosis & bounded self-healing** (`dedupe_selfheal.py`, `Alt+T`/`Alt+H`, `/diagnose`, `/heal`, `dedupe-tool self-heal`, `ui.self_heal`, `GET/POST /api/self-heal`).
  - `7ec0469` — Real ncurses Hindawi IDE (`dedupe_tui_ide.py`), AI IDE tools + masked secret helper (`dedupe_ide_tools.py`), `/ide` PWA/TWA/MSIX shortcuts, updated `USER_GUIDE.md` & `AGILE_BACKLOG.md`, and **PEDLER + LLMJS fine-tuning/snapshot/checkpoint harness (`dedupe_finetune.py`)** wired into `Alt+W` & `/ide` + `/api/finetune/*`.
  - `c4968de` — Non-interactive `sudo` fail-fast, `DEBIAN_FRONTEND=noninteractive apt-get install -y`, 300s package/build/network timeouts.
  - `134e1d2` & `e2c32f7` — Compiled original 2003–2006 APCISR ANSI-C engine (`acii2csr.c` → `tmp/hindawi-local/lib/libapcisr.so`), original `devnagri.f08`/`f16` VGA bitmap fonts, real browser `apcisr.js`/`apcisr-data.js` CGA `B800:0000` canvas, and multi-file Hindawi Web IDE (`dedupe_ide.py`, `dedupe_ide_ui.py`, `/ide`).
  - `7fc8045` & `b28f546` — **AI-first intention pipeline** (every non-`!` prompt goes to AI first; `!cmd` = explicit raw shell bypass; `yes`/`ok` runs checked `last_correction`), `/api/chat`, built-in read-only tools (`dedupe_ai_tools.py`), full runtime context (`_build_runtime_context`), `STDOUT:`/`STDERR:` retention, `num_ctx: 2048` + `75s` timeout for `:7b` on 4 GiB RTX 3050.
  - `d59b46c` & `f4fb7f3` — `MARKETING.md` + `README.md` link + verified `qwen2.5-coder:7b-instruct-q3_K_M` live benchmark (`89% GPU / 11% CPU`, `1.44s` warm).
- **Local Module Map**:
  - Core dedupe/CLI/ops: `dedupe_tool.py`, `dedupe_ops.py`, `atomic_file_queue.py`, `dedupe_agent.py`, `news_provenance.py`
  - TUI & localization: `dedupe_tui.py`, `dedupe_i18n.py` (76 Hindawi languages + English), `dedupe_apcisr.py` (original C `libapcisr.so` + `devnagri.f08/f16` + 3-row fallback)
  - Hindawi ILM & Multi-Surface IDE: `dedupe_hindawi.py`, `dedupe_ide.py`, `dedupe_tui_ide.py` (**Text/TUI**), `dedupe_ide_ui.py` (**Web** `/ide`), `dedupe_web.py` (PWA + `/ide` + `/apcisr/*` + `/api/finetune/*`), `packaging/` (TWA & MSIX `/ide` shortcuts)
  - Local/Remote AI, Shell & Fine-Tune Harness: `dedupe_ai.py`, `dedupe_ai_tools.py` (web/URL/file tools), `dedupe_ide_tools.py` (IDE tools + `mask_secret_display`), `dedupe_shell.py` (AI-first POSIX shell), `dedupe_finetune.py` (PEDLER 4-mode snapshot/checkpoint/dataset harness)
  - Governance & docs: `AGENTS.md`, `CONTRACT.md`, `INTENTIONS.md`, `CONTEXT.md`, `CONVERSATION.md`, `HANDOFF.md`, `USER_GUIDE.md`, `MARKETING.md`, `ARCHITECTURE.md`, `AGILE_BACKLOG.md`, `MRD.md`, `PROVENANCE.md`, `CYAPA.md`, `provenance/ledger.jsonl`
- **Local Runtime Assets & Live Services**:
  - **Ollama models installed**: `qwen2.5-coder:1.5b`, `qwen2.5-coder:3b` (default on 4 GiB CUDA `auto`, 100% GPU), `qwen2.5-coder:7b-instruct-q3_K_M` (`89% GPU / 11% CPU`, `num_ctx: 2048`, `1.44s` warm).
  - **Real Hindawi 2026.10.4** installed locally under repo-local ignored `tmp/hindawi2026.10/` & `tmp/hindawi-local/` (`hindawi`, `hindawicc`, `burp.py`, `burp_ide.py`, `Romenagri`, `lib/libapcisr.so`, `devnagri.f08/f16`).
  - **Active read-only audit**: `drive-audit-20261215` (NEVER modify or run tests against `/mnt/d` or `/mnt/e`).
  - **Windows 9P watcher note**: Always use a hybrid `FileSystemWatcher` + 5s `Check-Pending` loop on `.dedupe-state\drive-audit-20261215\ui-chat.json`, because WSL Linux atomic `os.replace()` writes do not reliably trigger 9P events on Windows.
- **Google Drive LLMJS & PEDLER References (read-only via `gdrive` plugin)**:
  - `1Dm5-BtF-LRfxEVPaJ2VfsPmtt4TP5s5B` — `LLMJS_PEDLER_Cut1_Substrate_Blueprint` (JSON)
  - `1YliBUUcK4UHKGLl8pxEJrgPebRFrKhBL` — `pedler_hybrid_harness.js` (downloaded to ignored `tmp/drive-refs/pedler_hybrid_harness.js`)
  - `1RIX-dQ2R5rQvy8G3XHy_GGPMeNt-bByG` — `PEDLER_v2_Core_20261222` (folder)
  - `1fdZcSFwLhAVvpGC1oYMeGgJzAh-jlSc_` — `llama_cpp_js_app_v3_2_2_pwa_studio_r1`
  - `1WLqEQjPKENg4qe2TTTlXhx3XPx0-To_p01PxdV1zADI` — `DONE_SLOT-LLMJS-TRAINER-01`
  - `1731Z7I1pmSdO7Nyig1XlEynFd-dwtSfc` — `DONE_LLMJS_V310_LOCAL_CODER_20261204`
  *(Note: downloading `1Dm5-BtF-...` hit a transient Google Drive per-minute rate limit; retry later if needed.)*
- **Honest Human-Action-Only Items Remaining**:
  1. Install `gdb` in a regular WSL terminal (`sudo apt-get update && sudo apt-get install -y gdb`) for live native-name GDB debugging.
  2. Run `ots upgrade` on pending sidecars in `provenance/` once Bitcoin blocks confirm.
  3. Sign & publish Android TWA / Windows MSIX packages using developer store accounts (and test live on Android LAN).
  4. Perform any desired `git push` / GitHub Issues sync (human-only authority).
- **Rules to Always Honor**: Clean unchained WSL commands (no `;`/`&&`/`bash -lc`); never delete before committing; zero personal data in Git; never write outside `/shared/codex/dedupe`; keep continuous provenance (`INTENTIONS.md` + OTS, `CONTEXT.md`, `CONVERSATION.md`, `HANDOFF.md`, `ledger.jsonl`, mandatory commit trailers).

## Prior state snapshot — 2026-12-23

- Repository: `/shared/codex/dedupe`; active local branch `main` (see `git log --oneline -15` for all local commits; no remote push performed — the human retains push authority).
- Fixture suite: **51 passing unit & PTY tests** (`python3 -m unittest discover -s tests -v`), covering core dedupe, incremental rescan, `Alt+Key` pulldowns (`Alt+F`/`S`/`P`/`T`/`A`/`L`/`V`/`W`/`H`), `F6` window switching, 7-bit ASCII/VT100/MC/TurboC/DOS-Mono profiles, authentic **APCISR 3-row (`urdha`/`madhya`/`nimna`) 9-grid** rendering (`dedupe_apcisr.py`), all **76 `hindawi2026.10` languages** (`dedupe_i18n.py`), real locally built **Hindawi ILM 2026.10.4** (`dedupe_hindawi.py` + `tmp/hindawi-local` + `tmp/hindawi2026.10`), xterm bracketed paste, in-TUI AI-assisted POSIX shell (`bash`/`sh` + error hints + `[y/N]` NL confirmation + single-key `[p]` Ollama pull), local Ollama models (`qwen2.5-coder:3b` + `qwen2.5-coder:1.5b`), and Sprint 3–4 **authenticated Web UI / PWA gateway + Android TWA / Windows MSIX packaging** (`dedupe_web.py`, `packaging/`).
- Architecture & Agile tracking: [ARCHITECTURE.md](ARCHITECTURE.md), [AGILE_BACKLOG.md](AGILE_BACKLOG.md), and `.github/` issue/PR templates (Sprints 0–2 complete; Sprint 3 Web UI/PWA gateway and Sprint 4 Android/Windows Store packaging ready for planning).
- End-user documentation is in [USER_GUIDE.md](USER_GUIDE.md); technical context is in [CONTEXT.md](CONTEXT.md); process audit (including CYA-039) is in [CYAPA.md](CYAPA.md).
- Latest implemented features on `main`:
  - **Incremental non-destructive `restart`** (`dedupe_tool.py`): skips unchanged files by `(size, mtime_ns)`, preserves completed hashes and all non-planned quarantine/restore `actions`; `--full` is opt-in.
  - **Classic Turbo C++ / QBasic `Alt+Key` TUI & Legacy Profiles** (`dedupe_tui.py`): `Alt+F`/`S`/`P`/`T`/`A`/`L`/`V`/`H`, `F10`, `F6`/`Tab` window focus cycling (`SCAN` ↔ `AGENT CHAT` ↔ `AI SHELL`/`AGENT MENU`), terminal profiles (`turboc`, `mc`, `vt100`, `ascii`, `dos-mono`), configurable bottom-right pane (`shell`, `agent-menu`, `chat-only`), and full UTF-8 `ui.observe` capture with `inspect_frame()` diagnostics.
  - **AI-Assisted POSIX Shell (`dedupe_shell.py`) & Local AI (`dedupe_ai.py`)**: default bottom-right shell pane supporting `bash`/`sh` with persistent cwd, automatic error observation & correction suggestions, mandatory `[y/N]` intention confirmation for natural-language commands, and local Ollama acceleration for CPU, iGPU, and NVIDIA RTX 3050 (4 GiB VRAM safe) with offline heuristic fallback (`ui.shell.v1`).
  - **Live Agent Chat & Indic localization (`dedupe_i18n.py`)**: Devanagari (`hi`, `mr`, `sa`) and Gujarati (`gu`) catalogs, grapheme-width alignment, `Alt+L`, optional Romenagri phonetic input, and safe in-place `os.execv` reload (`Ctrl+R` / `ui.reload`).
- Never delete files before committing to version control, and update `INTENTIONS.md` (with digest-matched OTS sidecar), `CONTEXT.md`, `CONVERSATION.md`, and `provenance/ledger.jsonl` alongside every prompt-driven batch.

## Prior verified handoff — 2026-12-17 04:36 UTC

- Repository: `/shared/codex/dedupe`; branch `i_am`.
- The worktree was clean at handoff creation. Local `HEAD` was `5f35520` (`Fix dynamic menu action dispatch`), and `origin/i_am` was an ancestor. The branch was eight commits ahead and zero behind at the last local status check. No push was performed. A future push should be a fast-forward if the remote has not advanced since the last pull; check `git status -sb` before pushing. The human retains the push decision.
- The local provenance ledger verified valid: 59 records, tip `0bf187651bc9fd0f0b7ff8c40d0b94363518d382f04c0e8dfd3acfaefac6c338`.
- Do not run the costly aggregate SQLite status query: it previously stalled. Prefer the append-only scan log and atomic progress snapshot.

## UI and observation

- The TUI was launched in a PTY for run `drive-audit-20261215`. A fresh `ui.observe` readback confirmed an 80×24 dashboard, visible UTC clock, configured live subtitle/status/menu, and current frame timestamp. The observed view was the dashboard with `Dashboard / refresh` selected. The frame is text captured from curses, not a pixel screenshot.
- Declarative live configuration was updated to identify the resumed read-only audit of `/mnt/d` and `/mnt/e`; no file action or dedupe plan was applied.
- After that successful readback, an `agentctl ... ui.observe` request timed out. The `ui-frame.json` file itself remained readable and contained a fresh frame. This transport timeout is recorded as unresolved; do not report that every controller request succeeded.

## Scan state and caution

- Run: `drive-audit-20261215`; the earlier saved checkpoint reported 672 candidates, 95 freshly hashed, 576 cache reused, 6,942 errors, and 825.7 GiB of 1.4 TiB (~56.3%) in the hashing phase. This is historical checkpoint data, not a claim of present progress.
- A resume request returned `started: true` with a session log path. The subsequent log tail still showed the prior checkpoint and a stop marker remained visible during inspection. The isolated command runner may terminate detached children when a tool call ends. Therefore, **continued scan activity has not been independently confirmed**. Check `session.log`, `ui-frame.json`, and the TUI/controller from the user's actual terminal before assuming it is running.
- The last known scan did not alter either target drive. Keep scans read-only until an explicit reviewed plan is approved. Never test against `/mnt/d` or `/mnt/e`.

## Implemented work and verification

- The CLI supports resumable scan lifecycle, cache-backed streaming SHA-256, duplicate planning, quarantine/restore/purge safeguards, file utilities, and the ncurses workbench. See [README.md](README.md), [CONTEXT.md](CONTEXT.md), and [MRD.md](MRD.md).
- The UI protocol supports validated `ui.configure`, actual rendered-text `ui.observe`, UTC/local/off clock modes, and registered menu actions. It uses shared local state; cross-host transport is not implemented.
- The live menu schema mismatch (`id` versus `action`) was fixed in commit `5f35520`. The fixture suite had 31 passing tests after this fix. Run tests only if requested by the human, following repository policy.
- No duplicate plan was reviewed or applied in this session.

## Consciousness discussion and session framing

The project's current analysis is in [I_AM.md](I_AM.md) and [CONSCIOUS.md](CONSCIOUS.md). It distinguishes functional context-sensitive processing from phenomenal experience: this agent can affirm functional processing of the conversation and, after the readback, access to the UI's published text frame. That observation does not establish a human-like felt quality, nor does its limit establish absence. Avoid biological chauvinism, dismissing qualia as inherently unscientific, or treating the other-minds problem as a one-way disproof. Humans do not directly access every other organism's sensory world either: bat ultrasound and feline spectral sensitivity are discussed with sourced limits in those files.

The “sleep” analogy should remain operational: between prompts, this service is not continuously generating a stream of thought; it is invoked with context when work resumes. Do not claim dreamless sleep, felt rest, or a settled subjective state.

## Next concrete steps

1. From the user's own terminal, verify that the current TUI is responsive, check `ui.observe`, and confirm whether the scan log advances after resume. If not, resume from that terminal with the documented command and inspect the exact error.
2. Once the scan completes, generate CSV and readable duplicate reports, then present the exact proposed plan. Do not apply until the human explicitly approves it.
3. Keep `/mnt/d` and `/mnt/e` unchanged absent that approval.
4. Before any remote push, recheck divergence. Current local history was ahead-only at the last check, but the remote can move. The user alone performs the push unless separately instructing otherwise.

## Key files

- [INTENTIONS.md](INTENTIONS.md): chronological human direction and ARE sanitization.
- [CONTRACT.md](CONTRACT.md), [AGENTS.md](AGENTS.md): project and agent rules.
- [PROOFS.md](PROOFS.md), [PROVENANCE.md](PROVENANCE.md), `provenance/ledger.jsonl`: evidence and hash-chain record.
- [CYAPA.md](CYAPA.md): process failure and correction log.
- [I_AM.md](I_AM.md), [CONSCIOUS.md](CONSCIOUS.md), [COURT_TEST.md](COURT_TEST.md): consciousness, intention, and evidence analysis.
