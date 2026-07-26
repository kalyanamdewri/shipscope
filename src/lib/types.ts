export type ReleaseStatus = "ready" | "conditional" | "blocked"

export type RiskExposure = "low" | "moderate" | "high" | "critical"

export type SignalKind = "risk" | "credit"

export type SignalCategory =
  | "change"
  | "customer"
  | "data"
  | "operations"
  | "performance"
  | "quality"
  | "reliability"

export type SafeguardId = "canary" | "holdWallet" | "observation"

export type ChangeType =
  | "application"
  | "database"
  | "infrastructure"
  | "search"

export interface Signal {
  readonly id: string
  readonly label: string
  readonly category: SignalCategory
  readonly kind: SignalKind
  /** Absolute risk points. The signal kind determines whether they are added or removed. */
  readonly points: number
  readonly evidence: string
  readonly source: string
  readonly observedAt: string
}

export interface ReleaseMetric {
  readonly id: string
  readonly label: string
  readonly value: string
  readonly target: string
  readonly state: "healthy" | "watch" | "failed"
}

export interface ReleaseBlocker {
  readonly id: string
  readonly title: string
  readonly detail: string
  readonly owner: string
  readonly exitCriteria: string
}

export interface SafeguardEffect {
  readonly id: SafeguardId
  readonly label: string
  readonly description: string
  /** Risk points removed when the safeguard is selected and applicable. */
  readonly credit: number
  readonly applicable: boolean
  readonly operatingPlan: string
}

export interface ReleaseExposureAssumption {
  readonly baselineUnits: number
  readonly unit: "sessions" | "rows"
  /** Fraction of baseline units exposed when the canary is enabled. */
  readonly canaryFraction: number
  /** Fraction of baseline units removed when wallet traffic is held. */
  readonly holdWalletExcludedFraction: number
  readonly rationale: string
}

export interface Release {
  readonly id: string
  readonly name: string
  readonly version: string
  readonly service: string
  readonly summary: string
  readonly owner: string
  readonly team: string
  readonly changeType: ChangeType
  readonly environment: "production"
  readonly targetWindow: string
  readonly commit: string
  readonly changeTicket: string
  /** Starting score before release-specific evidence and scenario safeguards. */
  readonly baselineRisk: number
  readonly customerImpact: string
  readonly exposureAssumption: ReleaseExposureAssumption
  readonly signals: readonly Signal[]
  readonly metrics: readonly ReleaseMetric[]
  readonly blockers: readonly ReleaseBlocker[]
  readonly safeguardEffects: Readonly<Record<SafeguardId, SafeguardEffect>>
  readonly successCriteria: readonly string[]
  readonly rolloutPlan: string
  readonly rollbackPlan: string
}

export interface Scenario {
  readonly id: string
  readonly label: string
  readonly description: string
  readonly canary: boolean
  readonly holdWallet: boolean
  readonly observation: boolean
}

export interface RiskContribution {
  readonly id: string
  readonly source: "baseline" | "signal" | "safeguard"
  readonly label: string
  readonly kind: "baseline" | SignalKind
  /** Absolute point value for display. */
  readonly points: number
  /** Signed value used by the score: risk is positive and credit is negative. */
  readonly delta: number
  readonly rationale: string
  readonly applied: boolean
  readonly applicable: boolean
}

export interface EvaluationCalculation {
  readonly baselineRisk: number
  readonly signalDelta: number
  readonly safeguardDelta: number
  readonly unclampedScore: number
}

export interface Evaluation {
  readonly releaseId: string
  readonly scenarioId: string
  readonly score: number
  /** Inverse of the risk score, expressed from 0 to 100. */
  readonly readiness: number
  readonly status: ReleaseStatus
  readonly exposure: RiskExposure
  readonly contributions: readonly RiskContribution[]
  readonly signalContributions: readonly RiskContribution[]
  /** Contains all available safeguards, including unselected and non-applicable ones. */
  readonly safeguardCredits: readonly RiskContribution[]
  readonly activeSafeguards: readonly SafeguardId[]
  readonly unresolvedBlockers: readonly ReleaseBlocker[]
  readonly calculation: EvaluationCalculation
  readonly recommendation: string
}
