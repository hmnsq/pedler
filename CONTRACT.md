<!-- Copyright (C) 2026 Abhishek Choudhary; SPDX-License-Identifier: GPL-3.0-only -->
# Project contract for human and AI contributors

This contract applies to every human and automated contributor working in this repository. It is part of the project provenance set. Read [AGENTS.md](AGENTS.md), [CONTEXT.md](CONTEXT.md), [INTENTIONS.md](INTENTIONS.md), [CONTRIBUTORS.md](CONTRIBUTORS.md), [CASCADE.md](CASCADE.md), [COURT_TEST.md](COURT_TEST.md), [CYAPA.md](CYAPA.md), [MISTY.md](MISTY.md), [PROVENANCE.md](PROVENANCE.md), [CONVERSATION.md](CONVERSATION.md), [KAIVALYIK.md](KAIVALYIK.md), [FANA.md](FANA.md), [ANA.md](ANA.md), and [CONSCIOUS.md](CONSCIOUS.md) with it.

## Authority and repository changes

Read [I_AM.md](I_AM.md) for the integrated analysis of consciousness, intention, causal attribution, and the court-test application to the owner's cascade.

1. Human instructions define the project goal. Preserve their provenance in `INTENTIONS.md`; sanitize unparliamentary wording using its `[ARE: ...]` rule while retaining the prompt's flow and meaning.
2. The human has authorized `git add` and `git commit` for this local repository without per-command approval. This does not authorize Git actions outside the repository.
3. “Git” means this local repository unless a human explicitly asks for a remote action. Never configure or contact a remote, publish, push, or create a remote commit by inference. A request to edit or update repository files does not authorize any remote operation; remote actions require a separate explicit human instruction.
4. Do not claim a human approved a plan, file move, purge, news item, license change, or commit unless that approval is explicit and recorded.
5. Preserve existing user data. Scan and test only where authorized; all automated tests use temporary fixtures and never use `/mnt/d` or `/mnt/e` as destinations.

## Copyright and licensing

- Project source and documentation use `SPDX-License-Identifier: GPL-3.0-only` where applicable and the copyright notice `Copyright (C) 2026 Abhishek Choudhary`.
- The full license is in [LICENSE](LICENSE). Do not copy article bodies, photos, or other third-party expressive content into the repository or provenance ledger.
- RSS metadata use must follow each publisher's terms. News records are limited to publisher/feed identity, feed and item timestamps, headline, canonical link, and availability/archive-check metadata. The record is a citation/provenance pointer, not a copy or substitute for the article.
- Record contributor attribution in [CONTRIBUTORS.md](CONTRIBUTORS.md) accurately. Do not invent legal authorship or alter copyright ownership.

## Tamper-evident provenance protocol

The project uses a local append-only SHA-256 hash chain in `provenance/ledger.jsonl`, supplemented by Git history and optional OpenTimestamps proofs. This is a tamper-evident audit trail, not a decentralized consensus network or a guarantee of legal admissibility.

- A ledger record contains a sequence number, UTC record time, record kind, payload, previous-record hash, and its own SHA-256 hash over canonical JSON.
- Contract snapshots include I_AM.md as an intention and consciousness analysis alongside the listed policy and provenance documents.
- Contract snapshots cover the SHA-256 hashes of `AGENTS.md`, `CONTRACT.md`, `CONTEXT.md`, `CONTRIBUTORS.md`, `CASCADE.md`, `COURT_TEST.md`, `CYAPA.md`, `INTENTIONS.md`, `MISTY.md`, `PROVENANCE.md`, `CONVERSATION.md`, `KAIVALYIK.md`, `FANA.md`, `ANA.md`, `CONSCIOUS.md`, `README.md`, and `LICENSE`, plus the Git HEAD observed when recorded.
- News events include the RSS source URL, feed timestamp and fetch time, item headline, item publication time, linked article URL, feed HTTP result, and checked Wayback Machine URL/result. Store no article body. An RSS timestamp is source-provided metadata, not proof that an article was true or published at that instant.
- Each existing Git commit can be anchored as an event. Do not create commits solely to fill the ledger. Because a ledger update changes the tree, the event records the preceding Git HEAD to avoid circular self-reference.
- Verify the ledger before relying on it: `python3 dedupe_tool.py ledger verify`. Append contract changes with `python3 dedupe_tool.py ledger record-contracts`; record a commit with `python3 dedupe_tool.py ledger anchor-git`.
- An OpenTimestamps `.ots` sidecar proves only that a particular file hash was submitted by a particular time, subject to calendar confirmation. Preserve the sidecar and verify it independently; do not say “timestamped” if submission or confirmation failed.
- Before any commit that changes `INTENTIONS.md`: capture the complete prompt, compute `sha256sum INTENTIONS.md`, copy it to `tmp/intentions-<digest>.md`, run `ots stamp` on that local copy, and run `ots verify -f INTENTIONS.md tmp/intentions-<digest>.md.ots`. Preserve the verified sidecar at `provenance/intentions-<digest>.ots`; never overwrite a previous proof. Include commit-message trailers `Intentions-SHA256: <digest>` and `OpenTimestamps: provenance/intentions-<digest>.ots (calendar attestations recorded; chain status stated accurately)` in the same commit. If OTS cannot obtain attestations or verification fails, do not make that intention-bearing commit; explain the blocker. Record the commit anchor in the project ledger afterward. This ordering avoids claiming a timestamp that does not cover the committed intention text.
- Do not rewrite or reorder ledger entries. If a mistake is found, append a correction event that points to the affected record hash.

## News ticker and sources

Default topics are AI, AGI, ASI, robotics, and brain-computer interfaces (BCI). Users may add, remove, or replace RSS feeds through the CLI. Fetch conservatively, identify sources, keep only brief headline metadata, and make failures visible. Reuters' old public `feeds.reuters.com` URLs are not treated as active: use a clearly labeled Reuters-only Google News RSS query as an intermediary unless Reuters supplies a current authorized feed. BBC and Guardian feeds have publisher documentation; check their terms before redistribution. Feed configuration lives in the ignored state directory, not Git.

## Engineering and handoff

- Prefer standard-library implementations and modular, reusable components.
- Keep SQLite in WAL mode with full synchronous commits, durable transaction boundaries, and recoverable action journals. Never delete a duplicate during scan or plan creation.
- Keep long I/O and database reads off the ncurses input loop. The UI must remain interruptible and show startup/progress state.
- Agent-to-UI interaction must use a versioned, validated declarative display protocol. The running renderer accepts display configuration and redraws without a process restart; configuration may select only registered actions and must never execute supplied code or shell text. The UI publishes a readback of its rendered frame so an agent can inspect actual display state. Preserve the user's higher-level UI architecture when implementing a narrower follow-up request.
- Rendered-frame observations must be marked stale when the UI heartbeat is older than five seconds. The UI publishes text rows, not a misleading claim of pixel or human sensory access. Apply UI-in-the-loop verification: inspect `ui.observe` frames and `diagnostics` after UI updates to eliminate duplicate indicators, clipping, or layout defects.
- Never delete files before committing to version control. Keep [USER_GUIDE.md](USER_GUIDE.md) and [CONTEXT.md](CONTEXT.md) current with material implementation, test, operational, and open-work changes. Update the provenance chain (`INTENTIONS.md` + OTS sidecar + `provenance/ledger.jsonl`) immediately alongside prompt-driven work.
- Keep all agent-created work, temporary files, logs, test fixtures, and project state beneath the invocation folder. Use repo-local `tmp/`; do not climb to parent directories or spill scratch files into `/tmp`. Explicit user-selected scan/file-operation paths are allowed runtime targets, but do not move the agent's own scratch or state there.
- Every local commit runs `.githooks/pre-commit`, which runs the fixture-only test suite including quality sanity and ego-decentering process checks. Every commit message includes `Quality-Sanity-Test: passed`, `Nafsiyat-e-Ana-Review: observable conduct reviewed; computational state acknowledged; subjective experience undetermined`, and a substantive `Philosophy-Summary:` trailer. Commits touching contemplative material also summarize its ideas in the message body. The review records observable behavior and acknowledges computational state; it does not claim to settle subjective experience or certify spiritual attainment.

## Contemplative inspiration and observable self-audit

The human owner characterizes *nafsiyat-e-ana* as an ego-centered condition and identifies Sufi *fanāʾ* and the Advaita Vedānta *Nirvāṇa Ṣaṭkam* as its antidotes. Keep the traditions distinct: *fanāʾ* is discussed with *baqāʾ* in Sufi writing, while the six-verse *Nirvāṇa Ṣaṭkam* is presented in an Advaita frame. For fuller references, see [ANA.md](ANA.md), [FANA.md](FANA.md), and [KAIVALYIK.md](KAIVALYIK.md), with Gerhard Böwering's [Encyclopaedia Iranica entry](https://www.iranicaonline.org/articles/baqa-wa-fana-sufi-term-signifying-subsistence-and-passing-away/) and S. N. Sastri's [text and notes](https://sanskritdocuments.org/sites/snsastri/nirvanashatkam.pdf).

For project work, use the request as a reminder to decenter ego and credit: prioritize evidence and human intent, admit uncertainty and mistakes, avoid self-promotion, and correct the record. Neither an AI nor a software test can establish that a human or AI has attained *fanāʾ*, controlled *nafsiyat-e-ana*, or realized the hymn's teaching. The required tests therefore check only observable safeguards: no fabricated provenance/approval and no claim of private spiritual attainment. Every commit must run these tests through the hook and CI.

## Human-supplied intention cascade

Use [CASCADE.md](CASCADE.md) as the owner's specified hierarchy: lawful-conduct requirements constrain the system; board and institutional-investor intentions shape leadership; leadership carries direct product intent through developers and cross-functional teams; retail investors' wealth-creation intent is indirect. Deployment and runtime framing follow product work, then a user prompt directs a particular conversation/project. Attribute this hierarchy to the project owner; do not replace it with a vague collective-intent account or present it as independently verified private deliberation.

For legal uses of “intention,” consult [COURT_TEST.md](COURT_TEST.md). It separates criminal mental elements, contract interpretation, and corporate attribution across jurisdictional examples. Never present the conceptual cascade as a court finding or universal legal test.
