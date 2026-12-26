# PEDLER v2 Core Release Provenance Manifest

- **Release Date:** 2026-12-22 (IST)
- **Canonical Specification:** `PhD1_PEDLER_NI2A2_Cognitive_Architecture.pdf` (Drive ID `1nnvCOTaQSqka65Ln2_jMTGTQdlwi_Dxo`, Document ID `ANGEL2003-PHD-01`, v1.0.0) and `angel2003.pdf` (Drive ID `1Gj_wkUY6H76BOxgkr3A91sz-pXu1Xsv9`)
- **Formal Tuple:** `P = (I, G, U, S, F, *)` with deterministic `G_sens`, non-deterministic `G_assoc`, executable stochastic neurons `*`, append-only inclined multi-edges `F`, balanced-ternary `{-1, 0, +1}` polarity & checksums (`±9,841n`, `UNIVERSE_SIZE_9TRIT = 19683`), collision-free radix-BigInt Gödel encoding, strict Theorem 2.1 monotonic `S` (zero FIFO deletion), and Proposition 2.1 `genesisMerge`.
- **Target Drive Folder:** `Ghonchu_Shared_Hub / PEDLER_6Phase_Sprint_10DA_20261221 / PEDLER_v2_Core_20261222`
- **Verification:** `node test_pedler_v2_all.mjs` exited with code `0` (`ALL 5 INTEGRATION SUITES PASSED.`). Sub-module unit suites passed: Step 1 encoding (`9/9`), Step 2 neuron (`7/7`).

## File Inventory & SHA-256 Checksums

| File | Bytes | SHA-256 | Role |
| :--- | ---: | :--- | :--- |
| `pedler_core_v2.mjs` | 1051 | `75c14b881c5ab2977bee054d69b932b76f4b9a214b19acecbcefa6ff2a68a46d` | Unified barrel export for `P = (I, G, U, S, F, *)` |
| `pedler_v2_encoding.mjs` | 13829 | `e10cd151c2a05b82e47ba66cee03662f10f986846d9216ab16462d92ae64cc8c` | Step 1: Balanced-ternary, `godelEncodeRadixBigInt`, `sparseGodelFactors`, `SparseTernaryTrie`, `auditHash64` |
| `pedler_v2_neuron.mjs` | 15202 | `19b504afefc0a65926dd85e8cf28daf4bb0dc05c4cdb633f36df927190d7c85b` | Step 2: `StochasticNeuronStateFunction` (`*`), `mulberry32`, area-scoped lateral inhibition |
| `pedler_v2_edges.mjs` | 10613 | `e70dc3762c129b5e4a573366742b4049952403419929a4f3a2bb4e4a0e58f952` | Step 3: `InclinedEdgeStore` (`F`), `SRPrecipitationBuffer`, `MonotonicStateRegistry` (`S`) |
| `pedler_v2_govern.mjs` | 14483 | `525c8a0f61a01093d68937d9d54f1ce5f375a5af3feb62e0e880a1018f6ab66a` | Step 4: `SensoryGovernor` (`G_sens`), `AssociationGovernor` (`G_assoc`), `PedlerV2`, `r8_vision.html` shim |
| `pedler_v2_genesis.mjs` | 5337 | `84ba6960ca879dc3fbd2ee0a7e8bd50625c91672a301a3978a27c24a38bdaa61` | Step 5a: `genesisMerge` (Prop. 2.1), `computeKBEntropy`, `measureObjectBytes` |
| `pedler_safety_adapter.mjs` | 1451 | `c652641facb3b8af8c7557e0c51b8c6f4f8856c9f2c8782d9fbcc61e2e080c76` | Step 5b: Optional `BochvarValue` / `BelnapB4` middleware outside core 6-tuple |
| `test_pedler_v2_all.mjs` | 5851 | `25b46f5523996a1d50a581dd88d8d6575774f800a2f4a11ed186d8595c3639ed` | Integrated Node.js verification suite (Steps 1 to 5) |
