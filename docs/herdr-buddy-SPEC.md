# Herdr Buddy — Development Specification

- Status: Accepted design, before M0 (grilled 2026-11-27)
- Version: v0.1.0
- Repository / Mod ID: `herdr-buddy`
- Tagline: Your little coding companion.
- Target: Herdr App Desktop, developed against 0.1.18; JavaScript ES modules, GPUI Kit / GPUI Base
- License: MIT; all art is original to this repo
- Terms: as defined in [`GLOSSARY.md`](../GLOSSARY.md). Decisions: [`docs/adr/`](adr/)

## 1. Product goal

An interactive Buddy (a virtual cat) inside Herdr App. People care for it, it grows through that care, and it reacts to the Agent status of the shown space. It is local-first, offline-capable and non-blocking. The Buddy only watches coding agents: it never sends commands or prompts to terminals.

v0.1.0 is published to herdr.dev/mods.

## 2. MVP scope

| ID | Priority | Requirement |
|---|---|---|
| F01 | P0 | Docked right panel, default width 240 logical px; resize and hide/reopen through Herdr layout controls. |
| F02 | P0 | One Buddy per app home: an original SVG pixel-art cat named Mochi by default. |
| F03 | P0 | Care actions Pet, Feed, Play and Sleep/Wake; clicking the Buddy is Pet. Immediate Reaction. |
| F04 | P0 | Needs (fullness, happiness, energy), XP and derived Level. |
| F05 | P0 | Four Poses plus a Badge; one native bob loop; Reduced motion setting. |
| F06 | P0 | Local persistence through restart, hot reload and layout switches. |
| F07 | P0 | Optional Agent status of the shown space, read only. |
| F08 | P0 | In-panel settings: rename, agent sync, Freeze time, reduced motion, two-step reset. |
| F09 | v0.2+ | Compact panel and a draggable in-app floating window sharing the same Buddy. |
| F10 | v0.2+ | Level-up celebration animation, zh-TW, more species, cosmetics, achievements. |
| F11 | Later | OS-level desktop overlay, cross-device sync; needs a separate feasibility review. |

The MVP has no server, LLM API, account, inventory or currency, and no pet death. It sends no notifications outside the panel and runs no background helper process. The UI is English only, with all strings in `strings.js`.

## 3. Herdr integration and constraints

These were verified against the installed Herdr 0.1.18 (`~/.config/herdr-app/AGENTS.md`, `herdr.d.ts`, `gpui-kit.d.ts`) on 2026-11-27. Installed definitions win if a later host differs. Never edit generated files or shipped mods/layouts.

- **View:** a native `View` subclass in `main.js` with `init(props, cx)`, `render(cx)` and optional `close(cx)`. Imports come only from `gpui-kit`, `gpui-base` and `herdr`. No DOM, CSS or Node runtime. No `setTimeout` or `setInterval`; use `cx.timer.every` and `cx.timer.after`. Never keep a `cx`; each callback gets its own.
- **Colors and art:** `theme()` for every UI color. `image("mods/herdr-buddy/assets/<pose>.svg")` for the Buddy; `image()` takes SVG and PNG. Pixel art is SVG `<rect>` grids with `shape-rendering="crispEdges"`. The host rasterizes an SVG near its intrinsic `width` and `height`, then resamples that bitmap to the drawn size. A Pose therefore keeps `viewBox="0 0 20 20"` but sets `width` and `height` to 320, at least its largest drawn size. At 20 the cat blurred into 5 px ramps; at 320 it stays sharp at 200, 240 and 360 px panels (M0). A missing image path draws an empty box of its size, with no error and no crash, so there is no fallback code. No scaling option for PNG exists. `scripts/art.mjs` generates every Pose and Badge from ASCII grids; edit the grids and rerun it, never the SVGs.

  A Badge is a one-color 9×9 SVG mask at `assets/badge/<badge>.svg`, named by the `badge` value of `deriveMood`. It is drawn with `svg()` and tinted from `theme()`, which keeps it readable in light and dark. Unlike `image()`, `svg()` rasterizes at the drawn size, so a Badge is drawn at a multiple of 9 px (27 or 36). Measured 2026-11-30 on Herdr 0.1.18 at 1×: 0% blended pixels at 27 and 36 px, 16–23% at 32 px. Text glyphs were rejected: they cover only 4 of the 10 Badges, render anti-aliased in the person's `ui_font`, and clash with the pixel art.
- **Motion:** native only. `.loop()` animates `opacity`, `width`, `height`, `left` or `top`; `.frames()` cycles text only; `.spin()` turns an SVG. There is no image sprite-sheet API, and no JS animation loop is allowed.
- **Agent status:** `spaces().find((s) => s.active)?.status`. Herdr already ranks blocked > done > working > idle; `null` means none. No `agents()` aggregation, no polling, no terminal content.
- **Storage:** one Buddy per app home under `shared("herdr-buddy.state.v1")` ([ADR 0002](adr/0002-version-in-storage-key.md)). `setShared` re-renders every mod in the window, so writes stay rare ([ADR 0001](adr/0001-time-by-derivation-rare-writes.md)). Other mods can read shared data, so store nothing sensitive. Read the latest value right before each mutation, never a cached snapshot. Never write in `render`. Never write while `checking()` is true. Two separate app processes are not a supported sync case: the host is last-write-wins.
- **Lifetime:** a copy stays alive while its block is in the layout, shown or not, and its timers keep running. The minute timer therefore returns early unless `window()?.visible`; `window()` is null during `herdr-app check`.
- **Placement:** `mod.json` is `{"place":"right","size":240}`. The first time Herdr sees the folder, it docks one copy into the shown layout; after that, the layout decides. In a personal layout (`buddy-dev`, cloned from `main`), the dock is written into that layout's own file as the last child of the root row: full window height, right of the work column. `seen.json` records the folder name. A dock into a shipped layout is untested. Users reopen it through the layout's own hide/show controls. Never add duplicate docks or key bindings.
- **Development:** before the mod folder first appears under `mods/`, run `herdr-app do layout.clone '{"name":"main","as":"buddy-dev"}'` so the first dock lands in a personal layout. A symlinked mod folder docks but never hot-reloads: Herdr does not see saves made through the link (M0). Develop in the repo and copy it over after each save:

  ```sh
  rsync -a --delete --exclude jsconfig.json --exclude '*.d.ts' mods/herdr-buddy/ "${HERDR_APP_HOME:-$HOME/.config/herdr-app}/mods/herdr-buddy/"
  ```

  Each sync reloads `main.js` and the assets in place. Herdr writes `jsconfig.json` and `gpui-kit.d.ts` into a mod folder, including the repo's folder when `herdr-app check` runs on it. `.gitignore` covers both.

## 4. UX

The panel shows, top to bottom:

1. A header with "Herdr Buddy" and ⚙.
2. The stage: Pose with Badge, name, Mood text, Level, and a message line.
3. Three labeled bars with numbers (Fullness, Happiness, Energy) and an XP line ("Lv 3 · 240 XP").
4. Four buttons: Pet, Feed, Play, and Sleep/Wake (one toggle).
5. An Agent status line, shown only when agent sync is on, even while the Buddy is asleep.

Behavior:

- **Buttons:** always enabled. A rejected action shows its reason on the message line for 2 s, e.g. "Mochi is asleep", "Mochi is full", "Mochi is too tired", "Ready in 12s".
- **Messages:** an accepted action shows its Reaction on the same line. Crossing a level shows "Level N!" there; v0.1 adds no celebration Pose.
- **Settings:** ⚙ swaps the panel body for a settings view: a name field (`InputState`), toggles for agent sync, Freeze time and reduced motion, and Reset. Reset turns into "Confirm reset / Cancel" and acts only on Confirm. No overlay is used.
- **Input:** no focus stealing and no sound. Only the name field takes the keyboard, and only when clicked.
- **Layout and theme:** fit 200–360 px wide; narrower panels stack the buttons and scroll. Follow light and dark through `theme()`. Every state also has a text label, never color alone.

## 5. Game model

**Defaults:** fullness = happiness = energy = 80, xp = 0, awake. Needs are stored fractionally, clamped to 0–100 and shown rounded. XP is a nonnegative integer that never decreases. Level = 1 + floor(xp / 100). There is no death, no permanent loss and no stat that only drops.

| Care action | Effect | Conditions | Cooldown | Reaction |
|---|---|---|---|---|
| Pet | happiness +5; XP +2 only if the shown (rounded) happiness was < 100 | awake | 5 s | ♥ |
| Feed | fullness +20, XP +3 | awake; fullness ≤ 95 | 30 s | eating |
| Play | happiness +15, energy −10, XP +5 | awake; energy ≥ 10 | 60 s | playing |
| Sleep | asleep | awake | — | (Asleep Mood) |
| Wake | awake | asleep | — | none |

Rules for care actions:

- A rejected action changes nothing, grants no XP and starts no cooldown.
- Cooldowns are per action and persisted as `lastActionAt`.
- An accepted action first advances time to now, then validates, applies its effect, sets `lastUpdatedAt = now` (dropping any partial minute) and writes.
- A Reaction lasts 2 s through `cx.timer.after`. It belongs to the view, not the shared state; a new Reaction cancels the previous timer.

**Time** ([ADR 0001](adr/0001-time-by-derivation-rare-writes.md)) changes the Needs per whole elapsed minute:

| Need | Change per minute |
|---|---|
| Fullness | −1/30 |
| Happiness | −1/45 |
| Energy, awake | −1/60 |
| Energy, asleep | +1/2 |

Fullness and happiness keep dropping while asleep. Sleep lasts until Wake, even at full energy.

- **Display:** shown Needs = `advanceTime(stored, now)`, and elapsed = clamp(now − `lastUpdatedAt`, 0, 8 h).
- **Minute timer:** once a minute, only while `window()?.visible`, read the latest state and advance it.
  - If a rounded Need changed, write. When the elapsed time was capped, set `lastUpdatedAt = now` so the excess is discarded. Otherwise move `lastUpdatedAt` forward by the whole minutes applied, which keeps the partial minute.
  - If `now < lastUpdatedAt` (the clock went back), write with `lastUpdatedAt = now`.
  - Otherwise do nothing.
- **Write rate:** while visible and awake, this writes about every 20–30 min. While asleep it writes every 2 min until energy is full.
- **Why the cap only hits Away time:** while visible, `lastUpdatedAt` never falls more than an hour behind, unless every Need is pinned at a bound and time changes nothing anyway. A stale `lastUpdatedAt` therefore only builds up during Away time, which is how only 8 h of it counts.
- **Freeze time:** nothing changes with time. Toggling it advances with the old setting, then sets `lastUpdatedAt = now`, so frozen time is never backfilled.
- **Clock rollback:** elapsed below 0 counts as 0. A `lastActionAt` in the future counts as no cooldown.

The resulting rhythm, assuming 8 h a day in view and 16 h away (capped at 8), is −32 fullness, −21 happiness and −16 energy per day. Starting from 80, the Buddy turns Hungry after about 1.9 days unfed, Sad after about 2.8 days and Tired after about 3.75 days (sooner with Play). Expected care is 1–2 feeds a day; tune after living with it.

**Mood**, highest first; derived on read, never stored:

| Mood | When | Pose | Badge |
|---|---|---|---|
| Asleep | asleep | sleep | sleep (Zz) |
| Reacting | a Reaction is showing | happy | pet (heart), feed (fish) or play (ball of yarn) |
| Hungry | fullness ≤ 20 | sad | fullness (fish bone) |
| Tired | energy ≤ 20 | sad | energy (low battery) |
| Sad | happiness ≤ 20 | sad | happiness (broken heart) |
| Curious | agent sync on, status blocked | idle | blocked (?) |
| Celebrating | agent sync on, status done | happy | done (✓) |
| Busy | agent sync on, status working | idle | working (gear) |
| Content | otherwise | idle | none |

Each Badge cell gives the `badge` value, which is also the file name, and then the drawing in parentheses. **Motion:** every Pose bobs 2 px with `.loop("top", …)`, slower while Asleep. Reduced motion turns the loop off. Nothing else moves.

## 6. Agent status

Use live metadata only: `spaces().find((s) => s.active)?.status ?? "none"`.

- `done` means an agent finished while nobody was looking, and it turns `idle` once someone looks. Celebrating therefore lasts exactly as long as the space reports `done`; no event detection is needed and nothing repeats.
  Measured on 2026-11-30 with Herdr 0.1.18: while nobody shows its tab, an agent whose program reports `idle` after `blocked` or `done` reads `done`. Showing that tab turns it `idle`.
- Agent activity grants no XP.
- With agent sync off, the Buddy ignores agents entirely: no agent Moods and no status line.
- Never call `hc`, `exec` or the network, write to a terminal or read prompts.

## 7. State schema

```ts
// shared("herdr-buddy.state.v1")
interface BuddyState {
  buddy: {
    name: string;
    fullness: number;   // 0–100, fractional
    happiness: number;  // 0–100, fractional
    energy: number;     // 0–100, fractional
    xp: number;         // nonnegative integer
    sleeping: boolean;
    lastUpdatedAt: number; // time anchor
    lastActionAt: Partial<Record<'pet' | 'feed' | 'play', number>>;
  };
  settings: {
    agentSync: boolean;     // default true
    freezeTime: boolean;    // default false
    reducedMotion: boolean; // default false
  };
}
```

All timestamps are Unix ms.

- **Name:** trimmed, 1–24 Unicode code points, no control characters. An invalid rename is rejected with a message.
- **Normalizing a stored value**, field by field:
  - a missing or mistyped field gets its default;
  - a non-finite number gets its default;
  - a Need is clamped to 0–100;
  - xp is floored and clamped to ≥ 0;
  - a value that isn't an object becomes a fresh Buddy.
- **No recovery screen and no migration code in v0.1.** In `init`, unless `checking()`, write the normalized state if it differs from what was stored. This includes a brand-new Buddy, which otherwise would never start aging.
- **Reset** happens only after the two-step confirm and replaces only this key.
- **Not stored:** Level, Mood, Reaction and Agent status are all derived.

## 8. Architecture

```text
herdr-buddy/
  README.md                   # install, behavior, resource notes (§9)
  LICENSE                     # MIT
  RECIPE.md                   # gallery brief, written from the real files at M3
  preview.png                 # real screenshot at M3
  GLOSSARY.md
  docs/herdr-buddy-SPEC.md
  docs/adr/
  scripts/art.mjs             # Pose and Badge grids; `node scripts/art.mjs` writes assets/
  mods/herdr-buddy/
    mod.json
    main.js                   # View, shared read/write, timers, agent status line
    lib/
      model.js                # createInitialState, normalizeState, validateName, levelOf
      engine.js               # advanceTime, tick, setFreezeTime, applyAction, needsChanged, deriveMood
      constants.js            # balance values
      strings.js              # English UI text
    assets/                   # idle.svg, happy.svg, sleep.svg, sad.svg
      badge/                  # one 9×9 mask per Badge, named by deriveMood's badge value
  tests/
    engine.test.mjs
    model.test.mjs
    main.test.mjs             # main.js against a fake host: writes counted per spec §3, §7
    art.test.mjs              # assets equal scripts/art.mjs output; every Pose and Badge has a file
    strings.test.mjs          # every Mood, Reaction and rejection reason has its English text
```

- `lib/` never imports `herdr`, so `node --test` runs it as is, with no `package.json`. Run it with no path. It finds `tests/*.test.mjs` by name, and Node 25 reads `node --test tests/` as a module path and fails.
- Every pure function takes an explicit `now`: `createInitialState(now)`, `normalizeState(raw, now)`, `advanceTime(state, now)`, `tick(state, now)`, `setFreezeTime(state, on, now)`, `applyAction(state, action, now)`, `needsChanged(a, b)` and `deriveMood(state, reaction, agentStatus)`.
- `applyAction` returns `{ state, accepted, reason, reaction, leveledUp }` and never mutates its input. `reason` is `null` when accepted, otherwise `{ code }` with code `asleep`, `full`, `tooTired`, `cooldown`, `alreadyAwake` or `alreadyAsleep`, and the cooldown code adds `secondsLeft`. `reaction` is the action key for an accepted Pet, Feed or Play and `null` otherwise.
- `tick` returns the state to write, or `null` when the minute timer should write nothing.
- `main.js` reads and writes shared state synchronously, with no await between the read and the `setShared`.

## 9. Security and performance

- No network, no `exec`/`hc`, no terminal access and no telemetry. All art is original SVG in the repo.
- The only file write is the host-managed shared key. Never store credentials, prompts, output or project paths.
- There is one 60 s data timer, which does nothing when the window isn't visible, plus a 2 s one-shot per Reaction. Writes happen on care actions and setting changes, about every 20–30 min while visible and awake, and every 2 min while asleep and recovering energy. The single bob loop is native.
- README records one measurement: Activity Monitor CPU over 5 idle minutes with the mod on and off, plus the app version and hardware. It claims no numeric target.

## 10. Tests and acceptance

| Test | Pass condition |
|---|---|
| T01 Install | `herdr-app check` passes; the panel docks into `buddy-dev` without touching terminals or shipped files. |
| T02 Interaction | Each care action obeys its conditions and cooldown; a rejection shows a reason; clicking the Buddy equals Pet; Poses, Badges and bars update. |
| T03 Bounds | Needs stay within 0–100; Level is correct at XP thresholds; rejected actions and Pet at happiness 100 grant no XP; "Level N!" appears on crossing. |
| T04 Time | Fake-clock tests cover 1 h of decay, the 8 h Away cap (20 h away followed by two ticks gives exactly 8 h of decay), sleeping, Freeze time on and off, clock rollback for both Needs and cooldowns, partial-minute carry, and repeated ticks with no change producing no write. |
| T05 Persistence | Name, Needs, XP, sleep, settings and cooldowns survive restart, hot reload and a layout switch. |
| T06 Multiple copies | Two copies ticking together advance time once and write at most once; sequential actions in different copies use the latest state. |
| T07 Agent | All statuses plus `null` map to the right Mood and line; agent sync off ignores agents; no command is ever sent. |
| T08 UI | Light and dark themes, 200 and 360 px widths, reduced motion, settings, rename validation and two-step reset, checked in the running app; focus is never stolen. |
| T09 Recovery | Malformed fields, a non-object value and an empty key all load without a crash and are written once at `init`; nothing is written during `herdr-app check`. |
| T10 Resource | No fast redraw timer, no network or exec; the idle measurement is recorded in README. |

```sh
APP_HOME="${HERDR_APP_HOME:-$HOME/.config/herdr-app}"
herdr-app check "$APP_HOME/mods/herdr-buddy"
herdr-app status
herdr-app shot /tmp/herdr-buddy.png
node --test
```

`herdr-app check` does not replace GUI testing. It still passes when an `on_size_change` handler throws or an image path does not resolve. Record the app version, OS and test output with each release.

## 11. Development sequence

v0.1.0 is tracked as GitHub issues. "Blocked by" lists the direct dependencies set on GitHub; an issue can start once all of them are closed.

| Milestone | Issue | Blocked by |
|---|---|---|
| M0 | [#1](https://github.com/justmaocom/herdr-buddy/issues/1) Host spike: dev layout, symlink and minimal panel | — |
| M1 | [#2](https://github.com/justmaocom/herdr-buddy/issues/2) Model: initial state, normalization, name validation | — |
| M1 | [#3](https://github.com/justmaocom/herdr-buddy/issues/3) Time engine: `advanceTime` and the minute tick | [#2](https://github.com/justmaocom/herdr-buddy/issues/2) |
| M1 | [#4](https://github.com/justmaocom/herdr-buddy/issues/4) Care actions: `applyAction` | [#3](https://github.com/justmaocom/herdr-buddy/issues/3) |
| M1 | [#5](https://github.com/justmaocom/herdr-buddy/issues/5) Mood: `deriveMood` with Pose and Badge | [#2](https://github.com/justmaocom/herdr-buddy/issues/2) |
| M1 | [#6](https://github.com/justmaocom/herdr-buddy/issues/6) Persistence and minute timer (host glue) | [#1](https://github.com/justmaocom/herdr-buddy/issues/1), [#4](https://github.com/justmaocom/herdr-buddy/issues/4) |
| M2 | [#7](https://github.com/justmaocom/herdr-buddy/issues/7) Art: four SVG Poses and Badge glyphs | [#1](https://github.com/justmaocom/herdr-buddy/issues/1) |
| M2 | [#8](https://github.com/justmaocom/herdr-buddy/issues/8) Panel UI and `strings.js` | [#5](https://github.com/justmaocom/herdr-buddy/issues/5), [#6](https://github.com/justmaocom/herdr-buddy/issues/6), [#7](https://github.com/justmaocom/herdr-buddy/issues/7) |
| M2 | [#9](https://github.com/justmaocom/herdr-buddy/issues/9) Settings view | [#8](https://github.com/justmaocom/herdr-buddy/issues/8) |
| M3 | [#10](https://github.com/justmaocom/herdr-buddy/issues/10) Agent status | [#9](https://github.com/justmaocom/herdr-buddy/issues/9) |
| M3 | [#11](https://github.com/justmaocom/herdr-buddy/issues/11) Release v0.1.0 | [#10](https://github.com/justmaocom/herdr-buddy/issues/10) |

#1 and #2 can start in parallel. The M0 host checks in #1 ran on 2026-11-27 against Herdr 0.1.18 on macOS, with the window on a 1× display. §3 holds the resulting rules.

| Check | Result |
|---|---|
| A save through the symlink hot-reloads | No. The link docks, but saves through it never reload. Sync with `rsync` instead, which reloads code and assets. |
| The first dock lands in `buddy-dev` | Yes. It is written into `layouts/buddy-dev.json`, not `layouts/.state/`. No other layout file mentions the mod, and `layouts/main.json` kept its size and modification time. |
| `.loop("top")` bobs | Yes. Twenty screenshots over 4.5 s put the Pose's top edge at 589, 587, 589, 587, 589 px: a 2 px swing with a period near 1.5 s. Screenshots cannot judge smoothness. |
| SVG pixel art stays crisp | Only with a large intrinsic size. At 20 px, 35% of the Pose's pixels were blends outside its palette. At 320 px, the share was 3.7%, 3.0% and 1.9% for 200, 240 and 360 px panels. See §3, Colors and art. |
| A missing image path is harmless | Yes. It draws an empty box, with no error in `herdr-app status` and a passing check. |
| `herdr-app check` passes | Yes, on both the repo folder and the synced folder. |

**M4 (v0.2+), no issues yet:** floating and compact modes, a level-up celebration animation, zh-TW, more species and cosmetics, all only after v0.1 has been lived with.

## 12. References

- Installed guide: `~/.config/herdr-app/AGENTS.md`, `herdr.d.ts`, `gpui-kit.d.ts` (Herdr 0.1.18)
- Public guide: https://github.com/herdrdev/herdr-app/blob/master/defaults/AGENTS.md
- Mod gallery: https://herdr.dev/mods (share by public repo, `RECIPE.md`, `preview.png` and the topic `herdr-mod`)

Still open:

- whether 320 px keeps the Pose crisp on a 2× display, where a 360 px panel draws it at 656 physical px (M2);
- where the first dock lands when the shown layout is a shipped one, as for a new user. v0.1.0 ships with it untested: the README has people show a layout of their own first, and the RECIPE lists it under Watch out;
- whether `on_size_change` reports window px (`mods/picker` divides by `settings().zoom`) or logical px (`gpui-kit.d.ts`). M0 ran at zoom 1, where both readings agree.
