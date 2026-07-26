import { describe, expect, it } from "vitest"

import { estimateInitialExposure } from "./exposure"
import { defaultScenario, guardedScenario, releases } from "./releases"

describe("estimateInitialExposure", () => {
  const checkout = releases.find((release) => release.id === "checkout-2-14-0")!
  const billing = releases.find((release) => release.id === "billing-db-3-2-0")!

  it("preserves the explicit baseline when safeguards are off", () => {
    expect(estimateInitialExposure(checkout, defaultScenario)).toMatchObject({
      baselineUnits: 4800,
      projectedUnits: 4800,
      reductionPercent: 0,
      unit: "sessions",
    })
  })

  it("applies the stated canary and wallet cohort assumptions", () => {
    expect(estimateInitialExposure(checkout, guardedScenario)).toMatchObject({
      projectedUnits: 413,
      reductionPercent: 91,
    })
  })

  it("does not invent a wallet row share for the database fixture", () => {
    expect(estimateInitialExposure(billing, guardedScenario)).toMatchObject({
      projectedUnits: 18600000,
      reductionPercent: 90,
      unit: "rows",
    })
  })
})
