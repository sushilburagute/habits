# Architecture

```mermaid
flowchart TD
  A[Hash route] --> B[Landing or tracker]
  B --> C[Today, History, Stats]
  C --> D[React query hooks]
  C --> E[Validated commands]
  E --> F[(IndexedDB)]
  F --> D
  E --> G[Events and BroadcastChannel]
  G --> D
  F <--> H[Validated snapshots]
  H <--> I[Local file or encrypted sync folder]
  J[Service worker] --> B
```

## ADR 1 · Keep the workspace local

The browser profile and origin define the workspace. No account, analytics SDK or hosted database is required. Hash navigation keeps each view reloadable on static hosts. Local preferences and reminder receipts use localStorage. BroadcastChannel sends invalidation events. It does not replicate data to another device.

## ADR 2 · Keep daily facts and index the year

The v2 migration preserves daily counts and the existing timezone. Optional schedule fields leave older habits daily and active. The migration removes a redundant index and builds a compact **years** store from **ticks**. Each derived record holds one habit and year. The daily compound primary key stays authoritative for edits and exports.

Today reads at most the current week. History reads the needed years and filters to its date window. Stats expands compact year records and reuses unchanged habit reports. A single-day update reads one primary key. Bulk events refresh the selection. Habit deletion, seed, reset, import and check-ins maintain both representations in the same IndexedDB transaction.

If another tab blocks an upgrade, close older tabs and reload. Do not clear browser data to fix a migration. Test migrations with populated fixtures and compare the derived year records against the original daily facts.

## ADR 3 · Preserve user control over file transfer

Version 2 exports include schedules, routines, vacation dates and archives. Import also accepts compatible unversioned and v1 JSON. Validation checks counts, dates, colors, identifiers and referential integrity. A second check inside the write transaction prevents replacing edits made since preview.

The encrypted envelope uses Web Crypto with PBKDF2-SHA-256, 600,000 iterations, a random 16-byte salt, and AES-256-GCM with a random 12-byte IV. Passwords are entered on demand. Folder sync names immutable encrypted snapshots by SHA-256 digest and authenticates their parent references. Sibling revisions require manual resolution. The app has no way to guarantee when another provider has finished copying a folder. Snapshot history consumes disk space.

## ADR 4 · Split expensive views and cache the shell

The landing page renders without the tracker’s menus or charting code. Week, Overall, Stats and folder sync are loaded on demand. Workbox precaches built assets so the routes are available offline. The app prompts before applying an update. Service worker caches contain application resources. IndexedDB holds user records separately.

## Code map

| Area | Responsibility |
| --- | --- |
| `src/db` | Schema, migrations, validation, schedule rules and transactional writes |
| `src/hooks` | Query subscriptions, local midnight refresh and incremental tick reads |
| `src/features` | Today planning, insight calculations, artwork, command palette, reminders and updates |
| `src/components` | Screen composition, menus, dialogs, landing grid and shared UI |
| `src/utils/backup*` | Import, export, cryptography, status and folder revisions |
