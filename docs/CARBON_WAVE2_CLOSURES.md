<!-- Copyright (C) 2026 Abhishek Choudhary; SPDX-License-Identifier: GPL-3.0-only -->
# Carbon Wave 2 Frontier Mathematical Closures & Discrete Slot-Frame Operator Specification

**Date (IST):** 2026-12-27
**Seat:** Gemini Carbon (High) — Frontier Mathematical & Algorithmic Architect
**Repository Anchor:** `/home/ac/agy/pedler` (`HEAD 845ea09`)
**Governance:** `R9 HOLD` | `PUBLIC_TARGET: none` | `NEA_CONFIRM: PENDING` | `AF-PEDLER-03 ENFORCED`

This document closes **Bottleneck 3(a)** (non-asymptotic balanced-ternary SRHT-SimHash16 anti-collapse geometry and $\alpha$-overflow immunity), **Bottleneck 3(b)** (sub-exponential compositional rate-distortion bounds and the exact Fano/Pinsker extensional wall for `distill_only_no_gguf`), and **Bottleneck 1(a)** (exact zero-backprop discrete slot-binding and scope-inhibited frame composition within the closed operator basis `(*)`), paired with the machine-checked closed-loop stability proofs in [P10_HybridLyapunovStability.lean](file:///home/ac/agy/pedler/lean4/Pedler/P10_HybridLyapunovStability.lean).

---

## 1. Bottleneck 3(a): Non-Asymptotic Ternary SRHT-SimHash16 Anti-Collapse Bounds

### 1.1 Setting and Participation Geometry

Let $u, v \in \mathbb{R}^d \setminus \{0\}$ denote two structural or hidden-state feature representations with normalized unit vectors $\hat{u} = u / \|u\|_2$, $\hat{v} = v / \|v\|_2$, cosine similarity $\rho := \langle \hat{u}, \hat{v} \rangle = \cos \theta \in (-1, 1)$, principal angle $\theta = \arccos(\rho) \in (0, \pi)$, and fourth-moment effective intrinsic dimensionality (inverse participation ratio):
$$d_{\mathrm{eff}}(u) := \frac{\|u\|_2^4}{\|u\|_4^4} = \left(\sum_{j=1}^d \hat{u}_j^4\right)^{-1} \in [1, d].$$
By Cauchy–Schwarz applied to $(|\hat{u}_j|, \hat{u}_j^2)$, the third absolute moment satisfies:
$$\|\hat{u}\|_3^3 = \sum_{j=1}^d |\hat{u}_j| \cdot \hat{u}_j^2 \le \left(\sum_{j=1}^d \hat{u}_j^2\right)^{1/2} \left(\sum_{j=1}^d \hat{u}_j^4\right)^{1/2} = \frac{1}{\sqrt{d_{\mathrm{eff}}(u)}}.$$

**Lemma 1.1 (SRHT Preconditioning Upgrades Sparse $d_{\mathrm{eff}}$ to $\Omega(d / \ln d)$).**
Let $\tilde{u} = H D \hat{u}$ where $H \in \{\pm d^{-1/2}\}^{d \times d}$ is the normalized Walsh–Hadamard transform and $D = \mathrm{diag}(\varepsilon_1, \dots, \varepsilon_d)$ has i.i.d. Rademacher signs $\varepsilon_j \sim \mathrm{Unif}\{-1, +1\}$. Because $\langle \tilde{u}, \tilde{v} \rangle = \langle H D \hat{u}, H D \hat{v} \rangle = \langle \hat{u}, \hat{v} \rangle = \rho$ is an exact Euclidean isometry and $\sum_{j=1}^d (H_{ij}\hat{u}_j)^2 = \frac{1}{d}\|\hat{u}\|_2^2 = \frac{1}{d}$ for every row $i$, Hoeffding's inequality + union bound over $i \in [d]$ yield for any $\delta \in (0, 1)$:
$$\mathbb{P}\!\left(\|\tilde{u}\|_\infty \le \sqrt{\frac{2 \ln(2d / \delta)}{d}}\right) \ge 1 - \delta \implies d_{\mathrm{eff}}(\tilde{u}) \ge \frac{1}{\|\tilde{u}\|_\infty^2 \|\tilde{u}\|_2^2} \ge \frac{d}{2 \ln(2d / \delta)}.$$

### 1.2 Finite-Dimensional Balanced-Ternary Projection & Deadzone Collision Bounds

Let $R \in \{-1, 0, +1\}^{b \times d}$ have independent rows $r_1, \dots, r_b$ with i.i.d. balanced-ternary coordinates:
$$\mathbb{P}(R_{kj} = +1) = \mathbb{P}(R_{kj} = -1) = \frac{1}{2s}, \qquad \mathbb{P}(R_{kj} = 0) = 1 - \frac{1}{s} \qquad (s \ge 1),$$
so $\mathbb{E}[R_{kj}] = 0$, $\mathbb{E}[R_{kj}^2] = \frac{1}{s}$, and $\mathbb{E}[|R_{kj}|^3] = \frac{1}{s}$. Let $\operatorname{tr}_\eta : \mathbb{R} \to \{-1, 0, +1\}$ denote `quantizeTernary` (`core_v2/pedler_v2_encoding.mjs` L22) with deadzone threshold $\eta \ge 0$:
$$\operatorname{tr}_\eta(z) = \begin{cases} +1, & z > \eta, \\ -1, & z < -\eta, \\ 0, & |z| \le \eta. \end{cases}$$

**Theorem 1.2 (Non-Asymptotic Balanced-Ternary SRHT-SimHash Separation Window).**
Let $\hat{u}, \hat{v} \in \mathbb{S}^{d-1}$ satisfy $\langle \hat{u}, \hat{v} \rangle = \rho = \cos \theta$ with $|\rho| < 1$ and $\underline{d}_{\mathrm{eff}} := \min(d_{\mathrm{eff}}(\hat{u}), d_{\mathrm{eff}}(\hat{v}))$ (or $\underline{d}_{\mathrm{eff}} \ge \frac{d}{2\ln(4d/\delta)}$ after SRHT preconditioning). Define the scaled deadzone $\tilde{\eta} := \eta \sqrt{s}$ and the Gaussian reference mismatch probability for $(G_1, G_2) \sim \mathcal{N}\!\left(0, \begin{pmatrix}1 & \rho \\ \rho & 1\end{pmatrix}\right)$:
$$p_0(\theta, \tilde{\eta}) := 1 - 2\,\Phi_2(-\tilde{\eta}, -\tilde{\eta}; \rho) - \mathbb{P}(|G_1| \le \tilde{\eta}, |G_2| \le \tilde{\eta}), \qquad p_0(\theta, 0) = \frac{\theta}{\pi} = \frac{\arccos(\rho)}{\pi}.$$

1. **Per-Trit Non-Asymptotic Discretization Bound:** The exact single-coordinate mismatch probability $p_{\mathrm{diff}} := \mathbb{P}(\operatorname{tr}_\eta(\langle r_k, \hat{u} \rangle) \neq \operatorname{tr}_\eta(\langle r_k, \hat{v} \rangle))$ satisfies:
   $$\left|p_{\mathrm{diff}} - p_0(\theta, \tilde{\eta})\right| \le \varepsilon_{\mathrm{BE}}(\underline{d}_{\mathrm{eff}}, s, \rho) := \frac{C_2 \sqrt{s}}{(1 - |\rho|)^{3/2} \sqrt{\underline{d}_{\mathrm{eff}}}},$$
   where $C_2 \le 400 \cdot 2^{1/4}$ is Bentkus's universal 2-dimensional convex-region Berry–Esseen constant (and for $\tilde{\eta} = 0$, decomposing quadrants into two half-spaces tightens the constant via 1D Shevtsova $C_1 = 0.56$ along orthogonalized coordinates).
2. **Finite-$b$ Prototype-Collapse & Extensional-Blowup Bounds:** Let $D_H(h(u), h(v)) = \sum_{k=1}^b \mathbf{1}[h_k(u) \neq h_k(v)] \sim \mathrm{Binomial}(b, p_{\mathrm{diff}})$ and let $r \in \{0, \dots, b\}$ be the Hamming merge radius ($\gamma := r / b$):
   - **Anti-Collapse Bound:** For any distinct motif pair $(u, v)$ with $\rho \le \rho_{\max}$ such that $p_{\min} := p_0(\arccos \rho_{\max}, \tilde{\eta}) - \varepsilon_{\mathrm{BE}} > \gamma$:
     $$\mathbb{P}_{\mathrm{collapse}}\!\left(D_H(h(u), h(v)) \le r\right) \le \exp\!\left(-b \, D_{\mathrm{Ber}}(\gamma \,\|\, p_{\min})\right) \le \exp\!\left(-2b(p_{\min} - \gamma)^2\right),$$
     where $D_{\mathrm{Ber}}(\gamma \| p) = \gamma \ln \frac{\gamma}{p} + (1 - \gamma)\ln \frac{1 - \gamma}{1 - p}$ (with $0 \ln 0 := 0$, so at $r = 0$, $D_{\mathrm{Ber}}(0 \| p_{\min}) = -\ln(1 - p_{\min})$ is **exact**: $\mathbb{P}(D_H = 0) = (1 - p_{\mathrm{diff}})^b \le (1 - p_{\min})^b$).
   - **Anti-Blowup Bound:** For any $\alpha$-renamed/perturbed paraphrase pair $(u, u')$ with $\rho \ge \rho_{\mathrm{para}}$ such that $p_{\mathrm{para}} := p_0(\arccos \rho_{\mathrm{para}}, \tilde{\eta}) + \varepsilon_{\mathrm{BE}} < \gamma$:
     $$\mathbb{P}_{\mathrm{blowup}}\!\left(D_H(h(u), h(u')) > r\right) \le \exp\!\left(-b \, D_{\mathrm{Ber}}(\gamma \,\|\, p_{\mathrm{para}})\right) \le \exp\!\left(-2b(\gamma - p_{\mathrm{para}})^2\right).$$
3. **Sharp Feasibility Condition Across $M$ Motifs and $N$ Paraphrases:** Simultaneous union-bound success ($\le \delta$) across $\binom{M}{2}$ motif pairs and $N$ paraphrase queries holds whenever $p_{\mathrm{para}} < \gamma < p_{\min}$ and:
   $$b \ge b^\star(M, N, \delta) := \max\!\left(\frac{\ln\!\big(\binom{M}{2} / (\delta / 2)\big)}{D_{\mathrm{Ber}}(\gamma \,\|\, p_{\min})},\; \frac{\ln(N / (\delta / 2))}{D_{\mathrm{Ber}}(\gamma \,\|\, p_{\mathrm{para}})}\right).$$

*Proof.* Write $Z_k = \sum_{j=1}^d X_{kj}$ where $X_{kj} = R_{kj} \begin{pmatrix} \hat{u}_j \\ \hat{v}_j \end{pmatrix} \in \mathbb{R}^2$ are independent zero-mean vectors with $\sum_{j=1}^d \mathrm{Cov}(X_{kj}) = \frac{1}{s}\begin{pmatrix} 1 & \rho \\ \rho & 1 \end{pmatrix} =: \Sigma$. The eigenvalues of $\Sigma$ are $\frac{1 \pm \rho}{s} \ge \frac{1 - |\rho|}{s}$, so $\|\Sigma^{-1/2}\|_2 = \sqrt{\frac{s}{1 - |\rho|}}$. Thus:
$$\sum_{j=1}^d \mathbb{E}\!\left[\|\Sigma^{-1/2} X_{kj}\|_2^3\right] \le \left(\frac{s}{1 - |\rho|}\right)^{3/2} \sum_{j=1}^d \mathbb{E}[|R_{kj}|^3] \left(\hat{u}_j^2 + \hat{v}_j^2\right)^{3/2} \le \frac{2\sqrt{2s}}{(1 - |\rho|)^{3/2} \sqrt{\underline{d}_{\mathrm{eff}}}}.$$
The acceptance region $A_\eta = \{z \in \mathbb{R}^2 : \operatorname{tr}_\eta(z_1) = \operatorname{tr}_\eta(z_2)\} = (\eta, \infty)^2 \cup (-\infty, -\eta)^2 \cup [-\eta, \eta]^2$ is a disjoint union of three convex rectangles; applying Bentkus's multivariate Berry–Esseen theorem to each rectangle yields $|(1 - p_{\mathrm{diff}}) - (1 - p_0(\theta, \tilde{\eta}))| \le \varepsilon_{\mathrm{BE}}$. Independence of the $b$ rows $r_1, \dots, r_b$ makes $D_H \sim \mathrm{Binomial}(b, p_{\mathrm{diff}})$, and Chernoff's moment-generating bound on the Binomial tail gives $\mathbb{P}(D_H \le \gamma b) \le \exp(-b D_{\mathrm{Ber}}(\gamma \| p_{\min}))$ and $\mathbb{P}(D_H > \gamma b) \le \exp(-b D_{\mathrm{Ber}}(\gamma \| p_{\mathrm{para}}))$, with Pinsker's inequality $D_{\mathrm{Ber}}(\gamma \| p) \ge 2(\gamma - p)^2$ yielding the explicit quadratic exponents. $\blacksquare$

### 1.3 Exact Numerical Diagnosis of `bench_pedler_v2_fixed` & Critical $\alpha_{\mathrm{crit}}$ Theorem

Evaluating Theorem 1.2 directly on `receipts/step1_dual_gate_bench.json` ($M = 6$ CS motifs, $\binom{6}{2} = 15$ off-diagonal pairs):
- Observed maximum off-diagonal similarity: $\rho_{\max} = 0.956597$ (`add` vs `max2`), $\theta_{\min} = \arccos(0.956597) = 0.29552\text{ rad}$, $p_0(\theta_{\min}, 0) = \frac{0.29552}{\pi} = 0.09407$.
- Observed $\alpha$-renamed paraphrase similarity: $\rho_{\mathrm{para}} = 1.000000$ ($p_0 = 0$).
- **Why bare 16-bit SimHash ($b = 16, r = 0$) fails without the Dual Gate:** Even at $d_{\mathrm{eff}} = \infty$ and $r = 0$, a single pair at $\rho_{\max} = 0.956597$ collides in 16 bits with probability $(1 - 0.09407)^{16} = 0.90593^{16} = \mathbf{0.2057}$! Achieving $\le 1\%$ union collision risk across 15 pairs by bit-width alone requires $b^\star = \lceil \frac{\ln(15 / 0.01)}{-\ln(0.90593)} \rceil = \mathbf{75\text{ bits}}$. The Dual Gate in `pedler_v2_govern.mjs` solves this exactly in $O(1)$ by intersecting the SimHash bucket with the exact structural overlap gate $\tau_{\mathrm{spawn}} \in (\rho_{\max}, \rho_{\mathrm{para}}] = (0.956597, 1.000000]$ (confirming $\tau_{\mathrm{spawn}} = 0.98$).

**Proposition 1.3 (Exact $\alpha_{\mathrm{crit}}$ Domination Bound for Paraphrase Recall).**
Under `pedler_v2_govern.mjs` (`M = sim * (1 + alpha * effIncl) + neuralBonus`), let an off-diagonal trained motif have similarity $\rho_{\mathrm{off}} \le \rho_{\mathrm{para}} - \Delta_{\mathrm{sim}}$ ($\Delta_{\mathrm{sim}} > 0$), maximum effective inclination $I_{\max} > 0$, and neural bonus $B_{\max} \ge 0$, while a freshly spawned target motif has paraphrase similarity $\rho_{\mathrm{para}}$ and initial inclination $I_0 \in [0, I_{\max})$. Then every paraphrase strictly selects its true motif ($M_{\mathrm{off}} < M_{\mathrm{para}}$) **if and only if** $\Delta_{\mathrm{sim}} > B_{\max}$ and:
$$\alpha < \alpha_{\mathrm{crit}} := \frac{\Delta_{\mathrm{sim}} - B_{\max}}{\rho_{\mathrm{off}} I_{\max} - \rho_{\mathrm{para}} I_0}.$$
*Empirical check:* On `bench_pedler_v2_fixed` ($\rho_{\mathrm{para}} = 1, \rho_{\mathrm{off}} = 0.956597, \Delta_{\mathrm{sim}} = 0.043403, I_{\max} = 2.0, I_0 = 0, B_{\max} = 0$), $\alpha_{\mathrm{crit}} = \frac{0.043403}{1.913194} = \mathbf{0.022686}$. The adaptive-repulsion run used $\alpha = 0.25 > \alpha_{\mathrm{crit}}$, yielding $M_{\mathrm{off}} = 1.4349 > 1.0000 = M_{\mathrm{para}}$ and explaining the exact `3/6` paraphrase recall drop observed in `receipts/step1_dual_gate_bench.json`.

**Counterexample Boundary 1.4 (Deadzone Annihilation Collapse).** If $\eta \ge \frac{1}{\sqrt{s}}$ without SRHT on 1-sparse coordinates ($\hat{u} = e_1$, $d_{\mathrm{eff}} = 1$), $\mathbb{P}(\operatorname{tr}_\eta(\langle r_k, e_1 \rangle) = 0) = 1$ because $|R_{k1}| \le 1 \le \eta$ when $\eta \ge 1$, collapsing **every** 1-sparse vector to $0^b$ ($D_H = 0$ identically). Hence $\tilde{\eta} = \eta \sqrt{s} < 1$ and SRHT preconditioning are both necessary.

---

## 2. Bottleneck 3(b): Structural Rate-Distortion & Sample-Complexity Wall (`distill_only_no_gguf`)

### 2.1 Sub-Exponential Compression Class (`(K, w, Q)`-Compositional Multi-Lag Quotient Distributions)

**Definition 2.1 (`(K, w, Q, \varepsilon_{\mathrm{approx}})`-Compositional Quotient Class).**
A conditional process $P^\star(X_t \mid X_{1:t-1})$ over finite vocabulary $\mathcal{V}$ ($|\mathcal{V}| = V$) belongs to $\mathcal{C}(K, w, Q, \varepsilon_{\mathrm{approx}})$ if there exist:
1. A finite multi-lag tap schedule $\mathcal{L} = \{\ell_1, \dots, \ell_K\} \subset \mathbb{N}_+$ (e.g. $\{1, 2, 4, 8\}$) and hierarchical NI2A2 `(*)` operator DAG of treewidth $w \le K$,
2. A deterministic `genesisMerge` + Genesis MDL quotient map $\pi : \mathcal{V}^* \to [Q]$ partitioning context histories into $Q$ canonical operator states ($Q \ll V^K$), such that for every class $c \in [Q]$ there exists a class prototype distribution $\bar{P}^\star(\cdot \mid c)$ satisfying $\sup_{x : \pi(x) = c} D_{\mathrm{KL}}(P^\star(\cdot \mid x) \,\|\, \bar{P}^\star(\cdot \mid c)) \le \varepsilon_{\mathrm{approx}}$.

**Theorem 2.2 (Sub-Exponential State Growth & KL Rate-Distortion Upper Bound for `distill_only_no_gguf`).**
Suppose $P^\star \in \mathcal{C}(K, w, Q, \varepsilon_{\mathrm{approx}})$ has top-$k$ tail mass $\eta_k := \sup_c \sum_{v \notin \mathrm{Top}_k(c)} \bar{P}^\star(v \mid c)$, and `PedlerCut3Distiller` / `CanonicalNI2A2Pedler` observes $T$ online trajectories drawn from stationary context measure $\nu$, storing top-$k$ integer inclinations $w \in \{1, \dots, I_{\max}\}$ (logit step $\Delta_I := \frac{\Delta_{\max}}{I_{\max}}$), calibrated divisor $\tau > 0$, and non-zero smoothing mass $\gamma \in (0, 1/2)$ over unsupported tail tokens (or exact B4=N abstention on unvisited classes):
1. **Bounded / Sub-Exponential Graph Size:** At every horizon $T \ge 1$, the active + cold state count satisfies $|S_T| \le Q_{\mathrm{L0}} + Q_{\mathrm{L1}} + Q_{\mathrm{L2}} = Q$, and precipitating only macros with `computeGenesisMdlGain` $g(f) = f \cdot s_{\mathrm{use}} - h_{\mathrm{cost}} > 0$ ($f \ge f_{\min} = \lfloor h_{\mathrm{cost}} / s_{\mathrm{use}} \rfloor + 1$) strictly bounds macro count by $|S_{\mathrm{macro}, T}| \le \frac{T}{f_{\min}}$ while compressing description length by factor $\mathrm{CR}_{\mathrm{MDL}} \ge \frac{\bar{f} \cdot s_{\mathrm{use}}}{h_{\mathrm{cost}} + s_{\mathrm{use}}} > 1$ whenever $\bar{f} > \frac{h_{\mathrm{cost}}}{s_{\mathrm{use}}} + 1$.
2. **Expected KL Bound:** Let $P_{\mathrm{distill}}(\cdot \mid x)$ denote the standalone (`ggufForwardCalls = 0`) distribution on visited classes $\pi(x) \in \mathcal{V}_T$ (with uniform fallback on unvisited classes). Then:
   $$\mathbb{E}_{\mathcal{D}_T}\mathbb{E}_{x \sim \nu}\!\left[D_{\mathrm{KL}}\!\left(P^\star(\cdot \mid x) \,\Big\|\, P_{\mathrm{distill}}(\cdot \mid x)\right)\right] \le \varepsilon_{\mathrm{approx}} + \frac{\Delta_I^2}{8 \tau^2} + \eta_k \ln\!\left(\frac{V - k}{\gamma}\right) + \frac{\gamma}{1 - \gamma} + \frac{Q \ln V}{e \, T} \cdot \left(1 + \ln \frac{e T}{Q}\right)_{+}.$$
   Consequently, total memory $B(S_T, F_T) \le Q \cdot k (\lceil \log_2 V \rceil + \lceil \log_2 I_{\max} \rceil + 1)$ bits achieves KL $\le \varepsilon$ in $T = \tilde{O}\!\left(\frac{Q \ln V}{\varepsilon - \varepsilon_{\mathrm{floor}}}\right)$ steps, with **zero dependence on the teacher GGUF weight byte size** (`duplicatedWeightBytes = 0`).

*Proof.* Decompose $D_{\mathrm{KL}}(P^\star(\cdot \mid x) \| P_{\mathrm{distill}}(\cdot \mid x))$ by conditioning on whether class $c = \pi(x)$ was observed at least once in $T$ draws ($N_T(c) \ge 1$). For unvisited classes, $D_{\mathrm{KL}}(P^\star \| \mathrm{Unif}(\mathcal{V})) \le \ln V$, and the missing-mass expectation satisfies $\sum_{c=1}^Q \nu(c)(1 - \nu(c))^T \le \sum_{c : \nu(c) \le \xi} \nu(c) + Q \xi e^{-T\xi} \le \frac{Q}{T}(1 + \ln(T/Q))$ upon setting $\xi = \frac{\ln(eT/Q)}{T}$. On visited classes ($N_T(c) \ge 1$), write $\hat{P}_\gamma = (1 - \gamma)\hat{P}_{\mathrm{top-}k} + \gamma \mathrm{Unif}(\mathcal{V} \setminus \mathrm{Top}_k)$. On $\mathrm{Top}_k(c)$, uniform quantization error $|z_v - \hat{z}_v| \le \frac{\Delta_I}{2\tau}$; since the log-partition function $\psi(z) = \ln \sum_v e^{z_v}$ has Hessian $\nabla^2 \psi(z) = \mathrm{Cov}_p(e_v)$ with $\ell_\infty \to \ell_1$ induced norm $\le \frac{1}{2}$ (Hoeffding's lemma on bounded random variables in $[-\frac{\Delta_I}{2\tau}, +\frac{\Delta_I}{2\tau}]$), Taylor expansion of $\psi$ bounds the within-top-$k$ KL distortion by $\frac{1}{2}\left(\frac{\Delta_I}{2\tau}\right)^2 \cdot 1 = \frac{\Delta_I^2}{8\tau^2}$. Mixing $(1 - \gamma)$ adds $-\ln(1 - \gamma) \le \frac{\gamma}{1 - \gamma}$ on $\mathrm{Top}_k$, while the $(V - k)$ tail contributes at most $\eta_k \ln \frac{V - k}{\gamma}$. Adding the intra-class quotient inhomogeneity $\varepsilon_{\mathrm{approx}}$ completes the bound. $\blacksquare$

### 2.2 Sharp Information-Theoretic Lower Bound (The Zero-Teacher Extensional Wall)

**Theorem 2.3 (Metric-Entropy / Fano Wall for Irreducible Non-Quotientable Processes).**
Let $\mathcal{M}(L, b_{\mathrm{eff}}, \varepsilon)$ be the family of depth-$L$ sequence distributions over an active sub-alphabet of size $b_{\mathrm{eff}} \ge 2$ possessing $M_{\mathrm{MN}} = b_{\mathrm{eff}}^L$ distinct Myhill–Nerode context states such that no two states admit an $\varepsilon$-KL bisimulation merge (i.e., in every state $c \in [M_{\mathrm{MN}}]$, the teacher selects among $m \le V$ candidate continuations separated by pairwise total-variation distance $\ge 2\sqrt{2\varepsilon}$). Then **every** zero-teacher (`ggufForwardCalls = 0`) representation $\mathcal{P} = (S, F, *)$ decoded solely from $B$ serialized bits that satisfies $\max_{c \in [M_{\mathrm{MN}}]} D_{\mathrm{KL}}(P^\star(\cdot \mid c) \,\|\, P_{\mathcal{P}}(\cdot \mid c)) < \varepsilon$ **must** use at least:
$$B(S, F) \ge b_{\mathrm{eff}}^L \log_2 m \quad \text{bits}, \qquad |S| + |F| = \Omega\!\left(\frac{b_{\mathrm{eff}}^L \log m}{\log V + \log I_{\max}}\right).$$

*Proof.* For each of the $M_{\mathrm{MN}} = b_{\mathrm{eff}}^L$ contexts, pick $m$ distinct candidate distributions $\{q_1, \dots, q_m\}$ over $\mathcal{V}$ with $\|q_i - q_j\|_{\mathrm{TV}} \ge 2\sqrt{2\varepsilon}$ for all $i \neq j$ (e.g., point-mass smoothed distributions $(1 - \delta)\delta_{v_i} + \delta \mathrm{Unif}(\mathcal{V})$ for $2\sqrt{2\varepsilon} < 1 - \delta$). Construct the product family $\mathcal{T} = \{q_1, \dots, q_m\}^{M_{\mathrm{MN}}}$ of $|\mathcal{T}| = m^{b_{\mathrm{eff}}^L}$ teachers. Suppose a zero-teacher decoder $P_{\mathcal{P}}$ achieves $\max_c D_{\mathrm{KL}}(P^\star(\cdot \mid c) \| P_{\mathcal{P}}(\cdot \mid c)) < \varepsilon$. By Pinsker's inequality:
$$\|P^\star(\cdot \mid c) - P_{\mathcal{P}}(\cdot \mid c)\|_{\mathrm{TV}} \le \sqrt{\frac{1}{2} D_{\mathrm{KL}}\!\left(P^\star(\cdot \mid c) \,\|\, P_{\mathcal{P}}(\cdot \mid c)\right)} < \sqrt{\frac{\varepsilon}{2}}.$$
By the triangle inequality on $\|\cdot\|_{\mathrm{TV}}$, the open $\sqrt{\varepsilon/2}$-TV ball around $P_{\mathcal{P}}(\cdot \mid c)$ can contain **at most one** element of $\{q_1, \dots, q_m\}$ (otherwise $\|q_i - q_j\|_{\mathrm{TV}} < 2\sqrt{\varepsilon/2} = \sqrt{2\varepsilon} < 2\sqrt{2\varepsilon}$, contradiction). Hence the mapping from $B$-bit graphs $\mathcal{P}$ to approximated teachers $P^\star \in \mathcal{T}$ is injective, forcing $2^B \ge |\mathcal{T}| = m^{b_{\mathrm{eff}}^L}$, i.e., $B \ge b_{\mathrm{eff}}^L \log_2 m$. $\blacksquare$

**Counterexample Boundary 2.4 (Why Flat N-Grams Collapse While Slot-Frame NI2A2 Escapes).**
Consider $k$-variable C expressions over $V_{\mathrm{id}} = 500$ identifier names (e.g. `swap(int *x, int *y)` across 500 variable pairs). A lexical n-gram table treats every pair $(x, y)$ as a distinct Myhill–Nerode class ($M_{\mathrm{MN}} = 500^2 = 250{,}000$), hitting Theorem 2.3's extensional wall. Factoring identifiers through an 8-slot episode register file $\mathcal{R}$ reduces $Q$ from $V_{\mathrm{id}}^k$ to the Bell number $B_k \le 8^k$ ($B_2 = 2$), moving the distribution from Theorem 2.3's exponential regime into Theorem 2.2's $O(1)$ quotient regime.

---

## 3. Bottleneck 1(a): 1-Page Operator Specification — Discrete Slot-Binding & Scope-Inhibited Frame Composition within `(*)`

### 3.1 Root-Cause Diagnosis of Unseen `L1:cctx` Splicing (`845ea09`)

At `845ea09`, when an unseen prompt (e.g. `"write merge sort iteratively in c"`) lacks an exact `L2:traj` chain, `infer.mjs` backs off to `L1:cctx:${concept}:${rawSuf3}`. Because `rawSuf3` binds **surface identifier IDs** (`i`, `n`, `num`) and tracks **zero syntactic scope state**, two structural faults occur:
1. **Lexical Identifier Bleed:** Shared C boilerplate (`int i`, `for (i = 0;`) collides with unrelated training traces (`factorial`/`fibonacci`), emitting unbound identifiers (`num`, `fibonacci(num)`).
2. **Scope-Blind Premature Closure / Re-Entry Loops:** Closing `}` at depth $d_{\mathrm{brace}} = 1 \to 0$ aliases across helper and `main` endings, either emitting premature `<|im_end|>` while $d_{\mathrm{brace}} > 0$ or re-entering `int main(void)` until `4GRAM_REPEAT_HALT`.

### 3.2 Closed-Basis NI2A2 Frame Architecture (Zero New `OPERATOR_BASIS` Kinds, Zero Backprop, Zero Float Weights)

All mechanisms instantiate **strictly within the existing 4-operator basis** `{ternary_linear, lag_binder, inhibitory_gate, routing_mux}` (`core_v2/pedler_v2_operator_star.mjs` L8):

1. **Deterministic Episode Slot Register File $\mathcal{R} \in (\mathbb{N} \cup \{-1\})^8$:**
   Maintain 8 typed integer vocab-ID registers per generation episode (reset at step 0):
   - `SLOT_0` (`FN_TARGET`): primary function identifier seeded from prompt camelCase/snake_case target (e.g. `mergeSort`, `radixSort`, `matrixTranspose`, `ringBuffer`, `debounce`, `lru_cache`).
   - `SLOT_1` (`FN_HELPER`): first auxiliary helper declared in episode (e.g. `merge`, `swap`).
   - `SLOT_2` (`ARR_PRIMARY`): primary pointer/array/container parameter (`arr`, `mat`, `buf`, `items`).
   - `SLOT_3` (`BOUND_N`): primary length/bound parameter (`n`, `size`, `len`, `rows`).
   - `SLOT_4..SLOT_6` (`IDX_A`, `IDX_B`, `IDX_C`): local loop/cursor indices (`i`, `j`, `k`, `low`, `mid`, `high`).
   - `SLOT_7` (`ACC_TEMP`): local accumulator/temp variable (`temp`, `t`, `sum`, `res`, `val`).
   - **Virtual Slot Tokens:** Reserve 8 deterministic virtual token IDs `V_SLOT_0 .. V_SLOT_7 = [nVocab .. nVocab + 7]` during distillation & inference:
     - *Distillation:* `projectTokensToSlotFrame()` maps declared/used identifiers in each trace to `V_SLOT_0..7` in declaration order before building `L1:frame` keys and target edges.
     - *Inference ($T \to 0^+$):* Whenever an `L1:frame` edge votes for `V_SLOT_k` and $\mathcal{R}[k] \ge 0$, a `routing_mux` node routes the inclination score directly onto concrete vocab token $\mathcal{R}[k]$.

2. **Syntactic Scope & Phase Automaton $\Sigma_t = (\phi_t, b_t, p_t, c_t)$:**
   Updated purely by emitted delimiter tokens in $O(1)$ integer arithmetic:
   - $b_t = \max(0, \#\{\texttt{\{}\} - \#\{\texttt{\}}\}) \in \mathbb{N}$ (open brace depth; clamped ternary bucket $\bar{b}_t = \min(2, b_t) \in \{0, 1, 2\}$),
   - $p_t = \max(0, \#\{\texttt{(}\} - \#\{\texttt{)}\}) \in \mathbb{N}$ (open paren depth),
   - $c_t \in \{0, 1\}$ (fenced ```` ``` ```` code-block open flag),
   - $\phi_t \in \{0:\texttt{PREAMBLE},\; 1:\texttt{SIGNATURE},\; 2:\texttt{BODY\_INIT},\; 3:\texttt{BODY\_LOOP},\; 4:\texttt{RETURN\_CLOSE},\; 5:\texttt{MAIN\_DRIVER},\; 6:\texttt{POSTAMBLE}\}$ advanced deterministically on `#include`/`def`/`function` ($0 \to 1$), `{` or `:\n` at $b_t : 0 \to 1$ ($1 \to 2$), `for`/`while`/`if` ($2 \to 3$), `return` ($3 \to 4$), `int main` ($1/4 \to 5$), and closing ```` ``` ```` ($b_t = 0, c_t : 1 \to 0 \implies 6$).

3. **Three Cooperating Operators in `S_L1` / `S_L2`:**
   - **`L2` Phase Sequencer (`${areaCode}:L2:phase:${concept}:${phi}:${bClamp}`, `kind: 'routing_mux'`, `polarity: +1`):** Activates admissible `L1:frame` children for the active $(\phi_t, \bar{b}_t)$ phase.
   - **`L1` De-Lexicalized Frame Binder (`${areaCode}:L1:frame:${concept}:${phi}:${bClamp}:${slotSuf3}`, `kind: 'lag_binder'`, `polarity: +1`):** Binds `(concept, phase, braceBucket, 3-token slot-projected suffix)` to integer inclinations over syntax tokens + `V_SLOT_0..7`.
   - **`L1` Balanced-Ternary Scope & Binding Inhibitor (`kind: 'inhibitory_gate'`, `polarity: -1`):** Applies three exact integer `-1` gates prior to argmax when `trajFired === false`:
     1. *Open-Scope EOS/Fence Lock:* If $b_t > 0 \lor p_t > 0 \lor c_t = 1$, inhibit `<|im_end|>` by `-16`; if $b_t > 0 \lor p_t > 0$, inhibit ```` ``` ```` by `-16` (guarantees balanced braces/parens/fences before EOS!).
     2. *Unbound-Identifier Repulsion:* For any identifier token $v \notin \mathcal{K}_{\mathrm{keywords}} \cup \mathcal{K}_{\mathrm{stdlib}} \cup \mathrm{Image}(\mathcal{R})$, if the preceding non-whitespace token is **not** a declaration introducer (`int`, `void`, `char`, `uint32_t`, `size_t`, `float`, `double`, `struct`, `const`, `let`, `function`, `def`, `,`, `*`), apply `-16` inhibition (eliminates cross-trace `fibonacci`/`num` leakage!).
     3. *Closed-Function Re-Entry Latch:* Maintain `closedFnSet` recording each identifier emitted right before `(` at $b_t = 0$ once its body returns to $b_t : 1 \to 0$; apply `-16` inhibition to `int main` once `main ∈ closedFnSet` (eliminates `int main(void)` repeat cycles and `4GRAM_REPEAT_HALT`!).

### 3.3 Exact JS Implementation Contract for Medium Seat

1. `core_v2/pedler_v2_ni2a2.mjs`:
   - `createEpisodeSlotTable(rawUserPrompt, area, tok2id)` -> `{ slots: Int32Array(8), closedFns: Set<number>, bDepth: 0, pDepth: 0, fenceOpen: 0, phase: 0 }`
   - `projectTokensToSlotFrame(tokenIds, id2tok, slotTable)` -> `Int32Array` (maps bound identifiers to `V_SLOT_0..7`, leaving keywords/delimiters intact)
2. `src/pedler/infer.mjs`:
   - `applyScopeInhibitoryGate(effBuf, slotTable, prevNonWsTokStr, id2tok, area)` -> mutates `effBuf` in-place via `-1` integer inhibition rules (1)–(3) whenever `!trajFired`, and updates `slotTable` after each emitted token.
