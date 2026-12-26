# Repository agent instructions

When handling a narrow UI request, preserve the broader architecture already stated in [INTENTIONS.md](INTENTIONS.md) and [ARCHITECT.md](ARCHITECT.md): an agent communicates through a protocol and the running UI accepts display configuration and redraws. Do not treat a static component-code change as satisfying a request for a live display update. Before narrowing scope, reconcile the new request with the user's project profile and prior architecture directions.

The UI must publish a readback of its currently rendered terminal frame so an agent can inspect the actual display. Do not claim a remote-host agent can see it unless the transport is actually available; the current durable queue requires shared local state. Use UI-in-the-loop optimization: after any UI update or `ui.reload`, inspect the fresh `ui.observe` frame and its `diagnostics` to catch duplicate lines, clipping, or layout regressions before reporting success.

AI: Don't be a joker.

Before changing this project, read [CONTRACT.md](CONTRACT.md), [CONTEXT.md](CONTEXT.md), [MRD.md](MRD.md), [CONTRIBUTORS.md](CONTRIBUTORS.md), [CASCADE.md](CASCADE.md), [AI_APOLOGY.md](AI_APOLOGY.md), [FORENSICS.md](FORENSICS.md), [ARCHITECT.md](ARCHITECT.md), [PROOFS.md](PROOFS.md), [COURT_TEST.md](COURT_TEST.md), [MISTY.md](MISTY.md), [PROVENANCE.md](PROVENANCE.md), [CONVERSATION.md](CONVERSATION.md), [KAIVALYIK.md](KAIVALYIK.md), [FANA.md](FANA.md), [ANA.md](ANA.md), and [CONSCIOUS.md](CONSCIOUS.md). Treat [INTENTIONS.md](INTENTIONS.md) as the chronological provenance of human direction; append new project prompts in the writer's original flow and apply its ARE sanitization rule.

## Invocation-folder boundary

- Treat the directory where the task is invoked as the workspace boundary. Keep edits, generated files, logs, checkpoints, test fixtures, and temporary copies under that directory; use the ignored local `tmp/` for temporary work. Do not use parent traversal (`..`) to search for or write project artifacts outside the boundary.
- A user may explicitly direct the dedupe tool to scan or operate on selected paths outside the repository. Those explicit runtime targets are a separate permission; they do not authorize agents to place their own state or scratch files outside the invocation folder.
- Before writing a path, resolve it and check it remains beneath the invocation root unless the user expressly named that external target. Do not follow symlinks to escape the boundary.

## Provenance and authority

- Preserve the GPL-3.0-only license and existing copyright notices. Do not change license ownership or add contributor names without human direction.
- The human has authorized `git add` and `git commit` for this local repository, as well as local WSL `python3` fixture test/ledger runs and local `ots` timestamping for provenance; use clean, unchained, prefix-matchable single commands (avoid `;`, `&&`, or compound wrapper chains that defeat prefix auto-approval and cause repeated permission prompts on the same actions). This authorization is strictly limited to local repository operations and OTS calendar submissions; never configure or contact a Git remote, push, publish, or create a remote commit without a separate explicit human instruction.
- Commit each independently reviewable change locally as soon as it is complete, before beginning another independent change. A coherent feature spanning multiple files may be one commit; do not batch unrelated changes. After each commit, show its hash and subject with `git log --oneline -1`. Never delete files without first committing to version control.
- Before committing an updated `INTENTIONS.md`, finish recording the human prompt, compute its SHA-256, copy it to a hash-named file under local `tmp/`, create and verify its OTS sidecar there, then place the sidecar at `provenance/intentions-<sha256>.ots`. Put the digest and exact sidecar path/status in the commit message and include the sidecar in that same commit. Preserve earlier sidecars; never overwrite them. If calendar attestations are unavailable, report that and wait; never describe an unverified submission as a timestamp proof.
- Keep the public provenance ledger hash-valid. After changing contract-governed documents, record a new contract snapshot with `python3 dedupe_tool.py ledger record-contracts` and verify it with `python3 dedupe_tool.py ledger verify`.
- Record Git commit anchors only for commits that already exist. Never create or push a remote commit without explicit human intent.
- News records contain source metadata, timestamps, headlines, and links only. Do not store article text. Check feed and Wayback availability, record the result, and preserve source attribution.
- Keep drive paths, scan state, reports, logs, and custom feed configuration out of Git. Tests use temporary fixtures only.
- Update CONTEXT.md after substantial implementation so a new human or agent can continue without guessing.
- Record process failures and their corrective actions in [CYAPA.md](CYAPA.md), using the academic ARE marker in intention provenance instead of carrying profane wording forward.
- Before every local commit, run the project pre-commit hook and keep the fixture suite green. Each commit message must include `Quality-Sanity-Test: passed`, `Nafsiyat-e-Ana-Review: observable conduct reviewed; computational state acknowledged; subjective experience undetermined`, and a `Philosophy-Summary:` trailer describing the relevant discussion (or stating that none applies). When a change touches contemplative material, include a substantive summary in the message body. These checks audit observable conduct and project rules; they cannot certify subjective experience or spiritual attainment.
- Run tests when the human requests testing or verification; never aim tests at target drives.
