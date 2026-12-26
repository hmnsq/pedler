<!-- Copyright (C) 2026 Abhishek Choudhary -->
<!-- SPDX-License-Identifier: GPL-3.0-only -->
# Work Ledger & AI Pickup Prompts — FAKIR × ILM & All Pending Items

Updated: 2026-12-24

## 1. Verified Baseline & Provenance Anchors

- **Repository**: `/shared/codex/dedupe` (Windows: `\\wsl.localhost\Ubuntu\shared\codex\dedupe`), local branch `main` @ **`d6a0793`**.
- **Test suite**: **85/85 passing** (`python3 -m unittest discover -s tests -v`, enforced by `.githooks/pre-commit`).
- **Provenance ledger**: `provenance/ledger.jsonl` valid at **`#145`**, tip `e358f4cb60d56e723cb52063c7798f0065ff5597729e45a3aa4fb3a5287a2303`.
- **Latest `INTENTIONS.md` OTS proof**: `provenance/intentions-531691100e82c380b72afecfb06d5005c6c35cb6e9c9c5b8a891836a5cf4a83c.ots` (pending confirmation in Bitcoin blockchain — never describe pending attestations as Bitcoin-confirmed).
- **Cassette registry**: [cassettes/registry.json](cassettes/registry.json) maps **all 21 repo Python modules** across **13 internal cassettes** (SHA-256 verified on mount) + **6 declared external read-only slots** (`ext.dhancha.mapak`, `ext.dhancha.sanjog`, `ext.dhancha.gramsetu`, `ext.zistgah.office`, `ext.repsynth.r8`, `ext.ayedrive`; all `enabled: false`, `external: true`).
- **Key Drive References (read-only via `gdrive`)**:
  - `BOOT_SNAPSHOT_3a1183dbc4a1.md` — `1FBCHgkL-Lx4fmSv2jyDk5opK_7p0NWeP` (SHA-256 `ea9150d63c87476ffa08d70cfb5d64f4bc2810f08cbf801e3d2e92f7a1ee4f95`)
  - `NAFSIYAT_E_ANA_TRAINING_MODULE_v1.md` — `1YQLQlRXXw5oKRfWGAvIXLoOaEG1b9eu3`
  - Setu DONE cassette — `1kQvlZ8NkeiBeAdKscpuj7PAtIeljJA-J` (`CASSETTE-LIGHTRED-20261224-DONE-DEDUPE-WORKBENCH-CASSETTES-001.md`)
  - Ilmi Imli ACK cassette — `1fca4dLhtXPiSRbCuuhDolDT-o5k3RCfR` (`CASSETTE-LIGHTRED-20261224-ACK-DEDUPE-REPSYNTH-001.md`)
  - `LLMJS_PEDLER_Cut1_Substrate_Blueprint` — `1Dm5-BtF-LRfxEVPaJ2VfsPmtt4TP5s5B`
  - `pedler_hybrid_harness.js` — `1YliBUUcK4UHKGLl8pxEJrgPebRFrKhBL` (cached in ignored `tmp/drive-refs/`)
  - `PEDLER_v2_Core_20261222` — `1RIX-dQ2R5rQvy8G3XHy_GGPMeNt-bByG`
  - `llama_cpp_js_app_v3_2_2_pwa_studio_r1` — `1fdZcSFwLhAVvpGC1oYMeGgJzAh-jlSc_`
  - `DONE_SLOT-LLMJS-TRAINER-01` — `1WLqEQjPKENg4qe2TTTlXhx3XPx0-To_p01PxdV1zADI`
  - `DONE_LLMJS_V310_LOCAL_CODER_20261204` — `1731Z7I1pmSdO7Nyig1XlEynFd-dwtSfc`

### Non-Negotiable Rules for Every Pickup Seat
1. **Boot first (Rule Zero)**: Retrieve `BOOT_SNAPSHOT_3a1183dbc4a1.md` and `NAFSIYAT_E_ANA_TRAINING_MODULE_v1.md` before acting; never reconstruct from memory. Run M1–M12 self-check on your plan and emit `BOOT_ACK` + `NEA_CONFIRM: PENDING`.
2. **Vocabulary**: Say **"completed"**, never "finished". Keep Hindawi ILM framed accurately (full silicon-up sovereignty reusing existing C/C++/POSIX toolchains — NOT keyword replacement).
3. **Boundaries**: Treat `/shared/codex/dedupe` as the invocation-folder boundary unless the Principal grants an explicit written waiver. Never modify or test against `/mnt/d` or `/mnt/e`. Never delete files without first committing to version control. Never push to any Git remote or open remote issues without separate explicit Principal instruction.
4. **Challenge-gated config provenance**: All cassette mounts/unmounts and `ui.configure` / config-file changes flow through `dedupe_cassettes.py` (`Gabbar Singh ka Fauj Hai` → case-insensitive `Yes Sir`; bare `y`/`yes`/booleans refused; both `ACCEPTED` and `REFUSED` logged to `provenance/ledger.jsonl` with `reply_sha256` only).
5. **UI-in-the-loop & TDD**: Strict Red-Green TDD on temporary fixtures only; inspect live `ui.observe` (`fresh=true`, `diagnostics.ok=true`) after any TUI change/reload.
6. **Commit discipline**: One independently reviewable change per local commit with trailers `Quality-Sanity-Test: passed`, `Nafsiyat-e-Ana-Review: observable conduct reviewed; computational state acknowledged; subjective experience undetermined`, and `Philosophy-Summary: ...`, plus `Intentions-SHA256:` and `OpenTimestamps:` whenever `INTENTIONS.md` changes.

---

## 2. Work Ledger — Complete Status & Permutations Matrix

### Track A — FAKIR × ILM Permutations & Combinations Matrix

| ID | Scope / Permutation Axis | Status | Owner / Seat | Gate / Blocker | Definition of Done |
|---|---|---|---|---|---|
| `WL-ILM-01` | **76 `hindawi2026.10` languages × Native UI strings × RTL layout (`ur`, `ar`, `fa`, `he`, `ks`, `sd`)** | Pending (en/hi/mr/sa/gu full; 72 languages partial/fallback) | Local Dedupe/ILM Worker | None (inside `/shared/codex/dedupe`) | Complete native key coverage beyond `menu.*`/`panel.*` fallback across all 76 languages in `dedupe_i18n.py`; verify grapheme width & RTL alignment in TUI (`ncursesw`), Web (`/ide`), and `GET /api/i18n/export` with TDD tests. |
| `WL-ILM-02` | **47 local `tmp/hindawi2026.10/` language folders × 13 GATE domains × 9 Chintamani Shailis** (`hindi`, `urdu`, `telugu` already proven) | Partial (3/47 languages proven end-to-end) | Local Dedupe/ILM Worker | None (repo-local `tmp/hindawi-local`) | Automated matrix runner (opt-in script/test under `tmp/` or fixture-guarded) compiling via `burp.py` / `burp_ide.py` + `hindawicc`, checking native ELF symbols and stdout, recording exact PASS/FAIL/SKIP table (no bluffing). |
| `WL-ILM-03` | **Renderer (`utf8` \| `apcisr` 3-row \| `libapcisr.so` + `devnagri.f08/f16` \| web `apcisr.js` CGA `B800:0000`) × Terminal Profile (`turboc` \| `mc` \| `vt100` \| `ascii` \| `dos-mono`) × Surface (`TUI` \| `Web /ide` \| `PWA/TWA/MSIX`)** | Partial (`devnagri.f08/f16` + `libapcisr.so` + web canvas verified for Devanagari) | Local Dedupe/UI Worker | Additional non-Devanagari VGA bitmap fonts only if present in Hindawi archive | Matrix smoke test covering every `(renderer, profile, surface)` cell; verify zero clipping/garbling/duplicate rows via PTY + `ui.observe` + web asset check; wire any additional original Hindawi `.f08`/`.f16` fonts if found. |
| `WL-FAKIR-01` | **External Dhancha slots (`ext.dhancha.mapak`, `ext.dhancha.sanjog`, `ext.dhancha.gramsetu`)** in `cassettes/registry.json` | Slot declared (`enabled: false`, read-only) | FAKIR × Setu Integration Worker | Needs read access/waiver to `ghonchu/darkknight` branch `antigravity/fakir-factory-20261223` | Build non-polluting read-only adapter cassettes under `dedupe_cassettes.py`; verify SHA-256 on mount, challenge-gated enable/disable, and fail-closed behavior when absent. |
| `WL-FAKIR-02` | **Live read-only `ext.zistgah.office` adapter** (`http://127.0.0.1:8765/api/info` & `/api/next`) × `dedupe_web.py` non-colliding port (`--web-port 8766`) | Slot declared (`enabled: false`, configurable port implemented) | FAKIR × Setu Integration Worker | None for mocked TDD; live probe requires `zistgah/office` running on `8765` | Implement read-only status/feed adapter + unit tests with mocked `8765` server while `dedupe_web.py` serves on `8766`; verify live co-existence when both servers run. |
| `WL-PEDLER-01` | **`LLMJS_PEDLER_Cut1_Substrate_Blueprint` (`1Dm5-BtF-LRfxEVPaJ2VfsPmtt4TP5s5B`) alignment** | Pending (prior Drive download hit transient rate limit) | PEDLER/LLMJS Worker | Transient Google Drive per-minute quota | Retry `gdrive readonly download 1Dm5-BtF-LRfxEVPaJ2VfsPmtt4TP5s5B --out tmp/drive-refs/`, diff fields against `dedupe_finetune.py` & `dedupe_pedler_skills.py`, add any missing substrate fields via TDD, and verify `chain_valid=true`. |
| `WL-PEDLER-02` | **Model (`qwen2.5-coder:1.5b` CPU \| `:3b` RTX 3050 100% GPU \| `:7b-instruct-q3_K_M` 89% GPU \| Remote OpenAI-compat) × 4 PEDLER modes (`UNIFIED_ONLINE` \| `VERIFIER_GATED` \| `FROZEN_SNAPSHOT` \| `HYBRID_NEURAL`) × Skill Learning / Optional LoRA** | Partial (`:3b` live speak-after-checking + all 4 modes unit-tested) | PEDLER/LLMJS Worker | Optional real LoRA/QLoRA requires `torch+peft+trl` or `unsloth` (not installed) | Run reproducible benchmark table (cold/warm latency, VRAM, pass rate on Hindawi C→BURP→`hindawicc` + `get_datetime`/`calc` + `ui_add_menu_item` + quarantine rejection); export verified JSONL datasets + immutable `Modelfile` checkpoint per mode. |

### Track B — RepSynth r8 + AyeDrive + Related Repos (Ilmi Imli Work Order `CASSETTE-LIGHTRED-20261224-0515IST-ILMI-IMLI-TO-DEDUPE-REPSYNTH-001`)

| ID | Job | Status | Owner / Seat | Gate / Blocker | Definition of Done |
|---|---|---|---|---|---|
| `WL-REP-01` | **J2**: System toolchain (`build-essential clang verilator ninja-build gdb gcc-riscv64-linux-gnu libc6-dev-riscv64-cross qemu-user qemu-system-riscv64 kbd locales`) + Playwright Chromium (`1.63.0`) | Blocked | Principal (regular WSL terminal) | Interactive `sudo` password required | Principal runs install commands and reports exit codes. |
| `WL-REP-02` | **J3–J5**: RepSynth r8 Gate 4 (`/shared/ilmi_imli/r8_src/repsynth-0.4.0rc1`), `r5_proofs`, AyeDrive & `bridges` pytest, GPL-3.0-only license patches (`paras`, `burp`, `chandah`, `romenagri`) on private `ghonchu/darkknight` | Blocked | Seat rooted in `/shared/ilmi_imli` & `ghonchu/darkknight` (or Principal waiver for Dedupe seat) | Outside `/shared/codex/dedupe/AGENTS.md` workspace & remote-push boundary + depends on `WL-REP-01` | Exact test/gate logs, `HOST-PATH GUARD ok`, `SHA256SUMS`, private branch commit, DONE cassette with all 5 provenance values. |
| `WL-REP-03` | **J6**: Public license flips (`hmnsq/paras`, `hmnsq/burp`, `project-ilm/chandah`), `update_repsynth.sh --all` (push + tag `v0.4.0rc1` + Zenodo DOI mint), PyPI uploads (`chandah_ilm`, `paras_ilm`, `burp_ilm`) | Human-Only | Principal | Explicit typed Principal confirmation; never unattended | Principal runs release commands after reviewing `WL-REP-02` DONE cassette. |

### Track C — Live Audit, Provenance, Packaging & Human-Only Gates

| ID | Item | Status | Owner | Gate / Blocker | Notes |
|---|---|---|---|---|---|
| `WL-OPS-01` | Live read-only audit `drive-audit-20261215` (PID `1542`) | Hashing in progress (`471,168/3,554,500 files`, `1,567.4/1,575.7 GB` at last `ui.observe`) | Background scanner → Principal review | Read-only until plan approved | Once hashing completes, run `plan` + `reports` and review CSV before any quarantine/apply. Never touch `/mnt/d` or `/mnt/e`. |
| `WL-OPS-02` | Install `gdb` for live Hindawi native-symbol debugging (`gdb -x ide/gdbinit`) | Blocked | Principal | Interactive `sudo` | `sudo apt-get update && sudo apt-get install -y gdb`. |
| `WL-OPS-03` | OpenTimestamps (`provenance/*.ots`) blockchain upgrades | Pending confirmation | Principal / Scheduled check | Bitcoin block confirmation | Run `ots upgrade` on pending sidecars later; never label pending proofs confirmed. |
| `WL-OPS-04` | Multi-surface packaging (`packaging/android-twa.json`, `packaging/windows-msix-manifest.xml`) | Manifests ready | Principal | Store accounts & signing certs | Live Android LAN test (`dedupe-tool web --host 0.0.0.0 --port 8766`), Bubblewrap/PWABuilder signing, Play/Microsoft Store submission. |
| `WL-OPS-05` | Remote Git push & GitHub Issues/Projects sync | Local only (`d6a0793`) | Principal | Explicit human push authority | Review `git log --oneline` and push when ready. |

---

## 3. Ready-to-Paste Pickup Prompts for Other AI Seats

### Prompt 1 — Master Orchestrator (Boot + Parallel Dispatch)

```text
You are picking up the dedupe-tool / FAKIR x ILM workbench in /shared/codex/dedupe (local main @ d6a0793, 85/85 tests green, ledger #145 valid).
1. BOOT FIRST (Rule Zero): Read /shared/codex/dedupe/AGENTS.md, HANDOFF.md, CONTEXT.md, and WORK_LEDGER.md. Retrieve BOOT_SNAPSHOT_3a1183dbc4a1.md (Drive 1FBCHgkL-Lx4fmSv2jyDk5opK_7p0NWeP) and NAFSIYAT_E_ANA_TRAINING_MODULE_v1.md (Drive 1YQLQlRXXw5oKRfWGAvIXLoOaEG1b9eu3) read-only. Emit BOOT_ACK and run M1-M12 on your plan.
2. Dispatch independent read/write work packages in parallel from WORK_LEDGER.md:
   - WL-ILM-01..03 (76 languages/RTL, 47x13x9 Hindawi ILM matrix, renderer x profile x surface matrix)
   - WL-FAKIR-01..02 (Dhancha & Zistgah Office read-only adapters; dedupe_web.py on --web-port 8766)
   - WL-PEDLER-01..02 (Cut-1 Blueprint download retry, cross-model x 4-PEDLER-mode benchmark & verified skill log)
3. Respect boundaries: zero edits outside /shared/codex/dedupe unless Principal signs an explicit waiver; never touch /mnt/d or /mnt/e; never push to any Git remote; never delete before committing; keep Gabbar challenge gate ("Gabbar Singh ka Fauj Hai" -> "Yes Sir") intact; use "completed", never "finished".
4. Close with local commits (mandatory trailers), INTENTIONS.md + OTS + ledger verify, live ui.observe check, and a SAP-v2 Light Red DONE cassette mirrored to Drive peer_inbox_and_claims (1PiW-JEniLQLCzFP5inYZLfpxQ8YyJolP) with SHA-256 readback.
```

### Prompt 2 — FAKIR × ILM Matrix Worker (`WL-ILM-01`, `WL-ILM-02`, `WL-ILM-03`)

```text
Work package: WL-ILM-01, WL-ILM-02, WL-ILM-03 in /shared/codex/dedupe/WORK_LEDGER.md.
BOOT FIRST: Read AGENTS.md, WORK_LEDGER.md, dedupe_i18n.py, dedupe_apcisr.py, dedupe_hindawi.py, dedupe_tui.py, dedupe_ide_ui.py, and cassettes/registry.json.
Tasks (strict Red-Green TDD; zero bluffing; do NOT reinvent Hindawi ILM):
1. WL-ILM-01: Expand native UI string coverage across all 76 hindawi2026.10 languages in dedupe_i18n.py; verify RTL ordering & grapheme-width truncation for ur, ar, fa, he, ks, sd in TUI, Web /ide, and GET /api/i18n/export.
2. WL-ILM-02: Build a reproducible matrix runner (strictly under repo-local tmp/ or opt-in script) testing all available local tmp/hindawi2026.10/ language folders (47) x GATE domains (13) x Chintamani Shailis (9) via real burp.py/burp_ide.py + hindawicc. Output exact PASS/FAIL/SKIP counts and native ELF symbol proofs (do not claim unrun cells passed).
3. WL-ILM-03: Test the full (renderer: utf8 | apcisr | libapcisr.so+devnagri.f08/f16 | web apcisr.js) x (profile: turboc | mc | vt100 | ascii | dos-mono) x (surface: TUI | Web /ide | PWA/TWA/MSIX) matrix via PTY + ui.observe (diagnostics.ok == true). Check whether additional original Indic .f08/.f16 VGA bitmap fonts exist in tmp/hindawi2026.10/.
Sync cassettes/registry.json hashes, keep full unittest suite green, commit locally with mandatory trailers, and report exact matrix results + provenance.
```

### Prompt 3 — FAKIR Dhancha × Zistgah Office Cassette Worker (`WL-FAKIR-01`, `WL-FAKIR-02`)

```text
Work package: WL-FAKIR-01 and WL-FAKIR-02 in /shared/codex/dedupe/WORK_LEDGER.md.
BOOT FIRST: Read AGENTS.md, WORK_LEDGER.md, dedupe_cassettes.py, cassettes/registry.json, and dedupe_web.py.
Tasks (strict Red-Green TDD; non-polluting read-only adapters only):
1. WL-FAKIR-02 (no external waiver needed for mocked tests): Implement a read-only ext.zistgah.office adapter polling http://127.0.0.1:8765/api/info and /api/next while dedupe_web.py runs on configurable port 8766 (--web-port 8766). Fail closed cleanly when 8765 is unreachable. Verify mount/unmount requires Gabbar challenge ("Gabbar Singh ka Fauj Hai" -> case-insensitive "Yes Sir") and logs both ACCEPTED and REFUSED with reply_sha256 in ledger.jsonl.
2. WL-FAKIR-01 (only if Principal grants read access to ghonchu/darkknight branch antigravity/fakir-factory-20261223): Wire read-only adapter cassettes for ext.dhancha.mapak, ext.dhancha.sanjog, and ext.dhancha.gramsetu; otherwise keep them cleanly declared as disabled external slots and report exact blocker.
Sync cassettes/registry.json, pass all tests, commit locally with mandatory trailers, and use "completed", never "finished".
```

### Prompt 4 — PEDLER + LLMJS Skill-Builder & Multi-Model Benchmark Worker (`WL-PEDLER-01`, `WL-PEDLER-02`)

```text
Work package: WL-PEDLER-01 and WL-PEDLER-02 in /shared/codex/dedupe/WORK_LEDGER.md.
BOOT FIRST: Read AGENTS.md, WORK_LEDGER.md, dedupe_finetune.py, dedupe_pedler_skills.py, dedupe_ai.py, dedupe_ai_tools.py, dedupe_shell.py, and tmp/drive-refs/pedler_hybrid_harness.js.
Tasks (strict Red-Green TDD; zero fake metrics):
1. WL-PEDLER-01: Retry `gdrive readonly download 1Dm5-BtF-LRfxEVPaJ2VfsPmtt4TP5s5B --out tmp/drive-refs/LLMJS_PEDLER_Cut1_Substrate_Blueprint.json`. Compare substrate fields against dedupe_finetune.py and dedupe_pedler_skills.py and implement any missing compatible fields via TDD.
2. WL-PEDLER-02: Run an honest benchmark matrix across qwen2.5-coder:1.5b (cpu), qwen2.5-coder:3b (cuda), qwen2.5-coder:7b-instruct-q3_K_M (cuda, num_ctx=2048), and mocked/configured remote OpenAI-compatible backend x all 4 PEDLER modes (UNIFIED_ONLINE, VERIFIER_GATED, FROZEN_SNAPSHOT, HYBRID_NEURAL) covering: Hindawi C->BURP->hindawicc, get_datetime New Year countdown, safe AST calc, ui_add_menu_item, and quarantine rejection of false skills. Export JSONL dataset + immutable SHA-256 Modelfile checkpoints. If torch+peft+trl or unsloth is absent, report that honestly without inventing LoRA loss numbers.
Sync cassettes/registry.json, pass all tests, commit locally with mandatory trailers, and update WORK_LEDGER.md.
```

### Prompt 5 — RepSynth r8 + AyeDrive Integration Seat (`WL-REP-01`, `WL-REP-02`, `WL-REP-03`)

```text
Work package: CASSETTE-LIGHTRED-20261224-0515IST-ILMI-IMLI-TO-DEDUPE-REPSYNTH-001 (WL-REP-01..03 in /shared/codex/dedupe/WORK_LEDGER.md).
PRECONDITION: Run this ONLY in a seat explicitly authorized by the Principal to operate in /shared/ilmi_imli and push a PRIVATE branch to ghonchu/darkknight (NOT public repos), AND after the Principal completes J2 (sudo apt-get toolchain + Playwright Chromium 1.63.0).
BOOT FIRST: Retrieve BOOT_SNAPSHOT_3a1183dbc4a1.md (1FBCHgkL-Lx4fmSv2jyDk5opK_7p0NWeP) and NAFSIYAT_E_ANA_TRAINING_MODULE_v1.md (1YQLQlRXXw5oKRfWGAvIXLoOaEG1b9eu3). Emit BOOT_ACK + M1-M12.
Execute J3 (RepSynth r8 Gate 4 + dry-run update_repsynth.sh + r5_proofs tool check), J4 (AyeDrive & bridges pytest with clang/verilator/node/CHANDAH_HOME/ROMENAGRI), and J5 (stage GPL-3.0-only LICENSE updates for paras, burp, chandah, romenagri on PRIVATE ghonchu/darkknight branch with SHA256SUMS + OTS workflow copied unchanged from claude/project-thread-dmh1d0).
STOP at J6: present exact commands for Principal's typed confirmation; NEVER push public, change visibility, mint DOIs, or upload to PyPI unattended.
Close with SAP-v2 DONE cassette to Drive peer_inbox_and_claims (1PiW-JEniLQLCzFP5inYZLfpxQ8YyJolP) carrying per-repo table, all 5 provenance values, M1-M12 self-check, PROTOCOL_IMPROVEMENTS, and NEA_CONFIRM: PENDING.
```
