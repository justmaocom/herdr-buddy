# Herdr Buddy — Development Specification

- Status: Accepted design, before M0 (grilled 2026-11-27)
- Version: v0.2.1
- Repository / Mod ID: `herdr-buddy`
- Tagline: Your little coding companion.
- Target: Herdr App Desktop, developed against 0.1.18; JavaScript ES modules, GPUI Kit / GPUI Base
- License: MIT; all art is original to this repo
- Terms: as defined in [`GLOSSARY.md`](../GLOSSARY.md). Decisions: [`docs/adr/`](adr/)

## 1. Product goal

An interactive Buddy (a virtual cat) inside Herdr App. People care for it, it grows through that care, and it reacts to the Agent status of the shown space. It is local-first, offline-capable and non-blocking. The Buddy only watches coding agents: it never sends commands or prompts to terminals.

v0.1.0 is published to herdr.dev/mods. v0.2.0 redraws the Buddy as animated Poses, docks the panel along the bottom of the window and lets the Buddy roam there. v0.2.1 adds one key, ⌘⇧B, that hides the panel and shows it again.

## 2. MVP scope

| ID | Priority | Requirement |
|---|---|---|
| F01 | P0 | Docked bottom strip, default height 160 logical px: one row in a wide panel, one column in a tall one; resize and hide/reopen through Herdr layout controls; one key hides and reopens it. |
| F02 | P0 | One Buddy per app home: an original pixel-art cat on a 32×32 grid, named Mochi by default. |
| F03 | P0 | Care actions Pet, Feed, Water, Play and Clean. Clicking the Buddy is Pet, and no button Pets it. The Buddy falls asleep by itself when its energy is down to 20 and wakes when it is back up to 100, or when a person Pets, Feeds, Waters or Plays with it. In a wide panel, dragging the Buddy picks it up by the scruff, and letting go drops it. Immediate Reaction. |
| F04 | P0 | Needs (fullness, hydration, happiness, energy, cleanliness), XP and derived Level. |
| F05 | P0 | Four animated Mood Poses with stills, plus a Badge; a held Pose with a still while the Buddy is picked up; roaming in a wide panel, with walk and groom Poses; Visits to the room's bed, bowls, cat tree, scratching board and litter box, with eat, drink and perch Poses; Reduced motion setting. |
| F06 | P0 | Local persistence through restart, hot reload and layout switches. |
| F07 | P0 | Optional Agent status of the shown space, read only. |
| F08 | P0 | In-panel settings: rename, agent sync, Freeze time, reduced motion, two-step reset. |
| F09 | Later | Compact panel and a draggable in-app floating window sharing the same Buddy. |
| F10 | Later | Level-up celebration animation, zh-TW, more species, cosmetics, achievements. |
| F11 | Later | OS-level desktop overlay, cross-device sync; needs a separate feasibility review. |

The MVP has no server, LLM API, account, inventory or currency, and no pet death. It sends no notifications outside the panel and runs no background helper process. The UI is English only, with all strings in `strings.js`.

## 3. Herdr integration and constraints

These were verified against the installed Herdr 0.1.18 (`~/.config/herdr-app/AGENTS.md`, `herdr.d.ts`, `gpui-kit.d.ts`) on 2026-11-27, and the image, motion and dock rules again on 2026-12-03 (§11). Installed definitions win if a later host differs. Never edit generated files or shipped mods/layouts.

- **View:** a native `View` subclass in `main.js` with `init(props, cx)`, `render(cx)` and optional `close(cx)`. Imports come only from `gpui-kit`, `gpui-base` and `herdr`. No DOM, CSS or Node runtime. No `setTimeout` or `setInterval`; use `cx.timer.every` and `cx.timer.after`. Never keep a `cx`; each callback gets its own.
- **Colors and art:** `theme()` for every UI color. The Buddy is `image("mods/herdr-buddy/assets/<pose>.gif")`, or the still `<pose>.svg` while Reduced motion is on. `image()` takes SVG and PNG, plays an animated GIF or WebP, and shows only the first frame of an APNG. The host rasterizes an SVG near its intrinsic `width` and `height`, and resamples every bitmap bilinearly to the drawn size: a 20 px GIF drawn at 120 px blurred, and a 320 px one stayed crisp. Every Pose file is therefore 320×320 px, the side a 360 px tall panel draws. A still is SVG `<rect>` runs with `viewBox="0 0 32 32"` and `shape-rendering="crispEdges"`. A GIF draws each art pixel as a 10×10 block. A missing image path draws an empty box of its size, with no error and no crash, so there is no fallback code. No scaling option for PNG exists.

  `scripts/art.mjs` generates every Pose and Badge from ASCII grids. A Pose is a 32×32 base grid, named parts that each redraw one rectangle of it, and a timeline of frames `{ ms, parts?, shift? }`. The script draws each frame, encodes the GIF itself with no dependency, and writes the first frame of each Mood Pose and of the held Pose as its still. The Poses that show only while the Buddy moves (walk, groom, and the Visit Poses eat, drink and perch) have no still. The host decodes every GIF frame to a full bitmap, so the script refuses a Pose with more than 24 frames. That cap is a design rule from the size of a 320×320 RGBA frame, not a measured limit. Edit the grids and rerun the script, never the files in `assets/`.

  The yard's room is nine things, drawn as ten stills from the same script, on the room's 32 × 32 grid at the spot's scale, at `assets/scene/<name>.svg`: `window-bowls` (a window over a food bowl and a water bowl), `litter-box`, `cat-tree`, `scratcher` (a cardboard scratching board under a framed picture), `boxes` (cardboard boxes), `plant` (under a wall clock), `bed` (a cat bed under a shelf), `lamp` and `bookcase`. The tenth, `litter-box-dirty`, is the litter box with the same outline, clumps on its litter and stink lines over it. The panel draws it in place of `litter-box` while the shown cleanliness is 20 or below, the threshold of the Dirty Mood and of its drag on happiness. It reads the Need, not the Mood, so the box also looks dirty while the Buddy sleeps or is Hungry. Each still stands on the grid's bottom row, where the Buddy stands. They use a palette of their own that shares no color with the Pose's, so `panel.mjs` in the verify skill still finds the Buddy by color in front of them, and like the Buddy they keep their own colors in every theme. The wall and floor behind them are not art: they are `theme().surface` mixed with a fixed warm color, so they turn dark in a dark theme and light in a light one. The wall is the surface with 12% of `#f0b27a`. The floor fills the grid's rows 26 to 31 with 45% of `#b0703c`, under a baseboard on row 25 at 75% and with a board seam on row 28 at 60%. The grid sits on the yard's bottom, and the wall fills any height above it.

  A Badge is a one-color 9×9 SVG mask at `assets/badge/<badge>.svg`, named by the `badge` value of `deriveMood`. It is drawn with `svg()` and tinted from `theme()`, which keeps it readable in light and dark. Unlike `image()`, `svg()` rasterizes at the drawn size, so a Badge is drawn at a multiple of 9 px (27 or 36). Measured 2026-11-30 on Herdr 0.1.18 at 1×: 0% blended pixels at 27 and 36 px, 16–23% at 32 px. Text glyphs were rejected: they covered only 4 of the first 10 Badges, render anti-aliased in the person's `ui_font`, and clash with the pixel art.
- **Motion:** native only, and no timer drives it. A Pose moves through its GIF, which the host plays at each frame's delay, and only while the Herdr window is the active window (`window().active`). Otherwise the GIF holds its frame. A re-render does not restart a GIF, and showing a different file starts that file at its first frame. A roaming Buddy moves along the yard by one `.transition("left", policy)` on its absolutely placed Pose. The host tweens it natively. A re-render with the same target does not restart the tween. A policy given on the same render as a new target applies to that tween. The host works out where a tween in flight is by the easing of the newest policy, so the Pose keeps one easing, `linear`, for runs and glides alike. A new target then starts from the drawn position. A transition first given on the same render as a new target does not tween, and the element jumps there, so the policy must already be on the element from the render before. The Pose therefore carries its transition on every render while Reduced motion is off: the run policy during a run, and the 200 ms glide otherwise, a Visit included. A Visit draws the Pose's image up inside its container, `relative()` with `top(−lift × side / 32)`, with no transition; the Badge stays where it is. A Buddy picked up follows the pointer by the same `left` transition with a 50 ms policy. The container also carries `.transition("top", { duration: 140, easing: "ease-in" })` on every render, so it rises to the yard's top when picked up and falls to the floor when dropped. Its easing never changes either. No element animates by `loop`, `frames` or `spin`, and no JS animation loop is allowed.
- **Agent status:** `spaces().find((s) => s.active)?.status`. Herdr already ranks blocked > done > working > idle; `null` means none. No `agents()` aggregation, no polling, no terminal content.
- **Storage:** one Buddy per app home under `shared("herdr-buddy.state.v1")` ([ADR 0002](adr/0002-version-in-storage-key.md)). `setShared` re-renders every mod in the window, so writes stay rare ([ADR 0001](adr/0001-time-by-derivation-rare-writes.md)). Other mods can read shared data, so store nothing sensitive. Read the latest value right before each mutation, never a cached snapshot. Never write in `render`. Never write while `checking()` is true. Two separate app processes are not a supported sync case: the host is last-write-wins.
- **Lifetime:** a copy stays alive while its block is in the layout, shown or not, and its timers keep running. The minute timer therefore returns early unless `window()?.visible`. The 1 s roam tick returns early unless the copy's last render left the Buddy moving in the yard, which needs `window()?.active` (§5). The host re-renders a view when `window().active` changes. `window()` is null during `herdr-app check`. Both repeating timers start in `init` after the `checking()` guard, because `herdr-app check` prints a "stranded script tasks" warning when `init` registers a `cx.timer.every` during a check.
- **Placement:** `mod.json` is `{"place":"bottom","size":160,"overlay":{"kind":"window","frame":"none","width":1,"height":1}}`. `place` and `size` say where it first docks; `overlay` belongs to the key below. The first time Herdr sees the folder, it docks one copy into the shown layout. It wraps the layout's root in a new column and adds the Buddy block as that column's last child. The block is a strip across the full window width at the very bottom, 160 logical px tall. In a personal layout (`buddy-dev`, cloned from `main`), the dock is written into that layout's own file. `seen.json` records the folder name, and Herdr never docks the folder again. After that, the layout decides. A dock that already exists, such as a v0.1.0 dock on the right, stays where its layout has it until the person moves the block in their layout file (README). A dock into a shipped layout is untested. Users reopen it through the layout's own hide/show controls. Never add duplicate docks or key bindings.
- **Key:** the repo's `keys.json` binds `cmd-shift-b` to `mod.open:herdr-buddy` in `global`, and the person merges it into their own at install. `mod.open` starts a copy as the overlay `mod.json` describes, whatever the layout shows. A copy whose `props()?.overlay` is set runs `layout.toggle` on every block of `layout()` whose `content.mod` is `herdr-buddy`, calls `closeOverlay`, and returns from `init` before any write or timer. A mod command (`herdr-buddy.<command>` through `nextCommand()`) cannot do this: it reaches shown copies only, so it could hide the panel but never show it. A binding straight to `layout.toggle` cannot ship either, because Herdr generates the block's id at each dock. The overlay is a frameless 1 px `window`, the kind that takes no keyboard. Measured on 2026-12-04 with Herdr 0.1.20 (§11).
- **Development:** before the mod folder first appears under `mods/`, run `herdr-app do layout.clone '{"name":"main","as":"buddy-dev"}'` so the first dock lands in a personal layout. A symlinked mod folder docks but never hot-reloads: Herdr does not see saves made through the link (M0). Develop in the repo and copy it over after each save:

  ```sh
  rsync -a --delete --exclude jsconfig.json --exclude '*.d.ts' mods/herdr-buddy/ "${HERDR_APP_HOME:-$HOME/.config/herdr-app}/mods/herdr-buddy/"
  ```

  Each sync reloads `main.js` and the assets in place. Herdr writes `jsconfig.json` and `gpui-kit.d.ts` into a mod folder, including the repo's folder when `herdr-app check` runs on it. `.gitignore` covers both.

## 4. UX

The panel is wide when its width is greater than its height, otherwise tall. Until its first size report, it assumes the shipped dock, a 160 px strip, and lays out wide.

A wide panel shows one row with no title, left to right:

1. The yard, which takes all the width the other blocks leave and holds the Pose with its Badge. It is as tall as the strip and flush with its top, bottom and left edges, past the padding, with a 1 px `theme().border` line down its right edge between it and the stage text. It is furnished as a room: the wall and floor from the theme (§3, Colors and art), and up to nine things, one per spot, each a spot-sized still drawn behind the Buddy. The litter box shows its dirty still while cleanliness is 20 or below. Each thing has a share of the way along the yard, from the first spot it may use to the last, and stands on the spot nearest that share. In order of priority: the window over the bowls at 1/2, the litter box at 0, the cat tree at 1, the bed at 1/4, the scratching board at 3/4, the boxes at 3/8, the plant at 1/8, the lamp at 5/8 and the bookcase at 7/8. The first five are the things the Buddy uses (§5, Visits), so they come first, and the other four are for show. Most things stand a few of the room's art pixels off their spot's middle, so the row is not evenly spaced: the window over the bowls 1 to the right, the bed 2 to the left, the scratching board 2 to the right, the boxes 4 to the left, the plant 5 to the left, the lamp 8 to the right and the bookcase 2 to the left. The litter box and the cat tree stand centered, because they can stand on the yard's end spots, where a Buddy visiting them off-middle would poke out of the yard. No two things overlap, and none reaches past the yard's spots. The first spot is 1 when the yard has four spots or more, and 0 otherwise: an awake Buddy sits on spot 0 after a reload and would hide whatever stood there. When two things land on one spot, the later one is left out, so a short yard keeps the window and bowls, then the litter box and the cat tree. The bed shows from 5 spots, a yard of 6 spots shows the first five, and all nine show from 10 spots on. From 7 to 9 spots the later things take turns as the yard widens: 7 spots add the boxes, 8 show the plant and the lamp but not the boxes or the bookcase, and 9 show the boxes, the plant and the bookcase but not the lamp.
2. The stage text, 192 px wide and left aligned: name, Mood text, Level and XP ("Lv 3 · 240 XP"), and a message line.
3. Five labeled bars with numbers (Fullness, Hydration, Happiness, Energy, Cleanliness), 240 px wide and 4 px apart. Each bar is one line: the label in a 92 px column, the track filling the rest, and the number right-aligned in a 24 px column, 8 px apart. Five stacked bars would need 156 px, more than the strip's 128 px of content; five lines take 116.
4. Four buttons in one row (Feed, Water, Play and Clean), which wraps only if a font draws them wider, with the Agent status line under them, 272 px wide.
5. ⚙, at the far right and at the top.

Blocks are 24 px apart inside 16 px of padding, which the yard reaches past, and every line is 20 px tall. The row wraps on a narrow window, and the panel scrolls down.

A tall panel shows, top to bottom:

1. A header with "Herdr Buddy" and ⚙.
2. The stage: Pose with Badge, name, Mood text, Level and XP ("Lv 3 · 240 XP"), and a message line.
3. Five labeled bars (Fullness, Hydration, Happiness, Energy, Cleanliness), each a row with the label and its number over the track.
4. Four buttons: Feed, Water, Play and Clean.
5. An Agent status line.

In both shapes, the Agent status line shows only when agent sync is on, even while the Buddy is asleep. The side is the largest whole multiple of 32 px that fits: the height in a wide panel (160 px in the 160 px strip and up to 191, 192 px at 200), the width minus 32 in a tall one (160 px at 200, 192 px at 240, 320 px at 360), never below 32. A tall panel draws the Pose as a square of that side. In a wide panel the side is the height of the room's grid, which sits on the yard's bottom, and the width of each spot and of each thing in the room. The Pose there is the multiple of 32 px nearest 2/3 of the side, never below 32 (96 px with 160 px spots), so the Buddy is cat-sized beside the furniture. It stands on its spot's bottom row, centered, except that it eats reaching 10 of the room's art pixels past the spot's right edge and drinks reaching as far past its left, so it stands in front of the bowl in the next spot, its mouth at the bowl's near rim. On a Visit it also moves by as many art pixels as its thing stands off its spot's middle, so it lines up with the thing: on the bed 2 to the left, on the scratching board 2 to the right, and with the window and its bowls 1 to the right, so it eats reaching 11 past the edge and drinks reaching 9. A run to a Visit already ends there, so arriving changes the Pose and not where it stands, with no slide. A Buddy settled beside a thing, as when a Visit ends in a Mood that does not roam, stays there in its Mood's Pose until its next run. Each art pixel then covers whole screen pixels at 1×: 3 px for the Buddy and 5 px for the room in the 160 px strip. The Badge is 27 px, at the Pose's top, and hangs 18 px past the Pose's right edge so it clears the ears. In a tall panel it hangs no farther than the panel's edge: min(18, (width − side) / 2) px.

Behavior:

- **Buttons:** always enabled. A rejected action shows its reason on the message line for 2 s, e.g. "Mochi is full", "Mochi isn't thirsty", "Mochi is too tired", "Mochi's litter box is already clean", "Ready in 12s".
- **Messages:** an accepted action shows its Reaction on the same line. Crossing a level shows "Level N!" there; v0.1 adds no celebration Pose.
- **Settings:** ⚙ swaps the panel body for a settings view: a name field (`InputState`), toggles for agent sync, Freeze time and reduced motion, Reset, and Done. Reset turns into "Confirm reset / Cancel" and acts only on Confirm. A wide panel shows them in its one row, with ⚙ last and no title. A tall panel shows them in the column under a "Settings" header. No overlay is used.
- **The Buddy:** a click on it is Pet, and its tooltip and accessibility label read "Pet". In a wide panel, a press on it that moves more than 4 logical px picks it up, under a grab cursor that closes while it is held. It hangs at the yard's top in the held Pose, with its center under the pointer and its body inside the yard's spots, and follows the pointer along the yard. The strip has only height − body px above the floor, so it does not follow the pointer up and down. Letting go drops it onto the spot nearest where it hangs, where it falls to the floor and roams on (§5). A press let go within 4 px is a click. A tall panel has no yard, so its Buddy is only clicked.
- **Input:** no focus stealing and no sound. Only the name field takes the keyboard, and only when clicked. One global key, ⌘⇧B, hides and shows the panel (§3, Key).
- **Layout and theme:** a tall panel fits 200–360 px wide, and a narrower one stacks the buttons and scrolls. A wide panel fits the 160 px strip. Follow light and dark through `theme()`. Every state also has a text label, never color alone.

## 5. Game model

**Defaults:** fullness = hydration = happiness = energy = cleanliness = 80, xp = 0, awake. Hydration is how much water the Buddy has had. Cleanliness is how clean its litter box is. Needs are stored fractionally, clamped to 0–100 and shown rounded. XP is a nonnegative integer that never decreases. Level = 1 + floor(xp / 100). There is no death, no permanent loss and no stat that only drops.

| Care action | Effect | Conditions | Cooldown | Reaction |
|---|---|---|---|---|
| Pet | happiness +5; XP +2 only if the shown (rounded) happiness was < 100 | none | 5 s | ♥ |
| Feed | fullness +20, XP +3 | fullness ≤ 95 | 30 s | eating |
| Water | hydration +25, XP +3 | hydration ≤ 95 | 30 s | drinking |
| Play | happiness +15, energy −10, XP +5 | energy ≥ 10 | 60 s | playing |
| Clean | cleanliness +100 (clamped: the box is fully clean), XP +3 | cleanliness ≤ 95 | — | clean |

Rules for care actions:

- A rejected action changes nothing, grants no XP and starts no cooldown.
- Cooldowns are per action and persisted as `lastActionAt`. Clean has none, but an accepted Clean is stamped there too.
- An accepted Pet, Feed, Water or Play wakes a sleeping Buddy. Clean leaves it asleep, since the person cleans the box, and a rejected action leaves it asleep too. No care action puts the Buddy to sleep. It falls asleep by itself as time passes (see **Time**).
- An accepted action first advances time to now, then validates, applies its effect, sets `lastUpdatedAt = now` (dropping any partial minute) and writes.
- A Reaction lasts 2 s through `cx.timer.after`. It belongs to the view, not the shared state; a new Reaction cancels the previous timer.

**Time** ([ADR 0001](adr/0001-time-by-derivation-rare-writes.md)) changes the Needs per whole elapsed minute:

| Need | Change per minute |
|---|---|
| Fullness | −1/30 |
| Hydration | −1/20 |
| Happiness | −1/45 |
| Happiness, while cleanliness ≤ 20 | a further −1/45 |
| Energy, awake | −1/60 |
| Energy, asleep | +1/2 |
| Cleanliness, awake | −1/24 |
| Cleanliness, asleep | 0 |

Fullness, hydration and happiness keep dropping while asleep. Cleanliness holds, because a sleeping cat does not use the litter box. The Buddy falls asleep by itself when its energy is down to 20 and wakes when its energy is back up to 100, 160 min after it fell asleep at 20. Time is split at each turn, so each stretch moves at its own rates. No turn comes before a whole minute has passed. An accepted action sets `lastUpdatedAt = now`, so a Play that leaves an awake Buddy at 20 or below, or a care action that wakes it there, keeps it awake until a minute after that action, and then it falls asleep. A stored Buddy asleep at 100 wakes at the next whole minute. A dirty litter box drags happiness: while cleanliness is 20 or below, awake or asleep, happiness drops twice as fast. Time is split where cleanliness reaches 20, so the drag covers only the dirty part of the elapsed minutes, however they are cut up.

- **Display:** shown Needs = `advanceTime(stored, now)`, and elapsed = clamp(now − `lastUpdatedAt`, 0, 8 h).
- **Minute timer:** once a minute, only while `window()?.visible`, read the latest state and advance it.
  - If a rounded Need changed, or the Buddy fell asleep or woke, write. Waking from 99.5 to 100 changes no rounded Need, so the turn itself writes. When the elapsed time was capped, set `lastUpdatedAt = now` so the excess is discarded. Otherwise move `lastUpdatedAt` forward by the whole minutes applied, which keeps the partial minute.
  - If `now < lastUpdatedAt` (the clock went back), write with `lastUpdatedAt = now`.
  - Otherwise do nothing.
- **Write rate:** while visible and awake, each Need's shown value changes once every 20 (hydration), 24 (cleanliness), 30 (fullness), 45 (happiness, 22.5 while the litter box is dirty) or 60 (energy) min. This therefore writes about every 7 min on average, 1 to 20 min apart: 212 writes in a simulated day of ticks from a fresh Buddy, the first at 11 min. While asleep it writes every 2 min, as energy rises by 1/2 a minute. The minute the Buddy falls asleep or wakes writes too.
- **Why the cap only hits Away time:** while visible, `lastUpdatedAt` never falls more than an hour behind, unless every Need is pinned at a bound and time changes nothing anyway. A stale `lastUpdatedAt` therefore only builds up during Away time, which is how only 8 h of it counts.
- **Freeze time:** nothing changes with time, and the Buddy neither falls asleep nor wakes by itself. An accepted Pet, Feed, Water or Play still wakes a sleeping Buddy, and it then stays awake at any energy while Freeze time is on. Toggling it advances with the old setting, then sets `lastUpdatedAt = now`, so frozen time is never backfilled.
- **Clock rollback:** elapsed below 0 counts as 0. A `lastActionAt` in the future counts as no cooldown.

The resulting rhythm, assuming 8 h a day in view and 16 h away (capped at 8), is −32 fullness, −48 hydration, −21 happiness (−43 on a day the litter box stays dirty), −16 energy and −40 cleanliness per day. Starting from 80, the Buddy turns Thirsty after about 1.25 days without Water, Dirty after about 1.5 days without a Clean, Hungry after about 1.9 days unfed, Sad after about 2.8 days with the box kept clean or about 2.2 days without a Clean, and falls asleep after about 3.75 days (sooner with Play), then sleeps 160 min back up to 100 energy. Expected care is 1–2 feeds, about two Waters and one Clean a day; tune after living with it.

**Mood**, highest first; derived on read, never stored:

| Mood | When | Pose | Badge |
|---|---|---|---|
| Asleep | asleep | sleep | sleep (Zz) |
| Reacting | a Reaction is showing | happy | pet (heart), feed (fish), water (water drop), play (ball of yarn) or clean (sparkle) |
| Hungry | fullness ≤ 20 | sad | fullness (fish bone) |
| Thirsty | hydration ≤ 20 | sad | hydration (a water drop with a little water left) |
| Tired | energy ≤ 20 while awake, which lasts until a minute after the Play or the wake that left it there, or while Freeze time holds it awake | sad | energy (low battery) |
| Dirty | cleanliness ≤ 20 | sad | cleanliness (stink lines over a litter box) |
| Sad | happiness ≤ 20 | sad | happiness (broken heart) |
| Curious | agent sync on, status blocked | idle | blocked (?) |
| Celebrating | agent sync on, status done | happy | done (✓) |
| Busy | agent sync on, status working | idle | working (gear) |
| Content | otherwise | idle | none |

Each Badge cell gives the `badge` value, which is also the file name, and then the drawing in parentheses.

**Motion:** each Pose is a GIF that loops forever (§3). The idle Pose breathes, blinks, swishes its tail, twitches an ear and glances sideways. The happy Pose hops, lands with a squash, wags its tail and sparkles. The sleep Pose is a loaf with closed eyes that breathes while Zs drift up. The sad Pose has drooped ears, sighs, blinks once slowly and sheds a tear. The eat Pose crouches at the right edge of its spot, seen from the side as it walks, with its head down over the next spot's food bowl, in front of it; it dips and laps in a 1 s loop. The drink Pose is its mirror image, by the water bowl. The perch Pose is the sleep loaf with open eyes, breathing and blinking in a 3 s loop. The held Pose faces the viewer and hangs long and limp from the fur pinched up at its scruff. A small head sits on a long, narrow, straight body that fills the grid's height, with the front paws limp on the chest and two short hind legs hanging straight down. No tail shows. Its lower body sways one column to each side, and it blinks and twitches an ear in a 5.2 s loop. A roaming Buddy also moves along the yard. Reduced motion shows the still of the same Pose, stops roaming and sets no transition.

**Roaming** belongs to one copy of the panel, Visits included. It is never stored and never written to the shared key, so two copies roam independently.

- The Buddy roams only while all of these hold:
  - The panel shows the Buddy, not the settings view.
  - The panel is wide.
  - Reduced motion is off.
  - The Herdr window is the active window.
  - The Mood is Content or Busy. A Busy Buddy roams under its Badge, so the Buddy does not sit still all the while coding agents work.
- Spots are one side wide (§4) along the yard, numbered from 0 at its left edge. A yard W px wide has spots 0 to floor(W / side) − 1. A yard narrower than two spots has only spot 0, and the Buddy sits there.
- Roaming repeats a run, then a pause, starting with a run. One new run in four (`VISIT_CHANCE`) is instead a trip to a Visit (below). A run goes to any other spot at most 5 away, each as likely, at one spot per second. It shows `walk-right.gif` or `walk-left.gif` for its direction.
- A pause is a 4 s groom showing `groom.gif` one time in three. Otherwise it is a sit of 1, 2 or 3 s, each as likely, showing the idle Pose.
- The roam tick runs every 1 s. It does nothing unless the last render left the Buddy moving in the yard, and it re-renders only when a run, a pause or a Visit starts. An accepted Feed or Water starts it again at the press, so the trip that press starts ends on a tick, and the Visit's Pose shows as the run's tween ends. A run that render starts, such as the one to bed when the Buddy falls asleep, starts it again at that render too, so that trip also ends on a tick.
- When roaming stops being allowed, `render` settles the Buddy, whatever the cause: a Pet lands, a Need drops to 20 or below, an agent finishes or needs the person, the window loses focus, settings opens, or Reduced motion goes on. A running Buddy stops at the spot nearest where it is drawn, judged from the time since its run began, and glides there in 200 ms. With Reduced motion on, it moves there with no glide. A grooming Buddy, or one on a Visit it made by itself, sits where it is.
- A settled Buddy shows its Mood's Pose at its spot. A Reaction therefore plays where the Buddy is, and clicking a running Buddy is still Pet.
- A Buddy picked up (§4) does not roam, and its roam tick does not step. Dropped, it sits on the spot nearest where it hangs, never outside the yard, and the roam tick starts again, so it runs on a tick later. A sleeping Buddy dropped off its bed's spot runs straight back to its bed. Neither writes the shared key nor shows a Reaction. A release outside the window comes as a move that reports no left button, and drops it the same way.
- When roaming is allowed again, the next tick starts a run from that spot.
- If the yard narrows past the Buddy's spot, the Buddy moves to the last spot that still fits.

**Visits:** a Visit is a trip to a thing in the yard and what the Buddy does there. `VISITS` in `constants.js` gives each one its thing, where the Buddy stands from that thing's spot, how many of the room's art pixels (side / 32 px each) its Pose is drawn up so the thing shows under it, its Pose and how long it stays:

| Visit | Thing | Stands | Lift | Pose | Stays | Started by |
|---|---|---|---|---|---|---|
| sleep | bed | on it | 4 | sleep | until it wakes | falling asleep |
| eat | window over the bowls | one spot left, by the food bowl | 0 | eat | 4 s | Feed |
| drink | window over the bowls | one spot right, by the water bowl | 0 | drink | 3 s | Water |
| perch | cat tree | on it | 18 | perch | 6 s | itself |
| scratch | scratching board | on it | 3 | happy | 3 s | itself |
| litter | litter box | in it | 6 | idle | 4 s | itself |

- A Visit exists only where its thing stands in the yard and its standing spot is inside the yard. In a yard of 6 spots the Buddy eats on the bed's spot and drinks on the scratching board's.
- By itself: when a Content or Busy Buddy starts a new run, one time in four it instead runs, any distance at one spot per second, to the spot of a Visit it makes by itself, each as likely, never the one where it stands. It shows that Visit's Pose for its time, then roams on with a run. It never makes the eat, drink or sleep Visit this way.
- Feed and Water: an accepted Feed or Water sends the Buddy from where it is drawn to the eat or drink spot, whatever its Mood, and it eats there for 4 s or drinks for 3 s, with the Reaction's Badge and message as before. Already on that spot but not at the bowl, it steps into the bowl in 1 s, facing it. Done, a Buddy whose Mood does not roam sits on by the bowl until its next run. The effect on the Needs is immediate. Where it cannot go, because the panel is tall, Reduced motion is on, the window is not active or the yard has no such spot, the Reaction plays where it is.
- Sleep: once the Buddy falls asleep, it runs from where it is drawn to the bed and lies on it in the sleep Pose until it wakes. With no bed in the yard it sleeps where it is. Lying on its bed, it stays there when the window goes inactive, settings opens or Reduced motion goes on. Awake again, it sits on that spot and roams on, or runs to its bowl when Feed or Water woke it.
- After a reload, a sleeping Buddy that has not moved yet goes to its bed as soon as the yard has one, with no run, whatever the panel's state. It glides there from spot 0 in 200 ms, or moves there at once with Reduced motion on.
- Going to bed, going to a bowl, eating and drinking carry on through a Mood that is not Content or Busy, but only while the Buddy may move: the panel is wide and shows the Buddy, Reduced motion is off and the window is active. Otherwise it settles as above, and a sleeping Buddy that settles on its bed's spot lies on the bed at once.
- A Visit, or a run to one, whose thing no longer stands at that spot after a resize ends as a sit inside the yard.
- No Visit writes to the shared key. A trip to the litter box is only for show.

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
    hydration: number;  // 0–100, fractional
    happiness: number;  // 0–100, fractional
    energy: number;     // 0–100, fractional
    cleanliness: number; // 0–100, fractional
    xp: number;         // nonnegative integer
    sleeping: boolean;
    lastUpdatedAt: number; // time anchor
    lastActionAt: Partial<Record<'pet' | 'feed' | 'water' | 'play' | 'clean', number>>;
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
- **Not stored:** Level, Mood, Reaction and Agent status are all derived. Roaming, Visits included, belongs to each copy of the panel (§5).

## 8. Architecture

```text
herdr-buddy/
  README.md                   # install, behavior, resource notes (§9)
  LICENSE                     # MIT
  RECIPE.md                   # gallery brief, written from the real files at M3
  preview.png                 # real screenshot at M3
  keys.json                   # the one key, merged into the person's keys.json at install
  GLOSSARY.md
  docs/herdr-buddy-SPEC.md
  docs/adr/
  scripts/art.mjs             # Pose grids, parts and timelines, Badge and room grids, GIF encoder; `node scripts/art.mjs` writes assets/
  mods/herdr-buddy/
    mod.json
    main.js                   # View in both shapes, shared read/write, timers, agent status line, roaming, picking up
    lib/
      model.js                # createInitialState, normalizeState, validateName, levelOf
      engine.js               # advanceTime, tick, setFreezeTime, applyAction, needsChanged, deriveMood
      roam.js                 # ROAM_START, furnish, spotOf, stepRoam, settleRoam, sendRoam, dropRoam, guideRoam
      constants.js            # balance values, POSE_GRID, roaming values, VISITS, CARE_VISITS
      strings.js              # English UI text
    assets/                   # idle, happy, sleep, sad and held as .gif and .svg; walk-right, walk-left, groom, eat, drink and perch as .gif
      badge/                  # one 9×9 mask per Badge, named by deriveMood's badge value
      scene/                  # the yard's room: nine stills, from window-bowls to bookcase, and litter-box-dirty
  tests/
    engine.test.mjs
    model.test.mjs
    roam.test.mjs             # stepRoam and settleRoam over long seeded walks; guideRoam as a table
    main.test.mjs             # main.js against a fake host: writes counted per spec §3, §7; both shapes; roaming, Visits, picking up
    art.test.mjs              # assets equal scripts/art.mjs output; every GIF loops its timeline; each still is its GIF's first frame
    strings.test.mjs          # every Mood, Reaction and rejection reason has its English text
```

- `lib/` never imports `herdr`, so `node --test` runs it as is, with no `package.json`. Run it with no path. It finds `tests/*.test.mjs` by name, and Node 25 reads `node --test tests/` as a module path and fails.
- Every pure function in `model.js` and `engine.js` takes an explicit `now`: `createInitialState(now)`, `normalizeState(raw, now)`, `advanceTime(state, now)`, `tick(state, now)`, `setFreezeTime(state, on, now)`, `applyAction(state, action, now)`, `needsChanged(a, b)` and `deriveMood(state, reaction, agentStatus)`.
- `roam.js` reads no clock. A roam is `{ kind, at, from, steps, visit?, by? }`: `kind` is `"sit"`, `"run"`, `"groom"` or `"visit"`, `at` is the spot the Buddy is at or runs to, `from` is the spot a run started at, `steps` counts the ticks left, `visit` is the `VISITS` key of a Visit and of the run that ends in it, and `by` is the Visit whose place a sit stays at or a run set out from. `ROAM_START` is a one-tick sit at spot 0. `furnish(cells)` places the room's things, for the drawing and for the Visits alike, and `spotOf(visit, cells)` is where the Buddy stands for a Visit, or `null`. `stepRoam(roam, cells, random)` advances one tick, where `cells` is the highest spot and `random` is `Math.random` or a seeded stand-in. When nothing a person sees changes, it lowers `steps` in place and returns the same object, so `main.js` re-renders only for a new one. `settleRoam(roam, ms, cells)` turns a run into a sit at the spot nearest where it is drawn `ms` after it began, and a groom or a Visit into a sit on its spot, never past `cells`. A sit that stopped beside a Visit's thing, on the Visit, at the end of a run to it or before a run from it went a spot, keeps that Visit as `by` while the thing stands there. A sit already in range comes back as the same object. `dropRoam(at, cells)` is a sit at spot `at`, or at the yard's nearest end, for a Buddy let go. `sendRoam(roam, visit, ms, cells)` settles the roam and sets off from there for a Visit. On the Visit's own spot it is a one-tick run when it steps into a bowl or out of one, and the Visit at once when the Buddy is already there or goes onto a bed: an accepted Feed or Water calls it with its Visit from `CARE_VISITS` in `constants.js`, `"eat"` or `"drink"`, and `guideRoam` calls it with `"sleep"` for a sleeping Buddy. `guideRoam(roam, { cells, ms, asleep, canMove, moodRoams })` is the one decision each render makes: go on, hold on the bed, start for the bed, or settle. `canMove` says the Buddy may move and `moodRoams` that its Mood roams. It returns `{ roam, roams }`, the roam to draw and whether the roam tick steps it, so `render` and the tick read the same answer.
- `applyAction` returns `{ state, accepted, reason, reaction, leveledUp }` and never mutates its input. `reason` is `null` when accepted, otherwise `{ code }`. Pet, Feed, Water, Play and Clean check `full`, `quenched`, `tooTired`, `clean` and `cooldown` in that order, awake or asleep. `tooTired` refuses Play below 10 energy. The cooldown code adds `secondsLeft`. An accepted Pet, Feed, Water or Play sets `sleeping` to `false`, and an accepted Clean keeps it. `reaction` is the action key when accepted and `null` when rejected.
- `advanceTime` flips `sleeping` at the minute energy reaches 20 awake or 100 asleep, and makes no turn before a whole minute has passed. Only it puts the Buddy to sleep. `tick` returns the state to write, or `null` when the minute timer should write nothing.
- `main.js` reads and writes shared state synchronously, with no await between the read and the `setShared`.

## 9. Security and performance

- No network, no `exec`/`hc`, no terminal access and no telemetry. The only command the mod runs is `layout.toggle` on its own blocks, from the key. All art is original, generated in the repo by `scripts/art.mjs`.
- The only file write is the host-managed shared key. Never store credentials, prompts, output or project paths.
- There are two repeating timers and a one-shot. The 60 s data timer does nothing when the window isn't visible. The 1 s roam tick does nothing unless the Buddy is moving in the yard, and re-renders only when a run, a pause or a Visit starts. A 2 s one-shot clears each message. Writes happen on care actions and setting changes, about every 7 min on average while visible and awake, every 2 min while asleep, and once each time the Buddy falls asleep or wakes. All motion is native: the GIFs, which play only while the window is active, and a `left` and a `top` transition on the Pose while the Buddy roams or is picked up.
- README records one measurement: Activity Monitor CPU over 5 idle minutes with the mod on and off, plus the app version and hardware. It claims no numeric target.

## 10. Tests and acceptance

| Test | Pass condition |
|---|---|
| T01 Install | `herdr-app check` passes; the panel docks into `buddy-dev` as a 160 px strip along the bottom, without touching terminals or shipped files. |
| T02 Interaction | Each care action obeys its conditions and cooldown; an accepted Pet, Feed, Water or Play wakes a sleeping Buddy, and Feed sends it from its bed to its bowl, while Clean and a rejection leave it asleep on the bed; a rejection shows a reason; the care buttons are Feed, Water, Play and Clean; clicking the Buddy is Pet, and so is a press on it let go within 4 px, and the Buddy carries the Pet tooltip and label; in a wide panel a longer drag picks it up, held at the yard's top in the held Pose inside the yard's spots and not roaming, and letting go, or a move with no left button, drops it onto the nearest spot with no write and no Reaction; Poses, Badges and bars update. |
| T03 Bounds | Needs stay within 0–100; Level is correct at XP thresholds; rejected actions and Pet at happiness 100 grant no XP; "Level N!" appears on crossing. |
| T04 Time | Fake-clock tests cover 1 h of decay, the 8 h Away cap (20 h away followed by two ticks gives exactly 8 h of decay), sleeping (energy recovers, cleanliness holds), falling asleep the minute energy is down to 20 and waking the minute it is back up to 100, 8 h split across both turns with each rate covering only its own part, a write on each turn, no turn before a whole minute has passed (a Buddy woken at 20 energy or below sleeps again a minute after the care action), Freeze time holding the Buddy asleep or awake while a Pet still wakes it, a dirty litter box dragging happiness for just the dirty part of the time however it is cut up, Freeze time on and off, clock rollback for both Needs and cooldowns, partial-minute carry, and repeated ticks with no change producing no write. |
| T05 Persistence | Name, Needs, XP, sleep, settings and cooldowns survive restart, hot reload and a layout switch. |
| T06 Multiple copies | Two copies ticking together advance time once and write at most once; sequential actions in different copies use the latest state. |
| T07 Agent | All statuses plus `null` map to the right Mood and line; agent sync off ignores agents; no command is ever sent to an agent or a terminal. |
| T08 UI | Light and dark themes, the 160 px strip and tall panels 200 and 360 px wide, reduced motion showing the stills, settings in both shapes, rename validation and two-step reset, checked in the running app; focus is never stolen. |
| T09 Recovery | Malformed fields, a non-object value and an empty key all load without a crash and are written once at `init`; nothing is written during `herdr-app check`. |
| T10 Resource | No fast redraw timer. The 1 s roam tick re-renders only when a run, a pause or a Visit starts. No network or exec. The idle measurement is recorded in README. |
| T11 Roaming | The Buddy roams only when all five conditions in §5 hold. A run covers 1–5 spots at one spot per second and faces its way. A pause is a 4 s groom about one time in three, otherwise a 1–3 s sit. About one new run in four is a trip, of any length, to perch, scratch or the litter box, where the Buddy shows that Visit's Pose drawn up by its lift for its time, then runs on. Feed sends it to the food bowl's spot to eat for 4 s in any Mood, and Water to the water bowl's spot to drink for 3 s, or each plays the Reaction in place where it cannot go. From the bowl's own spot it steps into the bowl in 1 s, and done eating or drinking in a Mood that does not roam, it sits on by the bowl with no slide back. Once it falls asleep, it runs to its bed and lies there until it wakes, through an inactive window, settings or Reduced motion, and awake again it sits on the bed's spot and roams on, or runs to its bowl when Feed or Water woke it; with no bed it sleeps in place; after a reload it glides onto its bed with no run. A Visit whose thing moves in a resize ends as a sit. Whatever else stops a run, the Buddy sits at the nearest spot in its Mood's Pose and later runs on from there. Clicking a running Buddy is Pet. A narrowing yard pulls the Buddy inside. Roaming writes nothing. In the running app, the walk GIF advances while the Pose moves. |
| T12 Art | The committed assets equal `scripts/art.mjs` output. Every Mood Pose, and the held Pose, has a GIF and a still; walk, groom, eat, drink and perch have none. Every GIF is 320×320, loops forever through its timeline in at most 24 frames of at least 60 ms each, and clears each frame before the next (disposal 2). Each still is the first frame of its GIF. A run's spot, a groom, and each Visit in a Pose of its own last whole loops of their GIFs. walk-left mirrors walk-right and drink mirrors eat. The room's stills stand on the bottom row and share no color with the Pose's. The dirty litter box keeps the clean one's outline and footprint, and the panel shows it at a shown cleanliness of 20 or below, asleep and Hungry too. |
| T13 Key | Opened as an overlay, a copy toggles every Buddy block, closes itself, writes nothing and starts no timer; a docked copy runs no command. In the running app, `mod.open` hides a shown panel and shows a hidden one, leaves no overlay open and keeps `focused_pane`. |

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

v0.2.0 has no issues of its own: pull request [#26](https://github.com/justmaocom/herdr-buddy/pull/26) carries it. Its host checks, for the animated Buddy and the bottom dock, ran on 2026-12-03 against Herdr 0.1.18 on macOS, with the window on a 1× display at zoom 1. §3 holds the resulting rules.

| Check | Result |
|---|---|
| `image()` plays an animated image | Yes, for a GIF and an animated WebP, and it honors each frame's delay at 200 and 400 ms. The 60 to 90 ms delays the Poses use were not timed. An APNG shows only its first frame. |
| An animated image plays while the window is not active | No. It holds its frame until the Herdr window is the active window (`window().active`) again. |
| A re-render restarts an animated image | No. Showing a different file starts that file at its first frame. |
| GIF transparency works | Yes, 1-bit transparency with disposal 2. |
| A small GIF stays crisp drawn large | No. The host resamples a bitmap bilinearly: a 20 px GIF drawn at 120 px blurred, and a 320 px one stayed crisp. |
| `.transition("left", policy)` tweens an absolute element | Yes, natively and linearly: 800 px in 3000 ms at a steady 265 px/s. |
| A re-render with the same target restarts the tween | No, with a re-render every 300 ms. |
| A policy given on the same render as a new target applies to that tween | Yes. 600 px took 3.0 s right after a 200 ms policy, and a 200 ms glide cut into a 3 s run at once. |
| The tween runs while the window is not active | Yes. |
| A change of `window().active` re-renders the view | Yes. |
| `"place":"bottom"` docks a full-width strip | Yes. Herdr wrapped the shown layout's root in a new column and added the Buddy block as its last child. `on_size_change` on the root reported 2560×200 for a 200 px strip. |
| `herdr-app check` stays quiet about a timer registered in `init` | No. It prints a "stranded script tasks" warning for a `cx.timer.every`, so both repeating timers start behind `checking()`. |

The checks in the running Buddy ran on 2026-12-04 against the same build of Herdr, with the window active on a 1× display at zoom 1 and the panel 172 px tall. A throwaway build of the panel ran the tween cases, shot every 32 ms.

| Check | Result |
|---|---|
| A walk GIF advances while its container moves | Yes. Shots 0.2 s apart showed six different pictures of the running Buddy while it moved, in an order that repeated every 1.0 s, as a 500 ms loop does at that spacing. |
| A run keeps one spot per second | Yes. The Pose moved 358 px in 2.79 s, 128 px/s with a 128 px Pose, in even steps. |
| A new target mid-flight starts from the drawn position | Only when the easing stays the same. From a 5 s `linear` run cut at 700 ms, with the element drawn at 90 px, a 300 ms `linear` policy reached the new target, 128 px, in 300 ms with no jump. The same 5 s policy took 5 s over those 38 px. A 200 ms `ease-out` policy put the element at about 230 px first, then eased it to 128 px. |
| A new policy with the same target leaves a tween alone | No. A change to `ease-out` moved the element from 86 px to 236 px at once, and it then followed an ease-out curve over the run's own 5 s. The host places a tween in flight by the easing of the newest policy, and keeps its duration. |
| A transition first given on the same render as a new target tweens | No, the element jumps. Measured on 2026-12-07 with Herdr 0.1.20 in a 160 px strip, shots every 500 ms, on a build whose Visit set no transition. The Buddy sat in the litter box on spot 1 for 4 s, drawn 24 px up (`pose.top` 4 to 8, `pose.left` 148). The shot 3003 ms into the series still showed the Visit, and the next, 497 ms later, showed the walk-left Pose already on spot 0 (`pose.left` 24), as did the one after it, though a one-spot run takes 1000 ms. A run from a sit or a groom, which kept the 200 ms glide, tweened: `pose.left` 77, then 143, over 1 s. |
| `cancel()` stops a `cx.timer.every` | Yes. Measured on 2026-12-07 with Herdr 0.1.20, on a build whose `init` started two 1 s timers, cancelled one at once and showed both counts. Shots 4 s apart read 0 and 4, then 0 and 8. The roam tick restart on an accepted Feed or Water relies on it. |
| Clicking a running Buddy is Pet, where it is | Yes. One click during a run showed the happy Pose and the heart Badge at the nearest spot. That build still eased the glide, and one shot caught the Pose 57 px past the spot. The glide is `linear` since. On that build, shots from 69 ms after a Pet on a running Buddy was stored put it 11, 8, 6 and 3 px from its spot, an even approach, and on the spot from 278 ms on. |
| Reduced motion shows the still and stops roaming | Yes, with the person clicking. With the setting on and the window active, 23 shots over 17 s gave one `frame` and one place: the idle still on spot 9, under the working Badge. With it off again, the Buddy ran within 3 s. |
| A Pose in an inactive window holds its place too | Yes. After another app came to the front, 11 shots over 8 s gave one `frame` and one place. |
| The settings view fits the strip | Yes, at 172 px: the Name block, the three settings, Reset, Done and ⚙ in one row, with nothing clipped and no scrollbar. |
| A tall panel draws the new Buddy | Yes, with the v0.1.0 right-dock layout shown for a moment at 200, 224, 240, 352 and 360 px: the title row, a centered Pose of 160, 192, 192, 320 and 320 px, the lines, bars and buttons under it, and no roaming. At 224 and 352 px the Pose leaves 16 px on each side, and the panel's edge cut 2 px off the Badge. The Badge now hangs no farther than that edge, and a second look at both widths showed it whole. |
| The Badge stays clear of the ears while the Buddy roams | Yes, for the working and pet Badges, on the walk, idle, groom and happy Poses. |

v0.2.1 has no issues of its own: pull request [#27](https://github.com/justmaocom/herdr-buddy/pull/27) carries it. Its host checks, for the key, ran on 2026-12-04 against Herdr 0.1.20 on macOS, through `herdr-app do`. The person then pressed ⌘⇧B in that window and reported that it works.

| Check | Result |
|---|---|
| A mod command reaches a hidden copy | No. `herdr-app do herdr-buddy.toggle` hid the shown panel, and with the panel hidden it answered `unknown command`, also 4 s later. |
| `mod.open` opens a mod whose `mod.json` has `"place":"bottom"` and an `overlay` | Yes. |
| `mod.open` hides a shown panel and shows a hidden one | Yes, by the layout's saved `hidden` after each of two runs. |
| The overlay copy leaves the window as it was | `herdr-app status` listed no overlay and the same `focused_pane` after each run, with no errors. Whether the 1 px overlay shows for a frame was not looked for. |

**M4 (later), no issues yet:** floating and compact modes, a level-up celebration animation, zh-TW, more species and cosmetics, all only after v0.1 has been lived with.

## 12. References

- Installed guide: `~/.config/herdr-app/AGENTS.md`, `herdr.d.ts`, `gpui-kit.d.ts` (Herdr 0.1.18)
- Public guide: https://github.com/herdrdev/herdr-app/blob/master/defaults/AGENTS.md
- Mod gallery: https://herdr.dev/mods (share by public repo, `RECIPE.md`, `preview.png` and the topic `herdr-mod`)

Still open:

- whether 320 px keeps the Pose crisp on a 2× display, where a 360 px tall panel draws it at 640 physical px (M2);
- where the first dock lands when the shown layout is a shipped one, as for a new user. v0.1.0, v0.2.0 and v0.2.1 ship with it untested: the README has people show a layout of their own first, and the RECIPE lists it under Watch out;
- whether `on_size_change` reports window px (`mods/picker` divides by `settings().zoom`) or logical px (`gpui-kit.d.ts`). M0 and the 2026-12-03 checks ran at zoom 1, where both readings agree;
- whether the host honors the 60 ms frame delays the happy Pose uses. What the walk loop showed on 2026-12-04 fits its 80 and 90 ms delays;
- whether the key shows a hidden panel after a restart;
- what a playing Pose costs in the active window (T10). The README's v0.1.0 numbers measured the bob, which is gone.
