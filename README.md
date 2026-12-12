# Habits

A private habit tracker with a paintable year, flexible schedules and local insights. No account required. The app stores check-ins in your browser and can reopen offline after its first successful install.

![Interactive year grid on the Habits landing page](docs/landing.png)

[Mobile landing page](docs/mobile.png) · [Architecture and storage](docs/architecture.md) · [Contributing](CONTRIBUTING.md) · [Roadmap](docs/roadmap.md) · [Changelog](CHANGELOG.md)

## Get started

Choose **Start tracking**. Pick a template or enter a name, set a daily target, and optionally log your first check-in. Give habits the same routine name to group them. The landing page demo never changes your records.

| View | What to do |
| --- | --- |
| Today | Tap or swipe right to check in. Swipe left, use Undo, or press Backspace or Delete to subtract one. Focus hides completed habits. |
| Week | Browse 84 days at a time. Open a square to correct a count or clear a day. Use the arrows to move between dates. |
| Overall | Jump between years, search large collections and switch between flat and raised tiles. Open a habit’s details for consistency and recovery patterns. |
| Stats | Explore monthly recaps, compare weeks, review streaks and save **Year in pixels** as a square or phone wallpaper. |

Use the **…** menu on Today to edit, move within a routine, archive or delete a habit. Restore archived habits from the Archived section. Deleting a habit also deletes its history.

Press **Ctrl+K** or **Cmd+K** for quick actions. The appearance menu offers system, light, dark, AMOLED, compact layout and optional reminders. Set a reminder time in the habit editor and allow notifications on each device. The tracker must be running. Background throttling, sleep, or denied permission can prevent delivery. Notifications can display habit names.

### How streaks work

- A daily or weekday streak advances when you reach the daily target on a scheduled date. Partial check-ins still count toward totals. Today remains open until local midnight.
- A flexible weekly goal counts distinct qualifying days from Monday through Sunday. Its streak counts weeks.
- Vacation dates are inclusive. Scheduled days on vacation are skipped. A week with too few available days to meet its goal is neutral.
- Editing a target or schedule recalculates historical streaks using the new rules. It preserves the logged counts. Older dates stay as originally recorded.

### Backups and device sync

**Backup and restore** shows storage usage where available and the date of the last export request. It cannot confirm that a download was saved. Set a backup reminder for every 7 or 30 days, or turn it off.

1. Export an encrypted file using a passphrase of at least 12 characters. Keep the passphrase separately. There is no password recovery. Plain JSON is also available and exposes all habit data.
2. Import a backup to validate it and preview the counts. Confirm replacement only after saving a copy of any current data you want to keep. Imports replace the workspace.
3. For optional device sync, choose **Sync devices** on a browser with directory access. Select a dedicated shared folder, publish a snapshot and wait for your folder provider to finish transferring it. Open the same folder on the second device with the same passphrase. Repeat manually after changes. Keep all snapshot files. If revisions diverge, review the copies and choose one. There is no automatic merge.

Same-origin tabs receive live updates when BroadcastChannel is available. Clearing site data removes local history. Backups protect exported files only. The browser database itself is unencrypted. Habits never stores the passphrase. The folder provider handles file transfer.

## Run locally

Use Node.js 24 and Yarn Classic 1.22.22. Serve on localhost or HTTPS.

```sh
corepack enable
yarn install --frozen-lockfile
yarn dev
```

`yarn verify` runs lint, unit tests, type-checking, the production build and the JavaScript budget. For browser tests and performance checks, see [Contributing](CONTRIBUTING.md).

[MIT license](LICENSE)
