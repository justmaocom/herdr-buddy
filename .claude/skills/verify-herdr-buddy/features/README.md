# herdr-buddy verification map

This directory is the maintained source for verifying what a person sees and does in the herdr-buddy panel. Read the index, then use the matching feature file as the recipe. The harness (Launch, Doctor, Evidence, Cleanup) is in [`../SKILL.md`](../SKILL.md).

## Baseline preconditions

- Herdr is open and `herdr-app status` answers. Never open, quit or restart it.
- This checkout is synced with the Launch rsync and `herdr-app check` passes.
- `doctor.mjs` exits 0: layout `buddy-dev`, zoom 1, no errors or overlays, the Buddy block as the bottom strip and shown, installed copy equal to this checkout.
- `$RUN` and `$TMPSHOT` exist as set up at the start of Launch, and `$ID` holds Doctor's `panel.id`.

## Driving conventions

- Start every recipe from the baseline. Restore what Doctor recorded before moving to the next recipe.
- Treat every command as literal. Use the block id from Doctor, never one copied from an older run.
- Shoot with `herdr-app shot "$TMPSHOT/<step>.png"`, then crop with `panel.mjs` into `$RUN`. Keep the crop and its JSON; full shots never leave `$TMPSHOT`.
- Before every crop, set the strip to the height you pass to `panel.mjs` with `layout.resize`. Never assume the person's height: a crop taller than the strip keeps part of their terminals in `$RUN`.
- No clicks: nothing in this harness can press a button inside the panel.
- The Pose animates and the Buddy roams only while the Herdr window is the active window. A shot of an inactive window shows one frame of the Pose, on one spot. See [Pose motion](./pose-motion.md).

## Proof and skip reporting

- Pair each action with a crop before and after it.
- Numbers come from `panel.mjs`. Also look at the crop for what numbers cannot show.
- Name the feature and sub-feature ID with every artifact.
- A sub-feature only a click reaches is reported as not verified, with the reason "no click driver (no Accessibility grant)". It is never passed by another route.

## Feature entry contract

Each feature file starts with an H1 title and one paragraph describing the user-visible behavior. It then uses exactly four H2 sections in this order: `Sub-features`, `How to get to it (user POV)`, `Driving it with herdr-app`, `Gotchas`. Keep implementation details out; name only user paths, commands, required state and observable proof.

## Features

- [Docked panel](./panel-dock.md) covers the bottom strip showing the Pose, resizing its height, hiding and reopening it, and the ⌘⇧B key.
- [Pose motion](./pose-motion.md) covers the Pose's animation, holding its frame in an inactive window, the sleep Pose, roaming the yard in the walk Pose, picking the Buddy up and dropping it, and Reduced motion.
- [Panel UI](./panel-ui.md) covers what the strip shows in its one row (the yard with the Pose and Badge, stage text, bars, buttons, ⚙), and the care actions with their messages.
- [Persistence](./persistence.md) covers the stored Buddy: its first write, a hot reload, a layout switch, a restart, the minute tick and care-action writes.
- [Settings](./settings.md) covers the settings view behind ⚙: its layout, the Name field and the keyboard, the three toggles with Freeze time's effect on the Needs, the two-step Reset, and keeping the name and settings through a reload. Click-driven.
- [Agent status](./agent-status.md) covers the line under the buttons and the agent Moods for each Agent status of the shown space, following a space switch, a done that turns idle after a look, and Agent sync off. Driven by `agent-status.mjs` in a throwaway space.

## Not mapped yet

Every MVP feature in `docs/herdr-buddy-SPEC.md` §2 has a file. Add a file for each later feature when it lands.

The tall panel of F01, such as a right dock kept from v0.1.0, has no recipe: Doctor fails unless the Buddy block is the bottom strip, and `panel.mjs` crops only that strip. `tests/main.test.mjs` covers the tall shape against a fake host.
