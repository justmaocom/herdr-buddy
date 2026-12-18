# Herdr Buddy

A pixel-art cat named Mochi lives in a strip docked along the bottom of the window. You pet it, feed it, give it water, play with it and clean its litter box. It goes to bed by itself when its Energy runs low. When nothing else is going on, it runs back and forth along the strip, sometimes stops to groom, and now and then climbs its cat tree, scratches or uses its litter box. Fed, it eats at its bowl, given water it drinks at the water bowl, and asleep it lies in its bed. Its five Needs drift down with time, care earns XP and Levels, and while Agent sync is on it reacts to what the coding agents in the shown space are doing. It only watches them and never sends anything to a terminal.

![Herdr Buddy](preview.png)

## What you see

Herdr docks the panel as a strip across the full width of the window at the very bottom, 160 px tall. The panel is wide when its width is greater than its height, otherwise tall, and the two shapes lay out differently. Until the first size report, it lays out as the 160 px strip. The background is `theme().surface`. The content has 16 px of padding, which the strip's yard reaches past. Text is 13 px in `theme().foreground`, and every muted line uses `theme().muted`. The panel scrolls when its content does not fit.

The side is the largest whole multiple of 32 px that fits the strip's height, or a tall panel's width minus 32 px, never below 32. That is 160 px in the 160 px strip, and 160, 192 and 320 px in tall panels 200, 240 and 360 px wide. The Pose is a square pixel-art cat. A tall panel draws it at the side. In the strip the side is the room's scale, and the cat is the multiple of 32 px nearest 2/3 of it, never below 32: 96 px beside 160 px furniture. When the Mood has a Badge, a 27 px Badge tinted `theme().accent` sits at the Pose's top and hangs 18 px past its right edge, clear of the ears. In a tall panel whose width leaves the Pose less than 18 px on each side, it hangs only as far as the panel's edge.

A wide panel is one row with no title. Its blocks sit 24 px apart, aligned to the top, and every line is 20 px tall. On a narrow window the blocks wrap onto more rows. Left to right:

1. The yard, one side tall. It takes all the width the other blocks leave, and at least one side. The Pose stands in it at a spot, in front of a room: a warm wall and a wooden floor that follow the theme, dark or light, and a window over a food bowl and a water bowl, a litter box, a cat tree, a scratching board under a framed picture, cardboard boxes, a plant under a wall clock, a cat bed under a shelf, a floor lamp and a bookcase, one per spot. Spot 0 stays empty, because an awake cat sits there after a reload and would hide what stood there. A short yard shows fewer things, the window and bowls first, then the litter box, the cat tree, the bed and the scratching board, the five the cat uses. While Cleanliness is 20 or less, the litter box shows clumps and stink lines.
2. A 192 px block of four left-aligned lines, 2 px apart: the name in semibold, the Mood ("Content", "Busy" and so on) muted, "Lv 3 · 240 XP" muted, and the message line. The message line is empty unless a care action just happened.
3. A 240 px block with five bars, 4 px apart, for Fullness, Hydration, Happiness, Energy and Cleanliness. Each bar is one line: the label in a 92 px column, a 6 px track (`raised`, radius 3) filled to the value in `accent` and taking the rest, and the rounded value right-aligned in a 24 px column, 8 px apart. Five label rows over their tracks would not fit the strip's 128 px of content.
4. A 272 px block with four buttons in one row that wraps only if a font draws them wider, 8 px apart: Feed, Water, Play and Clean. Pet has no button: a click on the cat is Pet. While Agent sync is on, the muted Agent status line sits 12 px under the buttons.
5. A muted ⚙ at the far right, at the top.

A tall panel, such as a dock on the right, is one centered column with 12 px between blocks. From top to bottom:

1. A header row with "Herdr Buddy" in semibold on the left and a muted ⚙ on the right.
2. The Pose.
3. The same four lines, centered. The message line is 20 px tall.
4. The same five bars, 8 px apart, each a row with the label on the left and the rounded value on the right, 4 px over its track.
5. The four buttons in a centered row that wraps, 8 px apart.
6. While Agent sync is on, the muted, centered Agent status line.

Each button has 12 px by 6 px of padding, radius 6, `raised` fill and `hover` fill under the pointer. The Agent status line reads "A coding agent is working", "A coding agent needs you", "A coding agent is done", "Coding agents are idle" or "No coding agents here".

The cat is a 32 by 32 grid in ten colors: outline and eyes `#2b2130`, cream fur `#fbf1e1`, fur shadow `#ecd6bb`, tan patches `#e9c9a0`, dark tan stripes `#c98f5e`, inner ears and blush `#f4a7b9`, nose and tongue `#e5788f`, eye highlights `#ffffff`, sparkles `#e8a317`, and Zs and the tear `#5b9bd5`. Each of the four Mood Poses, and the held Pose, is an animated GIF that loops forever, plus an SVG still of its first frame. Both are 320 by 320 px with a transparent background.

- idle sits facing you with its tail up on the right. It has 23 frames in an 8.4 s loop. It breathes, blinks (once as a double blink), swishes its tail, twitches an ear and glances sideways.
- happy has 13 frames in a 1.4 s loop. It hops, lands with a squash, wags its tail and sparkles.
- sleep has 14 frames in a 5 s loop. It lies as a loaf with closed eyes and breathes while Zs drift up, and an ear twitches once.
- sad has 11 frames in a 6 s loop. Its ears droop. It sighs, blinks once slowly and sheds a tear.
- held shows the cat picked up by its scruff, facing you and hanging long. A small round head with dot eyes, 18 columns wide at the cheeks, sits under a tuft of fur pinched up at the grid's center. Below it a straight body 14 columns wide runs to the bottom row. The front paws hang limp on the chest just under the chin, and the body ends in two short hind legs hanging straight down. No tail shows. It has 17 frames in a 5.2 s loop. Its lower body sways one column to each side, and it blinks (once as a double blink) and twitches an ear.

Six more Poses show only while the cat moves in the strip, as GIFs with no still. `walk-right.gif` shows the cat galloping in place, seen from the side, in six frames and a 500 ms loop, so one spot is two loops. `walk-left.gif` is its mirror image. `groom.gif` shows the cat sitting where idle sits. It lifts a front paw, licks it, wipes a cheek and puts it back, in 17 frames and a loop of exactly 2000 ms. `eat.gif` shows the cat from the side as it walks, crouched at the right edge of its square with its rump up and its head down at the floor, where the next square's food bowl stands. It dips and laps in six frames and a 1000 ms loop. `drink.gif` is its mirror image, for the water bowl on the left. `perch.gif` is the sleep loaf with its eyes open, breathing and blinking, in six frames and a 3000 ms loop.

A Badge is a 9 by 9 one-color mark. There are fourteen: a heart (pet), a fish (feed), a water drop (water), a ball of yarn (play), a sparkle (clean), "Zz" (sleep), a fish bone (fullness), a water drop with a little water left (hydration), a low battery (energy), a broken heart (happiness), stink lines over a litter box (cleanliness), "?" (blocked), "✓" (done) and a gear (working).

The ⚙ swaps the panel body for a settings view. The ⚙ or the **Done** button goes back. A wide panel shows the settings in its one row with no title: a 256 px name block, a 200 px block with the three setting rows, a 256 px block with **Reset**, then **Done** and ⚙. A tall panel shows them in its column under a header that reads "Settings". In order:

1. A muted "Name" label over a row with a 32 px text field (radius 6, `border` outline, `background` fill) and two small buttons, ✓ (tooltip "Save name") and ✕ (tooltip "Discard changes").
2. A 20 px note line: "Name saved", "Enter a name", "No control characters" or "24 characters at most".
3. Three rows, 12 px apart, with a label on the left and an On or Off button on the right: Agent sync, Freeze time and Reduced motion.
4. A **Reset** button. It turns into "Reset Mochi? Everything starts over." with **Confirm reset** and **Cancel** under it.
5. A **Done** button.

## How it behaves

The buttons are always enabled. A rejected press changes nothing and shows its reason on the message line for 2 s: "Mochi is full", "Mochi isn't thirsty", "Mochi is too tired", "Mochi's litter box is already clean" or "Ready in 12s".

| Care action | Effect | Accepted when | Cooldown | Message |
| --- | --- | --- | --- | --- |
| Pet (a click on the cat) | happiness +5, XP +2 unless happiness showed 100 | always | 5 s | "Mochi purrs ♥" |
| Feed | fullness +20, XP +3 | fullness 95 or less | 30 s | "Mochi is eating" |
| Water | hydration +25, XP +3 | hydration 95 or less | 30 s | "Mochi is drinking" |
| Play | happiness +15, energy −10, XP +5 | energy 10 or more | 60 s | "Mochi is playing" |
| Clean | cleanliness back to 100, XP +3 | cleanliness 95 or less | none | "Mochi's litter box is clean" |

An accepted Pet, Feed, Water or Play wakes a sleeping cat. Clean leaves it asleep, and so does a rejected press.

- After an accepted Pet, Feed, Water, Play or Clean, the cat shows the happy Pose with that action's Badge for 2 s, unless it is asleep. A press that crosses a Level shows "Level 4!" in place of the message. The Level is 1 + floor(XP / 100). XP never goes down.
- A new Buddy starts with every Need at 80. Each whole minute changes fullness by −1/30, hydration by −1/20 and happiness by −1/45. Energy changes by −1/60 while awake and +1/2 while asleep. Cleanliness, the litter box, changes by −1/24 while awake and holds while asleep. While cleanliness is 20 or less, awake or asleep, the dirty box takes another 1/45 of happiness each minute. The elapsed time is split where cleanliness reaches 20, so only the dirty part counts, however the time is cut up. The cat falls asleep by itself when energy is down to 20 and wakes when energy is back up to 100, 160 min later. The elapsed time is split at each turn too, so each stretch moves at its own rates. No turn comes before a whole minute has passed. A Play that leaves the awake cat at 20 or less, or a care action that wakes it there, leaves it awake until a minute after that press, Tired once its Reaction ends, and then it falls asleep. Freeze time holds the cat asleep or awake as it is, though an accepted Pet, Feed, Water or Play still wakes it. Needs stay within 0 to 100. Nothing dies.
- Away time counts too, up to 8 hours of it. Freeze time stops every change over time, and switching it off does not catch up on the frozen time.
- The Mood is the first match in this order:

| Mood | When | Pose | Badge |
| --- | --- | --- | --- |
| Asleep | asleep | sleep | Zz |
| Reacting | 2 s after an accepted Pet, Feed, Water, Play or Clean | happy | heart, fish, water drop, yarn or sparkle |
| Hungry | fullness 20 or less | sad | fish bone |
| Thirsty | hydration 20 or less | sad | water drop with a little water left |
| Tired | energy 20 or less while awake, which lasts about a minute after a Play takes it there or a care action wakes it, or while Freeze time holds it awake | sad | low battery |
| Dirty | cleanliness 20 or less | sad | stink lines over a litter box |
| Sad | happiness 20 or less | sad | broken heart |
| Curious | Agent sync on, status blocked | idle | ? |
| Celebrating | Agent sync on, status done | happy | ✓ |
| Busy | Agent sync on, status working | idle | gear |
| Content | anything else, including idle and no agents | idle | none |

- The Agent status is the status Herdr reports for the shown space, the most urgent of its coding agents. Herdr reports done when an agent finishes in a tab nobody is looking at, and turns it idle once you show that tab. Celebrating therefore lasts until you look. Switching spaces changes the line at once. The line stays while the cat sleeps.
- With Agent sync off, the cat ignores coding agents: no agent Moods and no line.
- Each Pose's GIF loops by itself. Herdr plays a GIF only while its window is the active window and holds the frame otherwise. Reduced motion shows the still of the same Pose instead, stops roaming and adds no `transition`. A person can still pick the cat up, and it then moves at once.
- One key, ⌘⇧B on macOS, hides the panel and shows it again, in whichever layout holds it. In the panel, only the name field takes the keyboard, and only after you click it. Enter or ✓ saves a valid name. ✕ puts back the stored name. A name is 1 to 24 characters after trimming, with no control characters.
- **Reset** asks first. **Confirm reset** brings back a new Mochi with default settings. **Cancel** or leaving the settings view keeps everything.
- The Buddy belongs to the app home. Every copy of the panel shows the same one, and it comes back after a restart, a reload or a layout switch.

The cat roams only while all five of these hold: the panel is wide, it shows the cat and not the settings, Reduced motion is off, the Herdr window is the active window, and the Mood is Content or Busy. Each copy of the panel roams on its own, and roaming is never stored.

- The spots are one side wide along the yard, numbered from 0 at its left edge. A yard W px wide has spots 0 to floor(W / side) − 1. In a yard narrower than two spots, the cat sits at spot 0.
- The cat runs, then pauses, then runs again, starting with a run. A run goes to any other spot at most 5 away, each as likely, at one spot per second. It shows `walk-right.gif` or `walk-left.gif` for its direction.
- A pause is a 4 s groom showing `groom.gif` one time in three. Otherwise it is a sit of 1, 2 or 3 s, each as likely, showing the idle Pose.
- Roaming stops the moment any condition fails: a Pet lands, a Need drops to 20 or less, an agent finishes or needs you, settings opens, the window loses focus, or Reduced motion goes on. A running cat then stops at the spot nearest where it is drawn and glides there in 200 ms, or moves there at once with Reduced motion on. A grooming cat sits where it is. A cat put to sleep goes to its bed instead, as Visits below tell.
- The stopped cat shows its Mood's Pose at its spot. A Pet or Play Reaction therefore plays where the cat is, and a click on a running cat is Pet.
- When roaming is allowed again, the cat runs on from that spot at the next tick. If the yard narrows past its spot, it moves to the last spot that still fits.

In the strip a person can pick the cat up. A press on the cat that moves more than 4 px from where it began picks it up. The cursor over the cat is a grab hand, and a closed one while it is held. The cat shows the held Pose at the yard's top, with its center under the pointer and its body inside the yard's spots, and follows the pointer along the yard in 50 ms. It does not roam while held. Letting go drops it: it glides to the spot nearest where it hangs, falls to the floor in 140 ms, sits there for a second and roams on. A sleeping cat dropped off its bed's spot runs straight back to its bed. A move that reports no left button, which is how a release outside the window arrives, drops it the same way. A press let go within 4 px is a click, so Pet. Picking up and dropping write nothing and show no Reaction. A tall panel keeps the click and has no pick up.

The cat also makes Visits to the room's things. Each has a spot to stand on, a Pose, a lift in the room's art pixels (side / 32 px each) that draws the Pose up so the thing shows under it, and a length:

| Visit | Where it stands | Pose | Lift | Length | Started by |
| --- | --- | --- | --- | --- | --- |
| Sleep | on the bed | sleep | 4 art px | until it wakes | falling asleep |
| Eat | one spot left of the window over the bowls, by the food bowl | eat | none | 4 s | Feed |
| Drink | one spot right of it, by the water bowl | drink | none | 3 s | Water |
| Perch | on the cat tree's middle shelf | perch | 18 art px | 6 s | itself |
| Scratch | on the scratching board | happy | 3 art px | 3 s | itself |
| Litter | in the litter box | idle | 6 art px | 4 s | itself |

- A Visit happens only where its thing stands in the yard and its spot is inside the yard.
- While the cat roams, one new run in four is instead a trip to perch, scratch or the litter box, each as likely, never the one where it stands. The trip goes at one spot per second, however far. After the Visit the cat runs on.
- An accepted Feed or Water sends the cat from where it is to the food bowl or the water bowl, whatever its Mood. Already on that spot, it steps into the bowl in 1 s. It eats there for 4 s or drinks for 3 s while the Reaction shows as usual, and then, in a Mood that does not roam, sits on by the bowl until its next run. The Need rises at once. In a tall panel, with Reduced motion on, in an inactive window or with no such spot beside the bowls, the Reaction plays where the cat is.
- Once it falls asleep, the cat runs to its bed and lies on it until it wakes, even while the window is inactive, settings is open or Reduced motion is on. With no bed in the yard, it sleeps where it is. Awake again, it sits on the bed's spot and roams on, or runs to its bowl when Feed or Water woke it. After a reload, a sleeping cat glides onto its bed in 200 ms, with no run.
- Going to bed or to a bowl, eating and drinking go on in any Mood, but only while the cat may move. A sleeping cat that stops on its bed's spot lies on the bed at once. Any other Visit ends like a sit when roaming stops. A Visit whose thing moves when the yard is resized ends as a sit.
- Visits write nothing. A trip to the litter box is only for show.

## Built from

- `mods/herdr-buddy/mod.json` is `{"place":"bottom","size":160,"overlay":{"kind":"window","frame":"none","width":1,"height":1}}`. `keys.json`, beside `mods/`, is `{"global":{"cmd-shift-b":"mod.open:herdr-buddy"}}`. There is no layout file, and the only prop read is `overlay`. The mod uses no shipped mods.
- `main.js` exports a `View` named `Buddy` with `init` and `render`. Besides its own `lib/` modules, it imports only these:
  - `View`, `div`, `image` and `svg` from `gpui-kit`.
  - `Input`, `InputState`, `Progress`, `ProgressIndicator`, `ProgressTrack`, `h_flex` and `v_flex` from `gpui-base`.
  - `checking`, `closeOverlay`, `layout`, `props`, `run`, `settings`, `setShared`, `shared`, `spaces`, `theme` and `window` from `herdr`.
- `lib/` holds the rules as pure functions that never import `herdr`, so `node --test` runs them as they are:
  - `model.js` has `createInitialState(now)`, `normalizeState(raw, now)`, `validateName` and `levelOf`.
  - `engine.js` has `advanceTime`, `tick`, `setFreezeTime`, `applyAction`, `needsChanged` and `deriveMood`.
  - `roam.js` has `ROAM_START`, `furnish(cells)`, `spotOf(visit, cells)`, `stepRoam(roam, cells, random)`, `settleRoam(roam, ms, cells)`, `sendRoam(roam, visit, ms, cells)`, `dropRoam(at, cells)` and `guideRoam(roam, facts)`. A roam is `{ kind, at, from, steps, visit?, by? }`. `kind` is `"sit"`, `"run"`, `"groom"` or `"visit"`, `at` is the spot the cat is at or runs to, `from` is the spot a run started at, `steps` counts the ticks left, `visit` names the Visit of a Visit and of the run to it, and `by` the Visit whose place a sit stays at or a run set out from. `ROAM_START` is a one-tick sit at spot 0, and `cells` is the highest spot. `furnish` places the room. `spotOf` is where the cat stands for a Visit, or `null`. `stepRoam` advances one tick; one new run in four is a trip. When nothing a person sees changes, it lowers `steps` in place and returns the same object. `settleRoam` turns a run stopped `ms` after it began into a sit at the spot nearest where it is drawn, never past `cells`, and a groom or a Visit into a sit on its spot, keeping `by` when it stopped beside a Visit's thing that still stands there. `sendRoam` settles the roam and starts from there for a Visit, with a one-tick run that steps into a bowl or out of one on the same spot. `dropRoam` is a sit at spot `at`, or at the yard's nearest end. `guideRoam(roam, { cells, ms, asleep, canMove, moodRoams })` decides each render whether the cat goes on, holds on its bed, starts for the bed or settles, and returns `{ roam, roams }`.
  - `constants.js` has the numbers, among them `POSE_GRID` 32, `ROAM_TICK_MS` 1000, `LONGEST_RUN` 5, `SHORTEST_SIT` 1, `LONGEST_SIT` 3, `GROOM_TICKS` 4, `GROOM_CHANCE` 1/3, `VISIT_CHANCE` 1/4, `VISITS`, one entry per Visit with its `thing`, its `spotOffset` from that thing in spots, its `liftArtPx`, its `pose` and its `ticks`, and `CARE_VISITS`, the Visit each care action sends the cat to: `"eat"` for `feed` and `"drink"` for `water`. No care action sends it to bed. `guideRoam` does, for a sleeping cat. `strings.js` has every English string.
- The state is one key, `shared("herdr-buddy.state.v1")`:

  ```ts
  { buddy: { name, fullness, hydration, happiness, energy, cleanliness, xp, sleeping, lastUpdatedAt, lastActionAt: { pet?, feed?, water?, play?, clean? } },
    settings: { agentSync: true, freezeTime: false, reducedMotion: false } }
  ```

  Needs are stored as fractions and shown rounded. Times are Unix ms. Level, Mood, the Reaction, the Agent status and roaming are never stored.
- `render` shows `advanceTime(stored, now)` and never writes. `init` writes the normalized state once if it differs from the stored one, which also starts a new Buddy's clock. After the `checking()` guard, a copy with `props()?.overlay` is the key's: it runs `layout.toggle` on every block of `layout()` whose `content.mod` is `herdr-buddy`, calls `closeOverlay(overlay)` and returns before any write or timer. Any other copy then starts two timers. `cx.timer.every(60000)` returns early unless `window()?.visible`, and otherwise writes `tick(...)` when a rounded Need changed or the cat fell asleep or woke. `advanceTime` flips `sleeping` at the minute energy reaches 20 awake or 100 asleep, and makes no turn before a whole minute has passed. `applyAction` sets it to `false` on an accepted Pet, Feed, Water or Play. `cx.timer.every(1000)` returns early unless the last render's `guideRoam` said the cat moves. Otherwise it calls `stepRoam(roam, cells, Math.random)`, and for a new object it notes the time and re-renders. A care action reads the latest state, applies `applyAction`, writes only when accepted, and starts `cx.timer.after(2000)` to clear the message. An accepted Feed or Water also replaces the roam with `sendRoam(roam, CARE_VISITS[action], now − start, cells)`, then cancels the 1 s timer and starts a new one, so the trip's ticks count from the press and the cat arrives on a tick. When `render` itself starts a run, such as the one to bed when the cat falls asleep, it restarts the 1 s timer the same way, so that trip also ends on a tick.
- The Agent status is `spaces().find((s) => s.active)?.status ?? "none"`, read in `render` only while Agent sync is on. There is no `agents()` call and no polling. Herdr re-renders the mod when `spaces()` changes.
- The root `v_flex` has `.on_size_change`, which stores the width and height, each divided by `settings().zoom`. Until the first report, the size is `{ width: Infinity, height: 160 }`. The panel is wide when the width is greater than the height. The side is `max(1, floor((shorter side − 32) / 32)) × 32`. The Pose image is `size(side)` in a tall panel and `size(body)` in a wide one, with `body` = `max(1, round(side × 2/3 / 32)) × 32`.
- Each render calls `guideRoam(roam, { cells, ms: now − start, asleep, canMove, moodRoams })` once, where `start` is when the current run, pause or Visit began, `canMove` holds the first four of the five conditions above, and `moodRoams` holds the fifth, the Mood. It keeps the roam it returns and leaves `roams` for the timer. The file drawn is `walk-right.gif` or `walk-left.gif` during a run, by whether it ends right or left of where it set out, `by` included, `groom.gif` during a groom, the Visit's Pose during a Visit, and otherwise the Mood's Pose: `<pose>.gif`, or `<pose>.svg` with Reduced motion on. A sleeping cat on its bed with Reduced motion on shows `sleep.svg`.
- In a wide panel the yard is a `relative` `div` with `flex_1`, `min_w(side)`, `ml(−16)`, `my(−16)` and `h(height)`, the strip's height, so it is flush with the strip's top, bottom and left edges, and `border_r(1)` in `theme().border` divides it from the stage text. Its own `.on_size_change` sets `cells` to `max(0, floor(width / zoom / side) − 1)`. Its background is `theme().surface` mixed with 12% of `#f0b27a`. It holds, in order, three `absolute` `div`s across its width for the floor, in rows of the room's grid, each row `side / 32` px, placed by `bottom` so the grid sits on the yard's bottom with the wall above: a baseboard on row 25 (`surface` with 75% of `#b0703c`), the floor on rows 26 to 31 (45%), and a board seam on row 28 (60%). Then the room's stills, `image("mods/herdr-buddy/assets/scene/<name>.svg")` at `size(side)`, `absolute`, `bottom(0)` and `left((spot + nudge / 32) × side)`. With `first` = 1 when `cells` is above 2 and 0 otherwise, each thing stands on `first + round(share × (cells − first))`, `nudge` art pixels right of its middle, in this order with its share and nudge: `window-bowls` 1/2 and 1, `litter-box` 0 and 0, `cat-tree` 1 and 0, `bed` 1/4 and −2, `scratcher` 3/4 and 2, `boxes` 3/8 and −4, `plant` 1/8 and −5, `lamp` 5/8 and 8, `bookcase` 7/8 and −2. A thing whose spot an earlier one took is skipped. The litter box draws `litter-box-dirty.svg` while the shown cleanliness is 20 or less, read from the Need and not the Mood, so it looks dirty while the cat sleeps too. `furnish(cells)` in `roam.js` places them, so the drawing and roaming share one room. The Pose's container sits in it with `absolute`, `top(height − body)` and `left(at × side + inset)`, drawn last so the cat passes in front. `inset` is `(side − body) × (1 − offset) / 2 + (nudge − offset × 10) × side / 32`, where `offset` is the `spotOffset` and `nudge` the thing's of the Visit it stands by, the `visit` of a Visit or a run to one or the `by` of a sit, and both are 0 otherwise: centered, or reaching 10 art pixels past the right edge to eat and the left edge to drink, and moved with the Visit's thing. A run to a Visit thus ends where the Visit stands, so the cat does not slide when it arrives. With Reduced motion off, the container carries `.transition("left", policy)`, with `{ duration: 50, easing: "linear" }` while held, `{ duration: max(1, |at − from|) × 1000, easing: "linear" }` during a run and `{ duration: 200, easing: "linear" }` otherwise, then `.transition("top", { duration: 140, easing: "ease-in" })`. In the yard the container has `cursor_grab()`, or `cursor_grabbing()` while held, and `.on_mouse_down("left", …)`, which notes the press as `grab = { kind: "pressed", from }`, `from` being the press's window position. The yard has `.on_window_mouse_move` and `.on_window_mouse_up("left", …)`. A move returns at once with no press, since every move in the window reaches it. Past 4 logical px from `from`, `grab` becomes `{ kind: "held", left }`, `left` being the container's left edge: the pointer's `local_position.x / zoom − body / 2`, kept between 0 and `(cells + 1) × side − body`, and the view re-renders only when `left` changes. While held the container sits at `top(0)` and `left(left)` and shows `held.gif`, or `held.svg` with Reduced motion on, and the roam tick does not step. A release of a pressed `grab` is Pet. A release of a held one, or a move with no left button, replaces the roam with `dropRoam(round((left − (side − body) / 2) / side), cells)` and starts the 1 s timer again. A move with no left button lets go of a pressed `grab` with no Pet. `grab` is never stored. During a Visit the Pose's image is `relative` with `top(−lift × side / 32)`. The Badge is not lifted. In a tall panel the container is `relative` and `flex_none` in the column, with no transition, `cursor_pointer()` and `.on_click` for Pet. In both shapes the container carries `.tooltip("Pet")` and `.accessibility_label("Pet")`, since no button Pets the cat. No element uses `loop`, `frames` or `spin`.
- The art is generated. `scripts/art.mjs` holds the palette, a grid of `.` and `#` for each of the fourteen Badges, and for each Pose a 32-row base grid, named parts and a timeline. The base uses one character per color and `.` for transparent. A part redraws one rectangle of the grid at its `x` and `y`, and `_` in a part keeps the pixel under it. A frame is `{ ms, parts?, shift? }`: the base with its parts drawn in order, then the rows `shift.rows` moved by `shift.dy`. Every `ms` is a multiple of 10 and at least 60, and the script refuses a Pose with more than 24 frames. A Pose with `still: false` gets no SVG, and one with `mirror` also writes its frames flipped under that name.
- The script's own GIF encoder, with no dependency, writes each GIF at 320 by 320 px: one global color table with entry 0 transparent, every frame whole and cleared before the next (disposal 2), and a NETSCAPE block that loops forever. It writes the first frame of each Mood Pose and of the held Pose as the SVG still: `<rect>` runs with `viewBox="0 0 32 32"`, `width` and `height` 320, and `shape-rendering="crispEdges"`. `image()` draws the GIFs and stills. The fourteen Badges are SVG masks in `assets/badge/`, drawn with `svg()`. The room's nine things, and the dirty litter box drawn on the clean one's outline, are 32-row grids, each standing on the bottom row, with a palette of their own that shares no color with the Pose's, written as stills to `assets/scene/`.
- No network, no `exec`, no `hc` and no terminal reads or writes. The only write is the shared key, and the only command is `layout.toggle`.

## Watch out

- `image()` rasterizes an SVG near its own `width` and `height`, and it resamples every bitmap bilinearly to the drawn size. On a 1× display, a 20 px GIF drawn at 120 px blurred, and a 320 px one stayed crisp. A 2× display is unchecked.
- `image()` plays an animated GIF or WebP at each frame's delay. An APNG shows only its first frame. Delays of 200 and 400 ms were timed. The 60 to 90 ms delays the Poses use were not.
- An animated image plays only while the Herdr window is the active window (`window().active`), and holds its frame otherwise. A re-render does not restart it. Showing a different file starts that file at its first frame.
- The host decodes every GIF frame to a full bitmap. Keep a Pose at 24 frames or fewer.
- `.transition("left", policy)` on an absolute element tweens natively and linearly. A re-render with the same target does not restart it. A policy given on the same render as a new target applies to that tween. A transition first given on the same render as a new target does not tween: the element jumps, so keep the policy on it on every render, a Visit included. The tween keeps running while the window is not active, and a GIF inside the moving element keeps playing.
- Keep one easing per property. Herdr works out where a tween in flight is by the easing of the newest policy. A new target then starts from that place, and the same target carries on from it. A 200 ms `ease-out` glide that cut into a 5 s `linear` run made the element jump from 90 px to about 230 px before it glided to 128 px. With `linear` in both policies, a new target starts from the drawn position and takes the new duration.
- Herdr re-renders a view when `window().active` changes, so `render` sees the window lose focus and stops roaming.
- `herdr-app check` prints a "stranded script tasks" warning when `init` registers a `cx.timer.every` during a check. Start every `cx.timer.every` after the `checking()` guard.
- `svg()` rasterizes at the drawn size and tints only an SVG with no `fill` of its own. The Badges set no fill and are drawn at 27 px, a multiple of 9. At 32 px, 16 to 23% of a Badge's pixels blur.
- `herdr-app check` passes when an image path is missing (Herdr draws an empty box) and when `on_size_change` throws. Look at the panel in the running window.
- `setShared` re-renders every mod in the window. Skip a write equal to the stored value, comparing by content because `lastActionAt` keys come in click order. Never write in `render`, and never while `checking()` is true.
- Several copies of the panel can be alive at once, and a hidden copy keeps its timers. Read the stored value right before each change, never a cached copy. That is why the minute timer checks `window()?.visible`, which is null under `herdr-app check`.
- Time math: cap elapsed time at 8 hours and count a negative elapsed time, after the clock moves back, as 0. When the cap applies, set `lastUpdatedAt` to now. Otherwise move it forward by whole minutes, so the partial minute carries over. A cooldown stamp in the future counts as no cooldown.
- `main.js` divides every reported size by `settings().zoom`, as Herdr's `picker` mod does, while Herdr's guide calls the size logical px. Both readings agree at zoom 1. Other zooms are unchecked.
- Herdr docks the panel into the shown layout the first time it sees the folder, then records the folder in `seen.json` and never docks it again. With `"place":"bottom"`, it wraps the layout's root in a new column and adds the Buddy block as that column's last child. A dock that already exists, such as a v0.1.0 dock on the right, stays where it is. The build was only tested with a personal layout shown, a `layout.clone` of `main`. Herdr replaces its shipped layouts on every start, and a dock into one is untested.
- A mod command (`herdr-buddy.<command>`, read with `nextCommand()`) reaches shown copies only. With the panel hidden, Herdr answered `unknown command`, so such a key could hide the panel but never show it. `mod.open` starts a copy as the overlay in `mod.json` whatever the layout shows. With `"kind":"window"` the overlay takes no keyboard: `focused_pane` stayed the same, and no overlay was left open. Measured with Herdr 0.1.20. A flash of the 1 px overlay was not looked for.
- A symlinked mod folder docks but never reloads on save. Copy the folder with `rsync` after each save.
- `herdr-app check` writes `jsconfig.json` and `gpui-kit.d.ts` into the mod folder. Keep them out of git.
- Other mods can read the shared key, so it holds only the name, numbers and settings. Two app processes on one home overwrite each other's writes.

## Done when

- `herdr-app check ~/.config/herdr-app/mods/herdr-buddy` passes, and `node --test` passes in the repo.
- `herdr-app do mod.open --name herdr-buddy` hides the strip, and the same command shows it again. After each, `herdr-app status` lists no overlay and the same `focused_pane`.
- With a personal layout shown, adding the folder docks the panel as a 160 px strip across the full width at the bottom of the window. No other layout file changes.
- In the strip, the panel is one row with a 96 px Pose in 160 px spots, the yard flush with the strip's top, bottom and left edges behind a 1 px divider, and ⚙ at the far right, and no text is cut off. In tall panels 200, 240 and 360 px wide, the Pose is 160, 192 and 320 px, and no text is cut off. The cat is crisp in both shapes.
- While the window is active, each Pose moves: idle breathes and blinks, happy hops, sleep breathes under drifting Zs, and sad sheds a tear.
- In the strip, with the window active and the Mood Content or Busy, the cat runs along the yard facing its way, then sits or grooms where it stops. Pet on a running cat stops it at the nearest spot, and the Reaction plays there.
- Pet shows "Mochi purrs ♥" and the heart Badge for 2 s. Pet again within 5 s shows "Ready in 5s" or less.
- Now and then the roaming cat lies on the cat tree's shelf, scratches the scratching board or sits in the litter box, drawn up onto each thing, then runs on.
- Feed sends the cat to the food bowl, where it eats for 4 s, even while it is Sad.
- Water shows "Mochi is drinking" and sends the cat to the water bowl, where it drinks for 3 s. Water again 30 s later, while Hydration is above 95, shows "Mochi isn't thirsty".
- The strip shows Feed, Water, Play and Clean and no Pet, Sleep or Wake button. The pointer over the cat shows the "Pet" tooltip.
- When Energy reaches 20, the cat falls asleep by itself: it runs to its bed, where it shows the sleep Pose with "Zz" lying on the bed. It stays on the bed after the window loses focus and after a reload. When Energy is back up to 100, it wakes by itself and sits on the bed's spot. A click on the sleeping cat wakes it with "Mochi purrs ♥", Feed wakes it and sends it to the food bowl, and Clean leaves it asleep.
- Clean shows "Mochi's litter box is clean" and sets Cleanliness to 100, asleep too. Clean again shows "Mochi's litter box is already clean".
- While Cleanliness is 20 or less, the litter box shows clumps and stink lines, asleep too. Clean brings back the clean box.
- While a coding agent works in the shown space, the line reads "A coding agent is working" and the Badge is the gear. Agent sync Off removes both.
- Reduced motion On shows the still of the same Pose and keeps the cat in place.
- A new name, the Needs, XP and all three settings come back after a reload, a layout switch and a restart.
