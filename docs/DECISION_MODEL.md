# Decision model

ShipScope’s model is a small, deterministic policy engine—not a prediction model. It converts a release fixture and a safeguard scenario into a reproducible risk score, readiness percentage, risk-exposure band, release status, signed contribution ledger, and plain-language recommendation. The interface separately ranks the largest risk drivers.

Its purpose is to make a release conversation explainable. It is not calibrated for unsupervised production approval.

## Calculation

For a release and scenario:

```text
raw risk = baseline risk
         + sum(risk signals)
         - sum(credit signals)
         - sum(selected, applicable safeguard credits)

risk score = round(raw risk), clamped to 0…100
readiness  = 100 - risk score
```

Risk points raise the risk-exposure band. Evidence credits and applicable scenario safeguards lower it. Every component is returned as a signed contribution so the displayed total can be reconciled to the calculation.

### Status policy

| Risk score | Status |
| ---: | --- |
| 0–35 | Ready |
| 36–69 | Conditional |
| 70–100 | Blocked |

An unresolved release blocker always forces **Blocked**, regardless of the numeric score. This is a deliberate safety invariant: modeling a smaller blast radius cannot waive a failed release gate.

### Exposure bands

| Risk score | Exposure |
| ---: | --- |
| 0–25 | Low |
| 26–50 | Moderate |
| 51–75 | High |
| 76–100 | Critical |

Status and the risk-exposure band answer different questions. The band describes modeled risk magnitude; status applies approval policy and hard blockers.

## Worked fixtures

The repository includes three curated assessment fixtures. They are designed to exercise distinct decision paths and do not represent live production records.

| Release | Current calculation | Current outcome | Guarded outcome | Why it matters |
| --- | --- | --- | --- | --- |
| Checkout v2.14.0 | `40 + 28 = 68` | Conditional, high exposure | `68 - 40 = 28`; ready, moderate exposure | Safeguards can move a borderline release to a guarded approval |
| Search v5.8.1 | `34 - 10 = 24` | Ready, low exposure | `24 - 15 = 9`; ready, low exposure | A non-applicable wallet safeguard is ignored |
| Billing DB v3.2.0 | `47 + 37 = 84` | Blocked, critical exposure | `84 - 27 = 57`; still blocked, high exposure | Two hard gates prevent safeguards from manufacturing approval |

The guarded scenario requests a 10% canary, held wallet traffic, and a staffed 30-minute observation period. Credits vary by release, and non-applicable controls contribute zero.

## Initial-exposure estimate

The interface also shows an initial blast-radius estimate in sessions or rows. This is deliberately separate from the risk-exposure band above and never changes risk score, readiness, status, or recommendation.

```text
projected units = baseline units
                × applicable canary fraction
                × (1 - applicable wallet-excluded fraction)
```

Only selected, applicable controls change the estimate; the result is rounded to whole units. Each fixture declares its baseline, unit, fractions, and rationale:

| Release | Fixture assumption | Guarded estimate |
| --- | --- | ---: |
| Checkout | 4,800 sessions; 10% canary; wallet is 14% of the cohort | 413 sessions |
| Search | 12,600 sessions; 10% canary; wallet is outside the path | 1,260 sessions |
| Billing DB | 186 million rows; 10% canary; no invented wallet row share | 18.6 million rows |

The staffed observation window reduces scored operational risk but does not directly reduce the number of initially exposed units.

## Evaluation pipeline

```mermaid
flowchart TD
    R["Release fixture"] --> B["Start with baseline risk"]
    B --> S["Apply signed evidence signals"]
    C["Selected scenario"] --> G["Apply only applicable safeguards"]
    S --> G
    G --> N["Round and clamp score to 0–100"]
    N --> E["Assign exposure band"]
    N --> P{"Unresolved blocker?"}
    P -->|yes| H["Force Blocked"]
    P -->|no| T["Apply score status thresholds"]
    H --> O["Recommendation and contribution ledger"]
    T --> O
```

The engine performs no I/O and uses no clock, randomness, storage, or browser API. It does not mutate the release or scenario supplied to it. The decision-brief builder also omits a generated timestamp, so identical evaluated inputs produce identical Markdown.

## Evidence contract

Each signal carries:

- a stable identifier, category, and risk-or-credit direction;
- an absolute point value;
- human-readable evidence;
- the source record and observation time.

Each safeguard carries an applicability flag, potential credit, reason, and operating plan. The evaluation includes selected, unselected, and non-applicable safeguards, which lets the interface explain both applied and unavailable risk reductions.

Evidence in this assessment is deterministic fixture content. In a production system, source references would need authenticated retrieval, freshness rules, immutable snapshots, and access controls before they could support an auditable decision.

## Tested invariants

The 14-test focused suite covers:

- exact baseline and guarded scores for all three release stories;
- inclusive status boundaries at 35, 36, 69, and 70;
- blocker precedence over safeguard-reduced scores;
- zero effect for a selected but non-applicable safeguard;
- contribution-ledger reconciliation to the unclamped score;
- readiness as the inverse of the final risk score;
- input immutability and fixture identifier uniqueness;
- explicit blast-radius assumptions, canary math, and the absence of an invented wallet share;
- deterministic decision-brief output and evaluation/brief mismatch rejection.

Run the model suite through the repository test command:

```bash
npm test
```

Coverage thresholds are configured for the domain library and can be checked with:

```bash
npm run test:coverage
```

The latest local run completed with 100% line and function coverage, 98.83% statement coverage, and 94.73% branch coverage across the configured domain-library scope. CI reruns the suite with these enforced thresholds for every pull request targeting `main` and every `main` update; the workflow result for the submitted commit remains the authoritative remote evidence.

## What the score does not mean

- It is not a probability of failure or a forecast of customer impact.
- Point values are product-policy assumptions, not learned coefficients.
- Safeguard credits assume the operating plan will actually be staffed and enforced.
- A “Ready” result is decision support, not autonomous authorization.
- Comparing scores across organizations is invalid until signals and weights share a calibration process.

Before production use, the model would need historical outcome calibration, organization-specific policy review, versioned scoring rules, authenticated evidence ingestion, confidence/freshness treatment, override capture, and monitoring for systematic false confidence.
