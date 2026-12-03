# Herdr Buddy

A pixel-art cat named Mochi lives in a panel docked on the right of the window. You pet it, feed it, play with it and put it to bed. Its three Needs drift down with time, care earns XP and Levels, and while Agent sync is on it reacts to what the coding agents in the shown space are doing. It only watches them and never sends anything to a terminal.

![Herdr Buddy](preview.png)

## What you see

The panel is one column, 240 px wide by default and the full height of the window. It fits widths of 200 to 360 px. The buttons wrap in a narrow panel, and the panel scrolls when its content is taller than the window. The background is `theme().surface`. The content has 16 px of padding and 12 px between blocks. Text is 13 px in `theme().foreground`, and every muted line uses `theme().muted`. From top to bottom:

1. A header row with "Herdr Buddy" in semibold on the left and a muted ⚙ on the right.
2. The Pose, a square pixel-art cat as wide as the panel minus 32 px (208 px at 240). When the Mood has a Badge, a 27 px Badge sits on the Pose's top right corner, tinted `theme().accent`.
3. Four centered lines, 2 px apart: the name in semibold, the Mood ("Content", "Busy" and so on) muted, "Level 3" muted, and a 20 px message line. The message line is empty unless a care action just happened.
4. Three bars, 8 px apart, for Fullness, Happiness and Energy. Each bar is a row with the label on the left and the rounded value on the right, over a 6 px track (`raised`, radius 3) filled to the value in `accent`. Under the bars, a muted line reads "Lv 3 · 240 XP".
5. Four buttons in a centered row that wraps, 8 px apart: Pet, Feed, Play and Sleep. Sleep reads Wake while the cat sleeps. Each button has 12 px by 6 px of padding, radius 6, `raised` fill and `hover` fill under the pointer.
6. While Agent sync is on, a muted, centered Agent status line: "A coding agent is working", "A coding agent needs you", "A coding agent is done", "Coding agents are idle" or "No coding agents here".

The cat is a 20 by 20 grid in six colors: outline `#2b2130`, fur `#fbf1e1`, tan patches and paws `#e9c9a0`, inner ears `#f4a7b9`, nose `#e5788f` and cheeks `#f7c4c8`. It sits facing you with its tail curled up on the right. The four Poses share that body:

- idle has open eyes, two 2 by 2 blocks.
- happy has upturned arcs for eyes and an open mouth.
- sleep has closed eyes, two flat lines.
- sad sits one row lower, with brows over the eyes, a frown and the tail down.

A Badge is a 9 by 9 one-color mark. There are ten: a heart (pet), a fish (feed), a ball of yarn (play), "Zz" (sleep), a fish bone (fullness), a low battery (energy), a broken heart (happiness), "?" (blocked), "✓" (done) and a gear (working).

The ⚙ swaps the panel body for a settings view, and the header reads "Settings". The ⚙ or the **Done** button at the bottom goes back. From top to bottom:

1. A muted "Name" label over a row with a 32 px text field (radius 6, `border` outline, `background` fill) and two small buttons, ✓ (tooltip "Save name") and ✕ (tooltip "Discard changes").
2. A 20 px note line: "Name saved", "Enter a name", "No control characters" or "24 characters at most".
3. Three rows with a label on the left and an On or Off button on the right: Agent sync, Freeze time and Reduced motion.
4. A **Reset** button. It turns into "Reset Mochi? Everything starts over." with **Confirm reset** and **Cancel** under it.
5. A **Done** button.

## How it behaves

The buttons are always enabled. A rejected press changes nothing and shows its reason on the message line for 2 s: "Mochi is asleep", "Mochi is full", "Mochi is too tired" or "Ready in 12s".

| Care action | Effect | Accepted when | Cooldown | Message |
| --- | --- | --- | --- | --- |
| Pet, or a click on the cat | happiness +5, XP +2 unless happiness showed 100 | awake | 5 s | "Mochi purrs ♥" |
| Feed | fullness +20, XP +3 | awake, fullness 95 or less | 30 s | "Mochi is eating" |
| Play | happiness +15, energy −10, XP +5 | awake, energy 10 or more | 60 s | "Mochi is playing" |
| Sleep | falls asleep | awake | none | none |
| Wake | wakes up | asleep | none | none |

- After an accepted Pet, Feed or Play, the cat shows the happy Pose with that action's Badge for 2 s. A press that crosses a Level shows "Level 4!" in place of the message. The Level is 1 + floor(XP / 100). XP never goes down.
- A new Buddy starts with every Need at 80. Each whole minute changes fullness by −1/30 and happiness by −1/45. Energy changes by −1/60 while awake and +1/2 while asleep. The cat sleeps until Wake, even at full energy. Needs stay within 0 to 100. Nothing dies.
- Away time counts too, up to 8 hours of it. Freeze time stops every change over time, and switching it off does not catch up on the frozen time.
- The Mood is the first match in this order:

| Mood | When | Pose | Badge |
| --- | --- | --- | --- |
| Asleep | asleep | sleep | Zz |
| Reacting | 2 s after an accepted Pet, Feed or Play | happy | heart, fish or yarn |
| Hungry | fullness 20 or less | sad | fish bone |
| Tired | energy 20 or less | sad | low battery |
| Sad | happiness 20 or less | sad | broken heart |
| Curious | Agent sync on, status blocked | idle | ? |
| Celebrating | Agent sync on, status done | happy | ✓ |
| Busy | Agent sync on, status working | idle | gear |
| Content | anything else, including idle and no agents | idle | none |

- The Agent status is the status Herdr reports for the shown space, the most urgent of its coding agents. Herdr reports done when an agent finishes in a tab nobody is looking at, and turns it idle once you show that tab. Celebrating therefore lasts until you look. Switching spaces changes the line at once. The line stays while the cat sleeps.
- With Agent sync off, the cat ignores coding agents: no agent Moods and no line.
- The Pose bobs 2 px up and back, once every 1.6 s while awake and every 3.2 s while asleep. Reduced motion stops it. Nothing else moves.
- There are no keys. Only the name field takes the keyboard, and only after you click it. Enter or ✓ saves a valid name. ✕ puts back the stored name. A name is 1 to 24 characters after trimming, with no control characters.
- **Reset** asks first. **Confirm reset** brings back a new Mochi with default settings. **Cancel** or leaving the settings view keeps everything.
- The Buddy belongs to the app home. Every copy of the panel shows the same one, and it comes back after a restart, a reload or a layout switch.

## Built from

- `mods/herdr-buddy/mod.json` is `{"place":"right","size":240}`. There is no layout file, no `keys.json` and no props. The mod uses no shipped mods.
- `main.js` exports a `View` named `Buddy` with `init` and `render`. It imports only these:
  - `View`, `div`, `image` and `svg` from `gpui-kit`.
  - `Input`, `InputState`, `Progress`, `ProgressIndicator`, `ProgressTrack`, `h_flex` and `v_flex` from `gpui-base`.
  - `checking`, `settings`, `setShared`, `shared`, `spaces`, `theme` and `window` from `herdr`.
- `lib/` holds the rules as pure functions that never import `herdr`, so `node --test` runs them as they are:
  - `model.js` has `createInitialState(now)`, `normalizeState(raw, now)`, `validateName` and `levelOf`.
  - `engine.js` has `advanceTime`, `tick`, `setFreezeTime`, `applyAction`, `needsChanged` and `deriveMood`.
  - `constants.js` has the numbers. `strings.js` has every English string.
- The state is one key, `shared("herdr-buddy.state.v1")`:

  ```ts
  { buddy: { name, fullness, happiness, energy, xp, sleeping, lastUpdatedAt, lastActionAt: { pet?, feed?, play? } },
    settings: { agentSync: true, freezeTime: false, reducedMotion: false } }
  ```

  Needs are stored as fractions and shown rounded. Times are Unix ms. Level, Mood, the Reaction and the Agent status are never stored.
- `render` shows `advanceTime(stored, now)` and never writes. `init` writes the normalized state once if it differs from the stored one, which also starts a new Buddy's clock. `cx.timer.every(60000)` returns early unless `window()?.visible`, and otherwise writes `tick(...)` when a rounded Need changed. A care action reads the latest state, applies `applyAction`, writes only when accepted, and starts `cx.timer.after(2000)` to clear the message.
- The Agent status is `spaces().find((s) => s.active)?.status ?? "none"`, read in `render` only while Agent sync is on. There is no `agents()` call and no polling. Herdr re-renders the mod when `spaces()` changes.
- The root `v_flex` has `.on_size_change`, which stores `size.width / settings().zoom`. The Pose side is that width minus 32.
- The bob is `.loop("top", { from: 0, to: -2, period })` on the Pose's container, with `period` 1600 or 3200.
- The art is generated. `scripts/art.mjs` turns ASCII grids into `assets/idle.svg`, `happy.svg`, `sleep.svg` and `sad.svg`, drawn with `image()`, and the ten masks in `assets/badge/`, drawn with `svg()`.
- No network, no `exec`, no `hc` and no terminal reads or writes. The only write is the shared key.

## Watch out

- `image()` rasterizes an SVG near its own `width` and `height`, then resamples the bitmap. A Pose keeps `viewBox="0 0 20 20"` with `width` and `height` 320 and `shape-rendering="crispEdges"`. At 20 the cat blurs. The 320 px Poses were crisp at 200, 240 and 360 px on a 1× display. A 2× display is unchecked.
- `svg()` rasterizes at the drawn size and tints only an SVG with no `fill` of its own. The Badges set no fill and are drawn at 27 px, a multiple of 9. At 32 px, 16 to 23% of a Badge's pixels blur.
- `herdr-app check` passes when an image path is missing (Herdr draws an empty box) and when `on_size_change` throws. Look at the panel in the running window.
- `setShared` re-renders every mod in the window. Skip a write equal to the stored value, comparing by content because `lastActionAt` keys come in click order. Never write in `render`, and never while `checking()` is true.
- Several copies of the panel can be alive at once, and a hidden copy keeps its timers. Read the stored value right before each change, never a cached copy. That is why the minute timer checks `window()?.visible`, which is null under `herdr-app check`.
- Time math: cap elapsed time at 8 hours and count a negative elapsed time, after the clock moves back, as 0. When the cap applies, set `lastUpdatedAt` to now. Otherwise move it forward by whole minutes, so the partial minute carries over. A cooldown stamp in the future counts as no cooldown.
- `main.js` divides the reported width by `settings().zoom`, as Herdr's `picker` mod does, while Herdr's guide calls the size logical px. Both readings agree at zoom 1. Other zooms are unchecked.
- Herdr docks the panel into the shown layout the first time it sees the folder, then records the folder in `seen.json`. The build was only tested with a personal layout shown, a `layout.clone` of `main`. Herdr replaces its shipped layouts on every start, and a dock into one is untested.
- A symlinked mod folder docks but never reloads on save. Copy the folder with `rsync` after each save.
- `herdr-app check` writes `jsconfig.json` and `gpui-kit.d.ts` into the mod folder. Keep them out of git.
- Other mods can read the shared key, so it holds only the name, numbers and settings. Two app processes on one home overwrite each other's writes.

## Done when

- `herdr-app check ~/.config/herdr-app/mods/herdr-buddy` passes, and `node --test` passes in the repo.
- With a personal layout shown, adding the folder docks the panel on the right at 240 px, full height, right of the work column. No other layout file changes.
- At 200, 240 and 360 px, the cat is crisp, about 0.9 × (width − 32) wide, and no text is cut off.
- Pet shows "Mochi purrs ♥" and the heart Badge for 2 s. Pet again within 5 s shows "Ready in 5s" or less.
- Sleep shows the sleep Pose with "Zz", the button reads Wake, and Feed shows "Mochi is asleep".
- While a coding agent works in the shown space, the line reads "A coding agent is working" and the Badge is the gear. Agent sync Off removes both.
- Reduced motion On stops the bob.
- A new name, the Needs, XP and all three settings come back after a reload, a layout switch and a restart.
