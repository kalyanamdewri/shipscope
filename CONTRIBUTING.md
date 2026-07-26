# Contributing to ShipScope

Thank you for improving ShipScope. Contributions should preserve its central promise: every release recommendation must be reproducible, explainable, and linked to evidence.

## Local workflow

1. Use Node.js 24, matching CI.
2. Install the locked dependency graph with `npm ci`.
3. Create a focused branch from the default branch.
4. Run the application with `npm run dev`.
5. Make the smallest coherent change and include validation appropriate to its risk.
6. Run the repository quality checks before opening a pull request.

```bash
npm run check
```

For decision-engine work, also inspect the coverage result with `npm run test:coverage`.

## Engineering expectations

- Keep decision rules pure and deterministic: equal inputs must produce equal outputs.
- Preserve the baseline when computing scenarios; projections should be explicit and reversible.
- Pair new risk signals or thresholds with fixtures that cover meaningful boundaries.
- Keep evidence close to the recommendation it supports.
- Do not introduce production secrets, personal data, or customer data into fixtures.
- Use semantic HTML and ensure interactive controls work by keyboard.
- Prefer a narrow dependency surface; explain why any new package is needed.
- Update the README or focused docs when behavior, commands, or deployment changes.

## Pull request checklist

- [ ] The change has a clear user or engineering outcome.
- [ ] Decision-model behavior is deterministic and its boundary cases are covered.
- [ ] `npm run check` passes.
- [ ] Relevant coverage and browser checks pass.
- [ ] The main workflow was reviewed at desktop and mobile widths.
- [ ] Keyboard focus and non-color status communication were checked.
- [ ] No credentials, private URLs, or sensitive data were added.
- [ ] Documentation reflects the final behavior.

Include a concise description, screenshots for visual changes, validation commands with results, and any known limitations. Do not report a check as passing unless you ran it against the submitted commit.

## Reporting security issues

Do not place exploit details or secrets in a public issue. Contact the repository owner privately with reproduction steps, impact, and the affected commit. Rotate any exposed credential immediately; removing it from a later commit does not remove it from history.
