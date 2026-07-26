import { expect, test } from "vitest"

import {
  defaultScenario,
  evaluateRelease,
  generateDecisionBrief,
  guardedScenario,
  releases,
} from "./index"

test("decision brief is deterministic and contains auditable score inputs", () => {
  const checkout = releases.find((release) => release.id === "checkout-2-14-0")
  if (!checkout) throw new Error("Missing Checkout fixture")
  const evaluation = evaluateRelease(checkout, guardedScenario)

  const first = generateDecisionBrief(checkout, guardedScenario, evaluation)
  const second = generateDecisionBrief(checkout, guardedScenario, evaluation)

  expect(first).toBe(second)
  expect(first).toMatch(/^# Release decision: Checkout v2\.14\.0/m)
  expect(first).toMatch(/\| Status \| \*\*READY\*\* \|/)
  expect(first).toMatch(/\| Risk score \| \*\*28\/100\*\* \(moderate exposure\) \|/)
  expect(first).toMatch(/\| Scenario safeguards \| −40 \|/)
  expect(first).toMatch(/\| 10% canary \| Enabled \| −16 \|/)
  expect(first).toMatch(/## Blocking gates\n\n- None\./)
  expect(first).toMatch(/commit 8d31c7e/)
})

test("decision brief includes hard blockers and their exit criteria", () => {
  const billing = releases.find((release) => release.id === "billing-db-3-2-0")
  if (!billing) throw new Error("Missing Billing DB fixture")
  const evaluation = evaluateRelease(billing, defaultScenario)
  const brief = generateDecisionBrief(billing, defaultScenario, evaluation)

  expect(brief).toMatch(/\*\*BLOCKED\*\*/)
  expect(brief).toMatch(/Deploy a backwards-compatible invoice worker/)
  expect(brief).toMatch(/A worker that reads both schema versions is at 100%/)
  expect(brief).toMatch(/Prove partial-backfill rollback/)
})

test("decision brief rejects an evaluation for a different scenario", () => {
  const checkout = releases.find((release) => release.id === "checkout-2-14-0")
  if (!checkout) throw new Error("Missing Checkout fixture")
  const baselineEvaluation = evaluateRelease(checkout, defaultScenario)

  expect(() =>
    generateDecisionBrief(checkout, guardedScenario, baselineEvaluation),
  ).toThrow(/must match the supplied release and scenario/)
})
