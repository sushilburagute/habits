# Habits

A private, offline-first habit tracker. Set daily targets, check in, and see patterns across weeks and months. No account or backend required.

![Habits landing page with the raised year heatmap](docs/landing.png)

[Mobile preview in light mode](docs/mobile.png)

## Using Habits

The landing page shows a sample year. Choose a habit from the legend, then tap tiles or drag with a mouse to paint days. Select **Reset demo** to restore the original pattern. Keyboard users can move with the arrow keys and paint with Space or Enter. These examples never write to your workspace.

Choose **Start tracking** to open Today. Returning visitors go directly there. Select the habits wordmark to revisit the demo.

| View | What you can do |
| --- | --- |
| Today | Tap a row or swipe right to add one check-in up to the target. Swipe left, select Undo, or press Backspace or Delete on the focused row to subtract one. |
| Week | Inspect the last 84 days. Tap, hover, or use the arrow keys to see a date and count. |
| Overall | Explore January 1 through today. Tile intensity shows progress toward the daily target. |
| Stats | Compare weekly and monthly totals, see the longest streak, and find streaks you can still extend today. |

One check-in keeps a streak going, even for a habit with a higher target. A streak through yesterday remains active until today ends. Weeks start on Monday. New entries use the device’s local calendar date. Existing records retain their saved dates because they contain no time of day.

## Storage and backups

Habits and daily counts live in IndexedDB for this browser profile and site origin. Open tabs on the same origin exchange change notifications via BroadcastChannel when supported. Theme and landing-page preferences use localStorage. There is no automatic device sync.

- **Backup and restore → Export backup** downloads an unencrypted JSON file. Keep it somewhere private, especially before clearing site data or changing browsers.
- **Import backup** validates the file and previews the habit and record counts. **Replace workspace** overwrites local habits and history in a single transaction. It does not merge. Version 1 and compatible unversioned backups are supported.
- **Workspace tools → Seed demo data** adds missing sample habits and their histories. It skips matching names. **Reset workspace** permanently removes all local habits and history after confirmation.

If the dashboard cannot load, check that the browser permits site storage and reload. Avoid clearing site data as a troubleshooting step unless you have a backup.

## Development

Use Node.js 24 and Yarn Classic 1.22.22 with the checked-in Yarn lockfile.

```sh
corepack enable
yarn install --frozen-lockfile
yarn dev
```

Open the URL printed by Vite. Use localhost or HTTPS for the secure browser APIs.

| Command | Purpose |
| --- | --- |
| `yarn verify` | Run lint, tests, TypeScript, and the production build, as in CI |
| `yarn lint` | Check TypeScript and React rules |
| `yarn test` | Run Vitest with fake-indexeddb for storage tests |
| `yarn typecheck` | Check app and tooling types |
| `yarn build` | Type-check and generate the production PWA in `dist/` |
| `yarn preview` | Serve the built app locally |

### Offline smoke test

1. Run `yarn build`, then `yarn preview`. Open the preview in a fresh browser profile.
2. Wait for the service worker to activate. Create a habit and check in.
3. Switch the browser network offline. Reload, verify the count, and try another check-in or Undo.
4. Open Week, Overall, Stats, and the landing page while offline. Restore connectivity before testing updates.

### Code map

- `src/App.tsx` loads the landing page and tracker separately. The service worker precaches both for offline navigation.
- `src/components/landing/` contains the interactive year grid and CSS for its raised tiles.
- `src/db/` owns the IndexedDB schema, transactional writes, calendar math, demo data, and change events.
- `src/hooks/` reads data and computes summaries. History and Stats each load ticks once per refresh.
- `src/utils/backup.ts` handles export, validation, preview, and transactional replacement.
- `vite.config.ts` configures React, Tailwind, the manifest, and production service worker.

[MIT license](LICENSE)
