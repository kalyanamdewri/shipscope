import { expect, test } from "vitest"

import {
  defaultScenario,
  evaluateRelease,
  guardedScenario,
  releases,
} from "./index"
import type { Release, Scenario } from "./types"

function releaseById(id: string): Release {
  const release = releases.find((candidate) => candidate.id === id)
  if (!release) throw new Error(`Missing fixture ${id}`)
  return release
}

test("Checkout current plan is transparently conditional at 68", () => {
  const evaluation = evaluateRelease(
    releaseById("checkout-2-14-0"),
    defaultScenario,
  )

  expect(evaluation.score).toBe(68)
  expect(evaluation.readiness).toBe(32)
  expect(evaluation.status).toBe("conditional")
  expect(evaluation.exposure).toBe("high")
  expect(evaluation.calculation).toEqual({
    baselineRisk: 40,
    signalDelta: 28,
    safeguardDelta: 0,
    unclampedScore: 68,
  })
  expect(evaluation.activeSafeguards).toEqual([])
})

test("Checkout guarded rollout lowers risk to 28 and becomes ready", () => {
  const evaluation = evaluateRelease(
    releaseById("checkout-2-14-0"),
    guardedScenario,
  )

  expect(evaluation.score).toBe(28)
  expect(evaluation.readiness).toBe(72)
  expect(evaluation.status).toBe("ready")
  expect(evaluation.exposure).toBe("moderate")
  expect(evaluation.calculation.safeguardDelta).toBe(-40)
  expect(evaluation.activeSafeguards).toEqual([
    "canary",
    "holdWallet",
    "observation",
  ])
  expect(
    evaluation.safeguardCredits.map(({ label, delta, applied }) => ({
      label,
      delta,
      applied,
    })),
  ).toEqual([
      { label: "10% canary", delta: -16, applied: true },
      { label: "Hold wallet traffic", delta: -14, applied: true },
      { label: "30-minute observation", delta: -10, applied: true },
  ])
})

test("Search is ready and ignores the non-applicable wallet safeguard", () => {
  const release = releaseById("search-5-8-1")
  const baseline = evaluateRelease(release, defaultScenario)
  const guarded = evaluateRelease(release, guardedScenario)
  const wallet = guarded.safeguardCredits.find(
    (contribution) => contribution.id === "safeguard-holdWallet",
  )

  expect(baseline.score).toBe(24)
  expect(baseline.status).toBe("ready")
  expect(baseline.exposure).toBe("low")
  expect(guarded.score).toBe(9)
  expect(guarded.activeSafeguards).toEqual(["canary", "observation"])
  expect(wallet).toEqual({
    id: "safeguard-holdWallet",
    source: "safeguard",
    label: "Hold wallet traffic",
    kind: "credit",
    points: 0,
    delta: 0,
    rationale: "Wallet isolation does not affect the search request path.",
    applied: false,
    applicable: false,
  })
})

test("Billing DB remains blocked even when safeguards reduce its score", () => {
  const release = releaseById("billing-db-3-2-0")
  const baseline = evaluateRelease(release, defaultScenario)
  const guarded = evaluateRelease(release, guardedScenario)

  expect(baseline.score).toBe(84)
  expect(baseline.status).toBe("blocked")
  expect(baseline.exposure).toBe("critical")
  expect(guarded.score).toBe(57)
  expect(guarded.status).toBe("blocked")
  expect(guarded.unresolvedBlockers).toHaveLength(2)
  expect(guarded.recommendation).toMatch(/safeguards do not override/i)
})

test("all applied contribution deltas reconcile to the unclamped score", () => {
  for (const release of releases) {
    for (const scenario of [defaultScenario, guardedScenario]) {
      const evaluation = evaluateRelease(release, scenario)
      const contributionTotal = evaluation.contributions.reduce(
        (total, contribution) => total + contribution.delta,
        0,
      )

      expect(contributionTotal).toBe(evaluation.calculation.unclampedScore)
      expect(evaluation.readiness).toBe(100 - evaluation.score)
    }
  }
})

test("status boundaries are inclusive and deterministic", () => {
  const fixture = releaseById("search-5-8-1")
  const scenario: Scenario = { ...defaultScenario, id: "threshold-test" }
  const score = (baselineRisk: number) =>
    evaluateRelease(
      {
        ...fixture,
        id: `threshold-${baselineRisk}`,
        baselineRisk,
        signals: [],
        blockers: [],
      },
      scenario,
    ).status

  expect(score(35)).toBe("ready")
  expect(score(36)).toBe("conditional")
  expect(score(69)).toBe("conditional")
  expect(score(70)).toBe("blocked")
})

test("evaluation does not mutate release or scenario inputs", () => {
  const release = releaseById("checkout-2-14-0")
  const releaseBefore = JSON.stringify(release)
  const scenarioBefore = JSON.stringify(guardedScenario)

  evaluateRelease(release, guardedScenario)

  expect(JSON.stringify(release)).toBe(releaseBefore)
  expect(JSON.stringify(guardedScenario)).toBe(scenarioBefore)
})

test("fixture and nested signal IDs are unique", () => {
  expect(new Set(releases.map((release) => release.id)).size).toBe(releases.length)

  const signalIds = releases.flatMap((release) =>
    release.signals.map((signal) => signal.id),
  )
  expect(new Set(signalIds).size).toBe(signalIds.length)
})
