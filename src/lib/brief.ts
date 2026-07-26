import type { Evaluation, Release, RiskContribution, Scenario } from "./types"

function signedPoints(value: number): string {
  if (value > 0) return `+${value}`
  if (value < 0) return `−${Math.abs(value)}`
  return "0"
}

function escapeTableCell(value: string): string {
  return value.replaceAll("|", "\\|").replaceAll("\n", " ")
}

function contributionRow(contribution: RiskContribution): string {
  return `| ${escapeTableCell(contribution.label)} | ${contribution.kind} | ${signedPoints(contribution.delta)} | ${escapeTableCell(contribution.rationale)} |`
}

function safeguardState(contribution: RiskContribution, selected: boolean): string {
  if (!contribution.applicable) return "Not applicable"
  if (contribution.applied) return "Enabled"
  return selected ? "Unavailable" : "Off"
}

/** Creates a stable, copy-ready Markdown brief. No generated timestamp is included. */
export function generateDecisionBrief(
  release: Release,
  scenario: Scenario,
  evaluation: Evaluation,
): string {
  if (evaluation.releaseId !== release.id || evaluation.scenarioId !== scenario.id) {
    throw new Error("The evaluation must match the supplied release and scenario.")
  }

  const signalRows = evaluation.signalContributions.map(contributionRow).join("\n")
  const safeguardRows = evaluation.safeguardCredits
    .map((contribution) => {
      const safeguardId = contribution.id.replace("safeguard-", "") as
        | "canary"
        | "holdWallet"
        | "observation"
      const state = safeguardState(contribution, scenario[safeguardId])
      const effect = contribution.applied
        ? signedPoints(contribution.delta)
        : contribution.applicable
          ? `up to −${contribution.points}`
          : "—"
      return `| ${escapeTableCell(contribution.label)} | ${state} | ${effect} | ${escapeTableCell(contribution.rationale)} |`
    })
    .join("\n")
  const blockerLines =
    release.blockers.length === 0
      ? "- None."
      : release.blockers
          .map(
            (blocker) =>
              `- **${blocker.title}** — ${blocker.detail} Owner: ${blocker.owner}. Exit: ${blocker.exitCriteria}`,
          )
          .join("\n")
  const successLines = release.successCriteria
    .map((criterion) => `- ${criterion}`)
    .join("\n")

  return `# Release decision: ${release.name} ${release.version}

## Decision

| Field | Value |
| --- | --- |
| Status | **${evaluation.status.toUpperCase()}** |
| Risk score | **${evaluation.score}/100** (${evaluation.exposure} exposure) |
| Readiness | **${evaluation.readiness}%** |
| Scenario | ${escapeTableCell(scenario.label)} |
| Target window | ${escapeTableCell(release.targetWindow)} |
| Owner | ${escapeTableCell(release.owner)} · ${escapeTableCell(release.team)} |

${evaluation.recommendation}

## Score calculation

| Component | Points |
| --- | ---: |
| Service baseline | ${evaluation.calculation.baselineRisk} |
| Release signals | ${signedPoints(evaluation.calculation.signalDelta)} |
| Scenario safeguards | ${signedPoints(evaluation.calculation.safeguardDelta)} |
| **Final risk** | **${evaluation.score}/100** |

## Evidence

| Signal | Direction | Points | Evidence |
| --- | --- | ---: | --- |
${signalRows}

## Scenario safeguards

| Safeguard | State | Effect | Why it matters |
| --- | --- | ---: | --- |
${safeguardRows}

## Release context

- **Service:** ${release.service}
- **Change:** ${release.summary}
- **Customer exposure:** ${release.customerImpact}
- **Change record:** ${release.changeTicket} · commit ${release.commit}
- **Rollout:** ${release.rolloutPlan}
- **Rollback:** ${release.rollbackPlan}

## Blocking gates

${blockerLines}

## Success criteria

${successLines}
`
}
