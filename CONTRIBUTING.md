# Contributing to Habits

Use Node.js 24 and Yarn Classic 1.22.22. Commit dependency changes with yarn.lock. The browser requires a secure context, including localhost, for the service worker and encrypted backups.

```sh
corepack enable
yarn install --frozen-lockfile
yarn dev
```

## Before opening a pull request

```sh
yarn verify
yarn coverage
yarn playwright install chromium
yarn test:e2e
yarn benchmark
yarn lighthouse
```

- Verify runs lint, unit tests, TypeScript, the production build and the JavaScript budget. Coverage requires 90% each for statements, branches, functions and lines in the configured logic modules.
- Browser tests and benchmarks serve the current **dist** directory. Rebuild after editing. Keep ports 4179 and 4192 available. Playwright uses Chromium and a fixed Asia/Kolkata timezone. The tests include automated axe checks. Also check keyboard navigation, reduced motion, narrow screens and touch input manually.
- Lighthouse uses a local Chrome installation. Set `CHROME_PATH` to a Chrome executable if discovery fails. Run on an idle machine. The three-run audit targets median performance of 95 or higher, accessibility and SEO of 100, LCP below 1.5 seconds and CLS below 0.05. Reports stay in .lighthouseci/report.
- Keep the landing entry, shared imports and Workbox registration below 120 KiB gzipped. Benchmark uses a disposable browser profile with 100 habits and five years of daily history. Record machine, browser and timings when comparing runs. Aim for a check-in under 50 ms. The local timing cannot establish field INP, whose target is under 150 ms.

## Review checklist

Keep changes focused. Describe the user-visible behavior and tests. Include desktop and mobile screenshots for layout changes using sample data. Never attach real backups or passphrases.

Read the [architecture decisions](docs/architecture.md) before changing storage. Test upgrades from populated older versions, verify daily records against the derived year index and exercise export and restore. Check that invalid data leaves the original workspace intact.

For service worker changes, install a production build, reopen offline and record a check-in. Serve a newer build at the same origin, verify the update prompt and confirm the check-in survives activation. For folder sync changes, exercise divergent revisions and verify transfer using two separate profiles.

## Releases

Update the package version and [changelog](CHANGELOG.md) using semantic versioning. Run the checks above and review CI on the exact commit. A maintainer pushing a matching v-prefixed version tag triggers the draft release workflow. It verifies the version, builds and tests the app, and attaches a static web archive. Review the notes and archive before publishing. Mark release candidates as prereleases. Deployment is separate.
