# herdr-buddy verification map

This directory is the maintained source for verifying what a person sees and does in the herdr-buddy panel. Read the index, then use the matching feature file as the recipe. The harness (Launch, Doctor, Evidence, Cleanup) is in [`../SKILL.md`](../SKILL.md).

## Baseline preconditions

- Herdr is open and `herdr-app status` answers. Never open, quit or restart it.
- This checkout is synced with the Launch rsync and `herdr-app check` passes.
- `doctor.mjs` exits 0: layout `buddy-dev`, zoom 1, no errors or overlays, the Buddy block shown, installed copy equal to this checkout.
- `$RUN` and `$TMPSHOT` exist as set up at the start of Launch, and `$ID` holds Doctor's `panel.id`.

## Driving conventions

- Start every recipe from the baseline. Restore what Doctor recorded before moving to the next recipe.
- Treat every command as literal. Use the block id from Doctor, never one copied from an older run.
- Shoot with `herdr-app shot "$TMPSHOT/<step>.png"`, then crop with `panel.mjs` into `$RUN`. Keep the crop and its JSON; full shots never leave `$TMPSHOT`.
- Before every crop, set the panel to the width you pass to `panel.mjs` with `layout.resize`. Never assume the person's width: a crop wider than the panel keeps part of their terminal in `$RUN`.
- No clicks: nothing in this harness can press a button inside the panel.

## Proof and skip reporting

- Pair each action with a crop before and after it.
- Numbers come from `panel.mjs`. Also look at the crop for what numbers cannot show.
- Name the feature and sub-feature ID with every artifact.
- A sub-feature only a click reaches is reported as not verified, with the reason "no click driver (no Accessibility grant)". It is never passed by another route.

## Feature entry contract

Each feature file starts with an H1 title and one paragraph describing the user-visible behavior. It then uses exactly four H2 sections in this order: `Sub-features`, `How to get to it (user POV)`, `Driving it with herdr-app`, `Gotchas`. Keep implementation details out; name only user paths, commands, required state and observable proof.

## Features

- [Docked panel](./panel-dock.md) covers the panel showing the Pose, resizing it across 200–360 px, and hiding and reopening it.
- [Pose motion](./pose-motion.md) covers the 2 px bob loop and the `Bob`/`Stop bob` toggle.
- [Persistence](./persistence.md) covers the stored Buddy: its first write, a hot reload, a layout switch, a restart, the minute tick and care-action writes.

## Not mapped yet

These spec features (`docs/herdr-buddy-SPEC.md` §2) are not built yet. Add a file for each when it lands, and update this list.

- F03 Care actions as the person sees them: click the Buddy to Pet, the message line and the Reactions. The bare Pet, Feed, Play and Sleep/Wake buttons exist, and their writes are in Persistence. All click-driven.
- F04 Needs bars, XP and Level.
- F05 the other three Poses, the Badge and the Reduced motion setting.
- F07 the Agent status line.
- F08 the settings view (rename, toggles, two-step Reset). Click-driven.
- Light and dark themes (T08): no journey yet. `app.theme` sets only one appearance's theme, and changing the shown appearance means editing the person's `settings.json`. Unverified.
