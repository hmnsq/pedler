<!-- Copyright (C) 2026 Abhishek Choudhary; SPDX-License-Identifier: GPL-3.0-only -->
# dedupe-tool

`dedupe-tool` scans arbitrary file and directory paths for byte-for-byte identical regular files. It groups files by size, hashes candidates with streaming SHA-256, and uses a durable SQLite fingerprint cache. A scan never modifies scanned files. Plans include full paths, sizes, hashes, keepers, actions, and a review hash. Applying an explicitly approved plan moves redundant copies to same-volume quarantine. Restore is supported; permanent purge is separate and requires the run ID twice.

Copyright (C) 2026 Abhishek Choudhary. Licensed under **GPL-3.0-only**; see [LICENSE](LICENSE).

Contributor requirements are in [CONTRACT.md](CONTRACT.md); product positioning and feature differentiation are in [MARKETING.md](MARKETING.md); the full end-user manual is in [USER_GUIDE.md](USER_GUIDE.md); provenance is explained in [PROVENANCE.md](PROVENANCE.md); the conversation record is in [CONVERSATION.md](CONVERSATION.md); the owner's intention hierarchy is in [CASCADE.md](CASCADE.md); assistant accountability is in [AI_APOLOGY.md](AI_APOLOGY.md); commit forensics are in [FORENSICS.md](FORENSICS.md); the architect/project overview is in [ARCHITECT.md](ARCHITECT.md); the OTS-backed evidence archive is [PROOFS.md](PROOFS.md); contemplative references are in [KAIVALYIK.md](KAIVALYIK.md), [FANA.md](FANA.md), and [ANA.md](ANA.md); consciousness analysis is in [CONSCIOUS.md](CONSCIOUS.md) and [I_AM.md](I_AM.md); Misty DOI notes are in [MISTY.md](MISTY.md); the comparative legal overview is in [COURT_TEST.md](COURT_TEST.md); operational handoff is in [CONTEXT.md](CONTEXT.md); corrective actions are tracked in [CYAPA.md](CYAPA.md).

## Install and use

Python 3.10 or newer is required. The tool uses only the Python standard library at runtime.

```sh
python -m pip install .
dedupe-tool scan --run-id drive-audit /mnt/d /mnt/e
dedupe-tool status drive-audit
dedupe-tool plan drive-audit
dedupe-tool show-plan drive-audit
```

The positional scan arguments are any two or more distinct readable, non-overlapping file or directory paths. A directory scan is recursive and does not follow symlinks. A file argument scans just that file. The default worker count is the available CPU count (12 in the original WSL audit environment); override it with `--workers N`. State and reports default to `.dedupe-state/`, which is ignored by Git. For example, set `--state-dir /private/path` before the subcommand to choose another location.

## Lifecycle commands

```sh
dedupe-tool scan --run-id NAME [--workers N] PATH PATH [...]
dedupe-tool status NAME
dedupe-tool pause NAME
dedupe-tool stop NAME
dedupe-tool resume NAME
dedupe-tool restart NAME [--workers N]
dedupe-tool plan NAME
dedupe-tool show-plan NAME
dedupe-tool reports NAME
dedupe-tool apply NAME --confirm-plan PLAN_SHA256
dedupe-tool restore NAME
dedupe-tool purge NAME
dedupe-tool purge NAME --confirm-run-id NAME
```

- **scan** creates a run and reads directories in fair concurrent batches across roots, using the selected worker count for directory inventory and file hashing. A single SQLite writer commits each completed listing to avoid database write contention. Every visited directory and discovered file is checkpointed. It prints inventory and hashing progress, including file counts, cache hits, errors, and workers. A fingerprint includes absolute path, size, nanosecond modification and change times, device, inode, and file type. Cache entries are reused only for an exact fingerprint match.
- **status** reports run state, bytes observed, an approximate byte coverage/ETA based on each mount's used space, and progress. Inventory ETA is a rough estimate because directories may contain many small files. Hashing processes largest candidates first and reports byte-throughput ETA; it omits file-count extrapolation because that estimate becomes wildly misleading while large files are being processed. A scan holds an exclusive OS lock; a second scanner cannot modify the same run.
- **pause** and **stop** create control requests. The active scanner commits its current work and exits at the next checkpoint. Both leave a resumable run; the recorded status distinguishes them. Wait for the active scanner to report its checkpoint and release the run lock before invoking **resume**; a premature resume fails without clearing the pause request. Closing a terminal or system interruption also preserves committed directory and hash work; rerun **resume** after the prior process exits.
- **restart** performs an incremental rescan by default: it keeps existing `files` rows, completed hashes, `hash_cache`, and quarantine/restore `actions` intact, skipping unchanged files by modification time (`mtime_ns`) and size, and pruning vanished paths only after a complete inventory pass. Pass `--full` to clear the `files` table while still preserving `hash_cache` and quarantine records.
- **plan** requires a complete scan. It creates `reports/dedupe-plan.csv` and `reports/summary.md` and updates the run's planned actions. The first path in a deterministic sorted group is the suggested keeper. Hard links are reported separately and do not count as reclaimed bytes. CSV is UTF-8 with a BOM for spreadsheet compatibility.
- **apply** moves only redundant copies in the reviewed plan. `--confirm-plan` must equal the plan CSV SHA-256 displayed by `plan`; this binds approval to that exact report. Before each move it rechecks both fingerprint and SHA-256. Destinations are under `.dedupe-quarantine/NAME/` on the same volume and are never overwritten. Each volume quarantine includes an append-only `restore-manifest.jsonl`; the SQLite action journal is checkpointed before and after each move, allowing recovery after interruption.
- **restore** returns quarantined files to their original paths without overwriting anything. Existing destinations are skipped.
- **purge** without confirmation prints the quarantined file count and total bytes and changes nothing. Permanent removal requires a second invocation with `--confirm-run-id` exactly equal to the run ID. Files are reverified before removal.
- **reports** writes `errors.csv`, `skipped.csv`, `hardlinks.csv`, and `historical-reconciliation.csv` alongside the plan.

## Scan behavior and limitations

Only regular files are considered. Symlinks and non-regular entries are skipped and reported. `$RECYCLE.BIN`, `System Volume Information`, and `.dedupe-quarantine` directories are skipped by default. Errors such as denied directories are recorded in `reports/errors.csv`; skipped entries are in `reports/skipped.csv`. The state directory should be outside scan roots; the default `.dedupe-state` directory is automatically excluded if encountered. Reports and quarantine paths are likewise excluded.

Files are grouped by size before hashing. A file is read in 4 MiB chunks. The tool compares metadata before and after a read, retries changes, and marks repeatedly changing files unstable. Cached hashes require all fingerprint fields to match. Historical `manifest.hash` files are treated only as hints: a pathname or old hash is never accepted as proof of current equality. The final duplicate groups always come from fresh or fingerprint-valid current hashes.

Hard-linked paths are listed separately in `hardlinks.csv`. The plan avoids suggesting a move where a path shares an inode with another group member, and estimated freed bytes are counted once per inode. Mount providers can expose limited metadata or rename support; if atomic no-overwrite rename is unavailable, apply safely skips the move and records an error.

Run IDs may contain letters, digits, hyphens, and underscores. Keep state and report directories private; they may contain full filenames and drive paths.

## Database crash recovery

The run database uses SQLite WAL journaling with `synchronous=FULL` and automatic WAL checkpoints. Each visited directory and each completed hash result is committed as an independent transaction. If the process receives Ctrl+C, the CLI exits with a recovery message. If it is killed or the system crashes, SQLite replays its journal on the next open: committed inventory and hashes remain, and incomplete work is retried on `resume`. The OS run lock is released when the process exits, so no stale lock cleanup is needed. A crash during an individual filesystem quarantine move is reconciled from the durable action journal and restore manifest.

## Keyboard interface

Start it with `dedupe-tool tui --run-id RUN_ID` (or `python3 dedupe_tool.py tui --run-id RUN_ID`). The dashboard shows immediately; agent startup and status refresh happen in background threads. During scans, the dashboard reads the scanner's atomic `progress.json` snapshot or tails the append-only progress log, avoiding repeated aggregate queries over a large SQLite database. The layout uses a classic QBasic / Turbo C++ inspired top menu bar (`Alt+F` File, `Alt+S` Scan, `Alt+P` Plan, `Alt+T` Tools, `Alt+A` Agent, `Alt+H` Help, `F10` menu toggle, `Left`/`Right` switch menus, `Esc` close menu) over a framed twin-pane workspace showing Run Snapshot, live Agent Chat, and Agent Quick Actions. Press **F2**, **c**, or **Alt+C** to open live Agent Conversation, **r** to refresh, and **q** or **Alt+X** to quit.

## Background agent and reusable queue

`dedupe-tool agent start RUN_ID` starts the local controller. `dedupe-tool agentctl RUN_ID METHOD` sends `status`, `pause`, `stop`, `resume`, `restart`, `plan`, `shutdown`, `ui.update`, `ui.menu.update`, `ui.configure`, `ui.observe`, `ui.prompt.submit`, `ui.prompt.list`, `ui.prompt.ack`, `ui.chat.reply`, `ui.chat.read`, or `codex.thread.set` requests; the TUI uses the same controller. The protocol stores versioned JSON requests and responses in `.dedupe-state/RUN_ID/.agent/`. Queue writes use fsync plus atomic rename, request IDs make responses correlatable, and timed-out requests remain queued for recovery. `atomic_file_queue.py` is a reusable standard-library transport module for other local applications; the dedupe-specific controller is implemented separately in `dedupe_agent.py`.

The **Agent** menu (`Alt+A`) and **F2 / c** live chat use the agent-agnostic `"agent-prompt"` action and durable `.agent/conversation.jsonl` / `ui-chat.json` channel so any local agent (not only Codex CLI) can receive user prompts (`ui.prompt.list`) and post live replies (`ui.chat.reply`) directly inside the running TUI. The separate **Message this Codex session** (`codex-message`) action remains available for queuing messages via `codex queue`.

The TUI's **Message this Codex session** action is installed as a registered live menu item by the controller. It runs the local `codex queue --thread THREAD_ID --message TEXT --resume` command. It reads the thread ID from inherited `CODEX_THREAD_ID` or the private `.agent/codex-thread.json` setting for the run; when neither is configured, it asks for an ID. An agent can set the private per-run value through `agentctl RUN_ID codex.thread.set --thread-id THREAD_ID`. The message is queued to that Codex conversation and the assistant's reply appears there. This uses the installed Codex CLI session; it is separate from the dedupe controller's `ui.update` messages. If Codex CLI is unavailable or the thread cannot be resumed, the TUI displays the command error.

The agent can update the display of a running TUI with declarative `ui.configure` data. It can change the title, subtitle, status heading, information panel, clock (`UTC`, `local`, or `off`), and menu labels. Menu entries refer to registered safe actions; display data cannot contain commands or executable code. Example: `python3 dedupe_tool.py --state-dir .dedupe-state agentctl RUN_ID ui.configure --display-json '{"title":"Dedupe workbench","subtitle":"Agent-updated view","status":"LIVE","clock":"UTC","panel":{"title":"Agent","lines":["Configuration accepted"]},"menu":[{"action":"codex-message","label":"Message this Codex session"}]}'`. The running TUI polls `ui-display.json` and redraws the configured display. A TUI started before support for `ui.configure` must be restarted once to load the renderer; subsequent display changes are live.

The running TUI publishes its rendered terminal rows, dimensions, and current selection to private `ui-frame.json` whenever the display changes. An agent can retrieve what was actually rendered with `python3 dedupe_tool.py --state-dir .dedupe-state agentctl RUN_ID ui.observe`. This is text-frame readback for the ncurses UI, not a pixel screenshot. The local file-queue transport works across processes that can access the same state directory; a remote host without that shared state needs a network transport, which this version does not provide.

## Project provenance and news ticker

See [MRD.md](MRD.md) for product scope and UI protocol acceptance criteria.

`CONTRACT.md` defines contributor, licensing, provenance, and news-record rules. Contract snapshots, Git commit anchors, and brief RSS headline citations are linked in the append-only SHA-256 chain at `provenance/ledger.jsonl`:

For an authorized **local** commit, `scripts/commit-all.sh "subject"` stages all non-ignored repository changes and commits with the required quality, observable-conduct, and philosophy trailers. An optional second argument supplies the philosophy summary. The helper never pushes or contacts a Git remote. Review `git status` first because it stages every non-ignored change in the repository.

```sh
dedupe-tool ledger record-contracts
dedupe-tool ledger anchor-git
dedupe-tool ledger verify
dedupe-tool news feeds
dedupe-tool news update
dedupe-tool news add "My feed" https://example.org/rss.xml --keyword robotics
dedupe-tool news ticker
```

The ticker records only a short headline, source and RSS URLs, RSS and item timestamps, article link, and the result of checking the feed/article URL with the Internet Archive CDX and snapshot URLs. It does not save RSS descriptions or article bodies. Feed choices and custom keywords live in ignored `.dedupe-state/news-feeds.json`. Default sources focus on AI, AGI, ASI, robotics, and BCI. BBC lists its RSS output in its [official feeds page](https://support.bbc.co.uk/platform/feeds/); the Guardian documents RSS discovery and personal, non-commercial feed use in its [feeds help page](https://www.theguardian.com/help/feeds). Reuters' old public feed endpoints are not used as current; its public RSS stopped updating in 2020, so the Reuters entry is clearly labeled as a Google News RSS intermediary ([Reuters feed status reference](https://feeder.co/knowledge-base/rss-content/reuters-rss-feeds/)). Feed and archive checks need network access and may fail; errors are themselves recorded in the chain. Headlines rotate in the TUI ticker; choose **Sync RSS headlines** to fetch updates.

This chain is a local tamper-evident audit trail, not a consensus blockchain or a legal determination of evidence admissibility. Git commits and optional OpenTimestamps proofs can provide external anchors. A Git anchor references the commit observed before the ledger update to avoid circular self-reference. No remote is configured by this project.

## Development

Run the fixture-only suite with:

```sh
python -m unittest discover -s tests -v
```

Tests create all scan targets in temporary directories. GitHub Actions runs the same suite on supported Python versions. The project has no runtime third-party dependencies.
