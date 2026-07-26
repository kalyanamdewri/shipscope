import type { Release, Scenario } from "./types"

export interface ExposureEstimate {
  readonly baselineUnits: number
  readonly projectedUnits: number
  readonly reductionPercent: number
  readonly unit: Release["exposureAssumption"]["unit"]
  readonly rationale: string
}

/**
 * Estimates initial blast radius from the explicit assumptions attached to a fixture.
 * This is a display aid, not part of the release risk score.
 */
export function estimateInitialExposure(
  release: Release,
  scenario: Scenario,
): ExposureEstimate {
  const assumption = release.exposureAssumption
  let projectedUnits = assumption.baselineUnits

  if (scenario.canary && release.safeguardEffects.canary.applicable) {
    projectedUnits *= assumption.canaryFraction
  }

  if (
    scenario.holdWallet &&
    release.safeguardEffects.holdWallet.applicable &&
    assumption.holdWalletExcludedFraction > 0
  ) {
    projectedUnits *= 1 - assumption.holdWalletExcludedFraction
  }

  const roundedUnits = Math.round(projectedUnits)

  return {
    baselineUnits: assumption.baselineUnits,
    projectedUnits: roundedUnits,
    reductionPercent: Math.round(
      (1 - roundedUnits / assumption.baselineUnits) * 100,
    ),
    unit: assumption.unit,
    rationale: assumption.rationale,
  }
}
