# Deployment runbook

ShipScope uses GitHub Actions as the single CI/CD control plane and Vercel as the runtime. A deployment should be the result of a successful, traceable workflow—not a second untracked path.

## Delivery contract

| Event | Validation | Deployment |
| --- | --- | --- |
| Trusted pull request from this repository, excluding dependency automation | Install, static checks, tests, production build | Vercel preview after validation passes |
| Pull request from a fork | Install, static checks, tests, production build | None; repository secrets are not exposed |
| Push to `main` | Install, static checks, tests, production build | Vercel production after validation passes |
| Any failed quality gate | Failed run with logs | None |

The workflow has read-only repository permissions. Preview and production jobs depend on the quality job, build with Vercel’s resolved project settings, deploy the prebuilt artifact, and smoke-check the resulting URL.

## One-time Vercel setup

1. Create a Vercel project for this repository without enabling a second automatic Git deployment path.
2. Link the local repository if needed:

   ```bash
   npx vercel@57.0.0 link
   ```

3. Read the linked project identifiers from `.vercel/project.json`.
4. Create a scoped Vercel access token for CI.
5. Add these encrypted GitHub Actions repository secrets:

   | Secret | Value |
   | --- | --- |
   | `VERCEL_TOKEN` | Scoped Vercel access token |
   | `VERCEL_ORG_ID` | `orgId` from the linked project |
   | `VERCEL_PROJECT_ID` | `projectId` from the linked project |

6. Add the non-sensitive GitHub Actions repository variable `NEXT_PUBLIC_SITE_URL` with the canonical production origin. The prebuilt artifact uses it to emit absolute Open Graph and Twitter image URLs.
7. Mirror `NEXT_PUBLIC_SITE_URL` into Vercel’s **Preview** and **Production** environments for builds initiated outside GitHub Actions. Configure other application variables in Vercel when the build does not require GitHub-side access.
8. If the Vercel project is connected to Git, keep native Vercel Git deployment disabled so GitHub Actions remains the only deployer. The repository’s `vercel.json` records that policy.
9. Optionally require reviewer approval on the GitHub `production` environment for an additional release gate.

Never put a secret in `NEXT_PUBLIC_*`; Next.js embeds those values in browser-delivered JavaScript. Do not commit `.vercel/`, tokens, or local environment files.

## Workflow behavior

The CI/CD workflow is defined at `.github/workflows/ci-cd.yml` and is named **CI/CD**. Its quality gate runs on Node.js 24 from the lockfile and remains aligned with the scripts in `package.json`:

```bash
npm ci
npm run lint
npm run typecheck
npm run test:coverage
npm run build
```

Preview deployments are restricted to trusted pull requests whose head repository is the same repository. Forked code and dependency automation do not receive Vercel secrets. Production deployment occurs only for a push to `main` after the same quality gate passes. A manual workflow dispatch runs the quality job but intentionally matches neither deployment condition.

Concurrency cancels superseded preview runs. Production runs are not cancelled mid-deploy, avoiding a newer commit interrupting a release already being published.

## First-deploy verification

After adding the secrets:

1. Open a small pull request in the same repository.
2. Confirm that the quality job passes before the preview job starts.
3. Open the preview URL from the job summary and complete the critical journey: baseline → evidence → scenario → decision brief.
4. Merge to `main` only after review.
5. Confirm the production job targets the merged commit and the smoke check passes.
6. Open the production URL in a private browsing session to ensure it has no dependency on local authentication or cached assets.
7. Verify the canonical metadata, social-image URL, source link, and workflow link before sharing the assessment.

## Verified assessment deployment

- Production: [shipscope-eight.vercel.app](https://shipscope-eight.vercel.app)
- Repository: [github.com/kalyanamdewri/shipscope](https://github.com/kalyanamdewri/shipscope)
- Pipeline evidence: [CI/CD run 30189494765](https://github.com/kalyanamdewri/shipscope/actions/runs/30189494765)

The recorded run installed from the lockfile, passed linting, type-checking, 14 tests with coverage thresholds, and the production build before deploying a prebuilt artifact and smoke-testing its public URL.

## Rollback

Prefer a Git revert followed by the normal production workflow so repository history, checks, and deployed state remain aligned. For an urgent platform rollback, promote the last known-good Vercel deployment, then immediately reconcile `main` with a revert and record why the exception was needed.

## Troubleshooting

- **The workflow cannot find the project:** verify `VERCEL_ORG_ID` and `VERCEL_PROJECT_ID` against the intended Vercel project.
- **Authentication fails:** rotate `VERCEL_TOKEN`, update the GitHub secret, and rerun only after the old token is revoked.
- **A fork has no preview:** this is expected; forked code must not receive deployment secrets.
- **Two deployments appear for one commit:** confirm Vercel Git deployments are disabled and GitHub Actions is the sole deployer.
- **The smoke check fails while deployment succeeds:** inspect the deployment URL and build logs; do not treat the release as healthy until the public endpoint returns successfully.
