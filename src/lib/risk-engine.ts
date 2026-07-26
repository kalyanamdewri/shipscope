import type {
  Evaluation,
  Release,
  ReleaseStatus,
  RiskContribution,
  RiskExposure,
  SafeguardId,
  Scenario,
} from "./types"

export const riskPolicy = {
  status: {
    readyMax: 35,
    conditionalMax: 69,
  },
  exposure: {
    lowMax: 25,
    moderateMax: 50,
    highMax: 75,
  },
} as const

const safeguardIds: readonly SafeguardId[] = [
  "canary",
  "holdWallet",
  "observation",
]

function clampScore(value: number): number {
  return Math.min(100, Math.max(0, Math.round(value)))
}

function getExposure(score: number): RiskExposure {
  if (score <= riskPolicy.exposure.lowMax) return "low"
  if (score <= riskPolicy.exposure.moderateMax) return "moderate"
  if (score <= riskPolicy.exposure.highMax) return "high"
  return "critical"
}

function getStatus(score: number, release: Release): ReleaseStatus {
  if (release.blockers.length > 0) return "blocked"
  if (score <= riskPolicy.status.readyMax) return "ready"
  if (score <= riskPolicy.status.conditionalMax) return "conditional"
  return "blocked"
}

function buildRecommendation(
  release: Release,
  status: ReleaseStatus,
  activeSafeguards: readonly SafeguardId[],
): string {
  const releaseName = `${release.name} ${release.version}`

  if (release.blockers.length > 0) {
    const blockerNames = release.blockers.map((blocker) => blocker.title).join("; ")
    return `Hold ${releaseName}. Resolve ${blockerNames} before deployment; scenario safeguards do not override failed release gates.`
  }

  if (status === "blocked") {
    return `Hold ${releaseName}. Reduce modeled risk below ${riskPolicy.status.conditionalMax + 1} before requesting approval.`
  }

  if (status === "conditional") {
    return `Conditionally approve ${releaseName} only with an explicit rollout owner, verified rollback authority, and monitored guardrails.`
  }

  if (activeSafeguards.length > 0) {
    const labels = activeSafeguards
      .map((id) => release.safeguardEffects[id].label.toLowerCase())
      .join(", ")
    return `Approve ${releaseName} for a guarded rollout with ${labels}; stop immediately if a success criterion is breached.`
  }

  return `Approve ${releaseName} for the planned rollout with standard on-call monitoring and rollback authority.`
}

/**
 * Evaluates a release without I/O, clocks, randomness, or browser APIs.
 * Positive signal deltas add risk; credits and enabled safeguards remove it.
 */
export function evaluateRelease(release: Release, scenario: Scenario): Evaluation {
  const baseline: RiskContribution = {
    id: `${release.id}-baseline`,
    source: "baseline",
    label: "Service baseline",
    kind: "baseline",
    points: release.baselineRisk,
    delta: release.baselineRisk,
    rationale: "Starting exposure for this change class before release-specific evidence.",
    applied: true,
    applicable: true,
  }

  const signalContributions: RiskContribution[] = release.signals.map((signal) => ({
    id: signal.id,
    source: "signal",
    label: signal.label,
    kind: signal.kind,
    points: signal.points,
    delta: signal.kind === "risk" ? signal.points : -signal.points,
    rationale: signal.evidence,
    applied: true,
    applicable: true,
  }))

  const safeguardCredits: RiskContribution[] = safeguardIds.map((id) => {
    const effect = release.safeguardEffects[id]
    const selected = scenario[id]
    const applied = selected && effect.applicable

    return {
      id: `safeguard-${id}`,
      source: "safeguard",
      label: effect.label,
      kind: "credit",
      points: effect.credit,
      delta: applied ? -effect.credit : 0,
      rationale: effect.description,
      applied,
      applicable: effect.applicable,
    }
  })

  const signalDelta = signalContributions.reduce(
    (total, contribution) => total + contribution.delta,
    0,
  )
  const safeguardDelta = safeguardCredits.reduce(
    (total, contribution) => total + contribution.delta,
    0,
  )
  const unclampedScore = release.baselineRisk + signalDelta + safeguardDelta
  const score = clampScore(unclampedScore)
  const status = getStatus(score, release)
  const activeSafeguards = safeguardIds.filter(
    (id) => scenario[id] && release.safeguardEffects[id].applicable,
  )

  return {
    releaseId: release.id,
    scenarioId: scenario.id,
    score,
    readiness: 100 - score,
    status,
    exposure: getExposure(score),
    contributions: [baseline, ...signalContributions, ...safeguardCredits],
    signalContributions,
    safeguardCredits,
    activeSafeguards,
    unresolvedBlockers: [...release.blockers],
    calculation: {
      baselineRisk: release.baselineRisk,
      signalDelta,
      safeguardDelta,
      unclampedScore,
    },
    recommendation: buildRecommendation(release, status, activeSafeguards),
  }
}
