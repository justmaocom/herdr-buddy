# Persistence

The Buddy is one stored value per app home: the key `herdr-buddy.state.v1` in `shared.json`. The panel loads it when it starts, writes it back only when it changes, and keeps it through a hot reload, a layout switch and a restart. While the window is visible, a check once a minute writes when a shown Need changes, about every 7 minutes on average while awake (spec §5), and the minute the Buddy falls asleep or wakes.

## Sub-features

- `persist-first-write` an absent or malformed key is written once when the panel starts, as a fresh or repaired Buddy.
- `persist-reload` a hot reload keeps the stored Buddy byte for byte.
- `persist-layout-switch` showing another layout and coming back keeps it.
- `persist-restart` quitting and reopening Herdr keeps it.
- `persist-tick` while the window is visible, the minute check writes once a shown Need changes, and moves `lastUpdatedAt` by whole minutes.
- `persist-actions` an accepted care action writes, a rejected one writes nothing, and two copies build on each other's writes.

## How to get to it (user POV)

- Open the `buddy-dev` layout. The panel loads the Buddy.
- Save a file of the mod (a sync) to hot reload it.
- Switch layouts from the palette (`layout.switch`) and back.
- Quit and reopen Herdr.
- Click Feed, Water, Play or Clean in the strip, or click the cat.

## Driving it with herdr-app

Preconditions:

- The baseline in [`README.md`](./README.md) holds.
- `key() { node -e 'console.log(JSON.stringify(require(process.argv[1])["herdr-buddy.state.v1"]))' "$APP_HOME/shared.json"; }` is defined. Herdr saves `shared.json` in the background, so wait about a second after each step before calling it.

- **First write.** Only possible while the key is absent: a new app home, or the first sync of a build that has persistence. Run `key > "$RUN/key-before.json"` (it prints `undefined`), then the Launch rsync, wait, and `key > "$RUN/key-first.json"`. Expect a fresh Buddy: Mochi, Needs 80, XP 0, awake, no cooldowns, settings `agentSync: true, freezeTime: false, reducedMotion: false`, and `lastUpdatedAt` within a second of the sync.
- **Reload.** Run `key > "$RUN/key-a.json"`. Edit a button label in `mods/herdr-buddy/lib/strings.js` (`Feed` → `Feed!`), run the Launch rsync, then shoot and crop at Doctor's `panel.px`: the edited label proves the reload happened. `key | cmp - "$RUN/key-a.json"` must match. Revert the label with an edit, rsync, and compare again. `doctor.mjs` exits 0.
- **Layout switch.** Run `herdr-app do layout.switch --name main`, then `herdr-app do layout.switch --name buddy-dev`. The key matches the one before, and `doctor.mjs` exits 0.
- **Tick.** With the Buddy awake and the window visible, poll the key every 15 s for up to 25 min. The first change moves `lastUpdatedAt` forward by whole minutes and lowers each Need by its rate per minute, hydration by 1/20, cleanliness by 1/24 and fullness by 1/30. From a fresh Buddy it comes 11 min after its `lastUpdatedAt`, when hydration shows 79: hydration 80 − 11/20 = 79.45, cleanliness 80 − 11/24 ≈ 79.54 and fullness 80 − 11/30 ≈ 79.63.
- **Restart.** The person's call. Save the key, ask them to quit and reopen Herdr, then compare. Never quit the app yourself.
- **Actions.** Not drivable: they need clicks. Report `persist-actions` as not verified with the reason "no click driver (no Accessibility grant)". You may give the person a click script and read the key after each of their clicks.

## Gotchas

- Compare the key, never the mtime of `shared.json`: other mods write that file all the time.
- An unchanged key after a reload proves nothing unless the reload happened. Make it visible with the label edit.
- Revert a test edit with an edit, never `git checkout`, which also drops uncommitted work.
- A malformed value cannot be set from outside: no command sets a shared key, and editing `shared.json` under a running app is lost. `tests/main.test.mjs` covers it.
- `herdr-app check` runs on an empty shared state in memory and never touches `shared.json`. An unchanged file therefore does not show that a check writes nothing; only `tests/main.test.mjs` does.
- A tick between two reads moves `lastUpdatedAt` and the Needs. That is not a reset, which shows Mochi, XP 0 and `lastUpdatedAt` near now.
- The Buddy's place in the yard is not stored, and roaming writes nothing. A reload puts an awake Buddy back on spot 0 and a sleeping one on its bed, which is not a lost state.
- This is the person's real Buddy. Read it; never write or reset it.
