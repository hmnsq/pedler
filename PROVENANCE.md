<!-- Copyright (C) 2026 Abhishek Choudhary; SPDX-License-Identifier: GPL-3.0-only -->
# Project provenance protocol

This document explains the project's provenance records and their limits. The aim is to make changes reviewable and tamper-evident, while stating precisely what each record can and cannot establish.

## Provenance layers

1. **Human direction — `INTENTIONS.md`.** Record project-shaping prompts in chronological order, preserving their flow. Replace unparliamentary wording with the academic `[ARE: ...]` marker defined there. The file records what the human wrote; it does not prove that the request was carried out.
2. **Content timestamp — OpenTimestamps sidecar.** A `.ots` proof commits to a file digest. Stamp a copy of the exact final bytes, retain the matching sidecar, and verify the proof against the intended file. A freshly stamped proof may be pending calendar confirmation; later `ots upgrade` can add a Bitcoin inclusion path. Describe the actual status. A timestamp does not prove authorship, truth, intention, or spiritual attainment.
3. **Local contract ledger — `provenance/ledger.jsonl`.** Canonical JSON records are chained by SHA-256, with sequence number, UTC record time, prior-record hash, and record hash. Contract snapshots contain document hashes and the Git HEAD observed at recording time. Verify with `python3 dedupe_tool.py ledger verify` and add a snapshot with `python3 dedupe_tool.py ledger record-contracts`.
4. **Git history.** Local commits identify the tracked change and its message. Each independently reviewable change gets a local commit. The owner authorized `git add` and `git commit` in this repository. This does not authorize remote configuration, contact, publication, or push; each remote action requires separate explicit intention.
5. **News provenance.** News entries retain source/feed identity, RSS and fetch timestamps, headline, canonical link, and feed/Wayback availability checks. They point to reporting; they do not reproduce article text. RSS dates and an archive lookup are not proof that a report is true.

## OpenTimestamps handling

The integrated analysis in [I_AM.md](I_AM.md) is included in the contract snapshot file set and should have a digest-matched OTS sidecar when updated. Keep all proof files outside Git's internal ref directories; files under those directories are parsed as Git references.

For an intention-file commit, first finalize `INTENTIONS.md`, compute its SHA-256, and make a hash-named copy under the repository-local ignored `tmp/`. Stamp the copy; verify its sidecar against the current `INTENTIONS.md`; preserve the verified, digest-matched sidecar under `provenance/`; include the digest and sidecar path/status in the same commit. Never overwrite a prior proof. If a calendar cannot be reached or the proof cannot be verified, report the exact blocker and do not claim a verified timestamp.

The same exact-byte rule applies when the owner asks for OTS proofs on other files: the sidecar must correspond to that file's current digest. If the file changes, the old sidecar remains a record of the old digest and does not cover the new version.

Remote calendars receive an opaque commitment rather than the document body, but timestamping still reveals timing metadata and can correlate submissions made close together. Do not stamp private drive paths, scan databases, or reports unless the owner explicitly directs it.

## Integrity model

The combination of chained records, Git history, and OTS proofs is **not a decentralized blockchain**: this repository has no consensus network of its own. The SHA-256 ledger is append-oriented and detects edits relative to known hashes; local Git history records local commits; OTS can anchor a digest to a public timestamp once its attestation is complete. Preserve copies of the records if independent availability matters.

These records are tamper-evident evidence, not an automatic legal conclusion. They cannot independently establish who controlled an account, who formed an intention, whether a statement is true, or whether a person had a particular inner or spiritual state.

## Human intention cascade

For UI changes, preserve the distinction between configuration requested by an agent and the frame actually rendered by the TUI. `ui.configure` records the declarative display input; `ui.observe` exposes the TUI's rendered text frame, selection state, and automated layout `diagnostics` (checking for duplicate processing indicators or repeated status lines) as UI-in-the-loop runtime evidence. Neither is a pixel capture nor proof of what a person saw on a separate host; the current transport requires access to the same local state directory. Do not delete files before committing to version control, and update `INTENTIONS.md` (with digest-matched OTS sidecar) and `provenance/ledger.jsonl` alongside each prompt-driven change batch.

Use [CASCADE.md](CASCADE.md) for the owner's stated model: lawful conduct constrains the work; board and institutional-investor intentions shape leadership; leadership carries product intent through developers and cross-functional teams; retail investors' wealth-creation intention is indirect. Product and deployment decisions lead to a model/runtime, and the user prompt directs the current project task. This attribution records the owner's model; it does not claim that private deliberations have been independently verified.

For the owner's framework, *nafsiyat-e-ana* is the ego-centered condition being characterized; Sufi *fanāʾ* and the Advaita Vedānta *Nirvāṇa Ṣaṭkam* are the named antidotes. These remain distinct traditions and concepts. See [ANA.md](ANA.md), [FANA.md](FANA.md), and [KAIVALYIK.md](KAIVALYIK.md). Apply them as a prompt for observable humility and correction; do not turn them into a claim of attainment or a spiritual test.

## Sources

- [OpenTimestamps client documentation](https://github.com/opentimestamps/opentimestamps-client/blob/master/README.md)
- [Misty DOI on PyPI](https://pypi.org/project/misty-doi/) and its timestamping-oriented packaging context in [MISTY.md](MISTY.md)
