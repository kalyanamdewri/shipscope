# ShipScope

> A release-readiness decision console that turns scattered engineering signals into an explainable **ship, hold, or mitigate** recommendation.

[Live demo](https://shipscope-eight.vercel.app) · [Source repository](https://github.com/kalyanamdewri/shipscope) · [CI/CD runs](https://github.com/kalyanamdewri/shipscope/actions/workflows/ci-cd.yml)

[![CI/CD](https://github.com/kalyanamdewri/shipscope/actions/workflows/ci-cd.yml/badge.svg)](https://github.com/kalyanamdewri/shipscope/actions/workflows/ci-cd.yml)

ShipScope is built for the moment an engineering manager has to answer: **“Are we ready to release, and what evidence supports that decision?”** It combines deterministic sample delivery signals, transparent scoring, what-if controls, evidence inspection, and a downloadable decision brief in one focused workflow.

![ShipScope dashboard showing a conditional Checkout release, its modeled risk, evidence-backed drivers, and scenario controls](docs/images/shipscope-dashboard.png)

## Why it matters

Release calls are often assembled from dashboards, tickets, test reports, and conversations. That makes the reasoning difficult to audit and slow to communicate. ShipScope makes the decision path visible:

| Need | ShipScope response | Business value |
| --- | --- | --- |
| Fast release triage | One readiness score and explicit recommendation | Less time spent assembling status |
| Explainable decisions | Drivers, evidence, and scoring logic remain visible | Better trust and accountability |
| Safer tradeoffs | Scenario controls show how mitigations change exposure | Risks can be reduced before approval |
| Clear handoff | A decision brief can be downloaded | Stakeholders leave with the same record |

The application uses deterministic fixtures rather than live production data. This keeps the assessment reproducible: the same inputs always produce the same result.

## 90-second guided demo

1. **0–15 seconds — Read the baseline.** Checkout v2.14.0 starts at risk **68**, a **Conditional** decision with the highest-impact drivers ranked beside it.
2. **15–30 seconds — Inspect the evidence.** Open a driver to see its source, observation time, owner, and exact score contribution.
3. **30–50 seconds — Test mitigation.** Enable the 10% canary, wallet hold, and observation window. Checkout moves from **68 → 28** and becomes **Ready**; initial exposure falls from 4,800 to 413 sessions under the visible fixture assumptions.
4. **50–75 seconds — Prove the safety invariant.** Select Billing DB, enable all three safeguards, and watch risk fall from **84 → 57** while the decision remains **Blocked**. Hard release gates cannot be waived by a lower score.
5. **75–90 seconds — Share the call.** Create and download the Markdown brief containing the decision, calculation, evidence, blockers, rollout, rollback, and success criteria.

Suggested evaluation question: **Can another decision-maker understand both the recommendation and its limits without asking for a separate status meeting?**

## Product capabilities

- Decision-first release overview with a deterministic readiness score
- Explainable recommendation and prioritized risk drivers
- Scenario lab for exploring mitigation impact without changing the baseline
- Shareable scenario URLs and locally persisted demo state
- Evidence drawer that keeps supporting context close to each signal
- Downloadable decision brief for review and handoff
- Responsive, keyboard-aware interface designed for focused operational use

**Stack:** Next.js 16 · React 19 · TypeScript · Tailwind CSS 4 · Vitest · GitHub Actions · Vercel

## Architecture

ShipScope is intentionally a client-focused assessment application. Domain data and scoring stay separate from presentation so the decision model can be tested independently and later replaced by real integrations.

```mermaid
flowchart LR
    U["Engineering manager"] --> UI["Next.js decision console"]
    UI --> S["Client-side scenario state"]
    S --> E["Deterministic decision engine"]
    F["Typed release fixtures"] --> E
    F --> R["Transparent exposure estimate"]
    S --> R
    E --> O["Score, recommendation, and drivers"]
    O --> UI
    R --> UI
    F --> D["Evidence drawer"]
    O --> B["Decision brief builder"]
    B --> X["Downloaded brief"]
```

Key boundary: changing a scenario creates a projection; it does not mutate the baseline fixture. See [Decision model](docs/DECISION_MODEL.md) for the scoring contract and [Deployment](docs/DEPLOYMENT.md) for the delivery path.

## Run locally

### Prerequisites

- Node.js 24
- npm 10 or later recommended

### Setup

```bash
git clone https://github.com/kalyanamdewri/shipscope.git
cd shipscope
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Quality checks

```bash
npm run check
```

`check` runs linting, an explicit TypeScript check, the Vitest suite, and a production build. CI enforces the same core gates and runs the test suite with coverage thresholds. For focused work:

```bash
npm run typecheck
npm test
npm run test:coverage
```

## CI/CD

GitHub Actions is the delivery control plane:

```mermaid
flowchart LR
    C["Commit or pull request"] --> Q["Install and quality gates"]
    Q -->|pass| A["Build artifact"]
    A -->|protected deployment event| V["Vercel deployment"]
    Q -->|fail| F["No deployment"]
```

- Pull requests targeting `main` and pushes to `main` run repeatable checks from the lockfile; a manual dispatch runs validation without deploying.
- Deployment is gated on successful validation.
- Trusted same-repository pull requests receive previews; forked and Dependabot pull requests never receive deployment secrets.
- Vercel credentials belong in GitHub encrypted secrets and are never committed or exposed to browser code.
- Exact triggers, secret names, and first-deploy steps are in [Deployment](docs/DEPLOYMENT.md).

## Design decisions and tradeoffs

- **Deterministic model over opaque prediction.** Reviewers can reproduce and challenge every output. The tradeoff is that thresholds require deliberate calibration before production use.
- **Curated fixtures over shallow integrations.** The demo tells a complete decision story without credentials or flaky third-party services. The tradeoff is that it does not yet ingest live delivery systems.
- **Client-focused architecture over an early backend.** It is fast to run, inspect, and deploy. A production version would add authenticated ingestion, durable audit history, server-side authorization, and organizational policy controls.
- **Focused workflow over dashboard breadth.** The interface optimizes one high-value decision instead of presenting every possible metric.

## Accessibility and security

Accessibility is treated as part of release quality: the interface uses semantic structure, visible focus treatment, descriptive controls, non-color status cues, and responsive layouts. The expected manual review covers keyboard-only navigation, focus order, zoom, and reduced-motion preferences.

The assessment ships with non-sensitive fixtures and requires no account or production credentials at runtime. No secret should be added to a `NEXT_PUBLIC_*` variable. A production rollout would require authentication, role-based authorization, server-side data access, audit retention, and a formal threat review.

## Roadmap

1. Connect GitHub, CI, incident, and observability providers through a normalized server-side signal API.
2. Add organization-specific thresholds, approvals, and policy-as-code.
3. Persist decision history with immutable evidence snapshots and audit events.
4. Add fixture-backed end-to-end accessibility tests and contract tests for integrations.
5. Measure decision lead time, override rate, and post-release outcomes to calibrate the model.

## Project notes

- [Decision model](docs/DECISION_MODEL.md)
- [Deployment runbook](docs/DEPLOYMENT.md)
- [AI-assisted development statement](AI_ASSISTED_DEVELOPMENT.md)
- [Contributing guide](CONTRIBUTING.md)
- [MIT License](LICENSE)

ShipScope is an assessment project, not a production release-approval system. Its outputs support human judgment; they do not replace accountable approval.
