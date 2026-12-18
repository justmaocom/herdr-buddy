# Panel UI

The strip shows one row with no title. From left to right, it holds the yard with the Pose and its Badge in front of a room (a warm wall and a wooden floor in the theme's lightness; a litter box on spot 1, with clumps and stink lines while cleanliness is 20 or less, a window over a food and a water bowl mid-yard, a cat tree on the last spot, and in a wider yard a scratching board, boxes, a plant, a bed, a lamp and a bookcase between them), which takes the spare width and is flush with the strip's top, bottom and left edges behind a 1 px line on its right, then the Buddy's name, Mood, and Level and XP (`Lv 1 · 0 XP`) over a message line, then five labeled bars, each one line with the label, the track and the number (Fullness, Hydration, Happiness, Energy, Cleanliness), then the Feed, Water, Play and Clean buttons in one row. No button Pets the cat or puts it to sleep. While Agent sync is on, the Agent status line sits under the buttons (see [Agent status](./agent-status.md)). ⚙ sits at the top right. Clicking a button runs its care action, and clicking the cat is Pet. For 2 s the message line shows its Reaction (or `Level N!`), or why it was rejected. Colors follow the theme, and every state also has a text label.

## Sub-features

- `ui-layout` everything above is shown in order in the 160 px strip, with ⚙ at the top right and nothing scrolled.
- `ui-numbers` the bars, Mood, and Level and XP line match the stored Buddy.
- `ui-theme` the panel is readable in a light and a dark theme.
- `ui-care` each button and a click on the cat do the care action: Reaction text, happy Pose and Badge, then back after 2 s; a rejection shows its reason for 2 s.

## How to get to it (user POV)

- Open the `buddy-dev` layout and look at the strip along the bottom of the window.
- Pick a light or dark theme from the theme menu (palette, ⌘⇧P).
- Click Feed, Water, Play or Clean, or click the cat to Pet it.

## Driving it with herdr-app

Preconditions:

- The baseline in [`README.md`](./README.md) holds, and Doctor's `panel.px` is recorded.
- `key` from [Persistence](./persistence.md) is defined.

- **Layout.** Run `herdr-app do layout.resize --id "$ID" --px 160`, then shoot and crop into `ui-160.png`/`.json`. Read the crop: the order above from left to right, no `Herdr Buddy` title, ⚙ at the top right, nothing clipped and no scrollbar, the Badge (if any) at the Pose's top-right clear of the cat. Measured with Herdr 0.1.18 on a 1× display at zoom 1, in runs on 2026-12-03 and 2026-12-04: the row showed this order with no title, and at 160 px and at 172 px nothing scrolled and ⚙ sat at the top right. That was with four bars and five buttons. Measured with Herdr 0.1.20 on a 1× display at zoom 1 on 2026-12-07: at 160 px the five one-line bars and the six buttons of that build, Pet to Sleep, on two rows showed whole, with the Agent status line under them, nothing clipped and no scrollbar, and the five numbers equalled the Numbers step. Measured with Herdr 0.1.21 on a 1× display at zoom 1 on 2026-12-18, in a 183 px strip: the four buttons sat in one row of the 272 px block with the Agent status line under them, nothing clipped and no scrollbar. In the 256 px block they had wrapped, Clean alone on a second row.
- **Numbers.** Right after a crop, run `key > "$RUN/ui-key.json"` and compute what the panel should show: `node --input-type=module -e 'import { advanceTime } from "./mods/herdr-buddy/lib/engine.js"; import { levelOf } from "./mods/herdr-buddy/lib/model.js"; const s = advanceTime(JSON.parse(process.argv[1]), Date.now()); const b = s.buddy; console.log(Math.round(b.fullness), Math.round(b.hydration), Math.round(b.happiness), Math.round(b.energy), Math.round(b.cleanliness), "Lv", levelOf(b.xp), b.xp, "XP", b.sleeping ? "asleep" : "awake")' "$(key)"`. The crop's five numbers and its Level and XP line equal it.
- **Light theme.** No command shows a light theme while the system is dark: `app.theme` sets only the half of the layout's theme that matches the name's lightness. Copy `layouts/buddy-dev.json` to `$TMPSHOT/buddy-dev.json`, add `"theme": "paper"` to its root object with an edit. Since the bottom dock, the outermost object is a column Herdr added around the node with id `root`, and the layout's other look keys, such as `background` and `titlebar`, stay on that inner node. Which of the two takes `theme` is not yet measured: try the outermost one first, and the inner one if the panel stays dark. Wait a second, check that `layouts/layout.error` does not mention it, then shoot and crop into `ui-light.png`. Restore the copy with `cp`, and `cmp` it against `$TMPSHOT/buddy-dev.json`. `cmp` proves the file, not the window: wait a second, shoot and crop into `ui-dark-after-restore.png`, and check that the panel is dark again. The dark check is the Layout step under the person's dark theme. Measured on 2026-12-04 with Herdr 0.1.20: `theme` on the outermost object turned the panel light, with the room's wall cream and its floor light wood, and the restore turned it dark again. Under `paper` the panel's surface is `#ffffff`, the Pose's eye highlight, so `panel.mjs` reports the whole strip as `pose`: read the crop, not the numbers.
- **Care.** Not drivable: it needs clicks. Report `ui-care` as not verified with the reason "no click driver (no Accessibility grant)". The person can click through this script while you shoot after each step, with the Buddy awake: the pointer resting on the cat (tooltip `Pet`); a click on the cat (`Mochi purrs ♥`, happy Pose, heart Badge, gone after 2 s); the cat again within 5 s (`Ready in Ns`); Water (`Mochi is drinking`, water drop Badge, Hydration up 25 to at most 100, and in the strip the cat drinks at the water bowl); Water again 30 s later (`Mochi isn't thirsty` while Hydration is above 95); Play (`Mochi is playing`, Energy down 10); Clean (`Mochi's litter box is clean` and Cleanliness 100, or `Mochi's litter box is already clean` above 95). While `key` shows `sleeping: true`, Clean still works while the sleep Pose stays on the bed. Then a click on the cat wakes it (`Mochi purrs ♥`, happy Pose, heart Badge), and `key` shows `sleeping: false`. If the Buddy is running when the person clicks it, Pet stops it on the nearest spot, and the happy Pose plays there. Then `herdr-app status` shows no errors.

## Gotchas

- The panel draws the Needs as `advanceTime(stored, now)`, not the stored values. A minute that has passed since the last write can lower a number by one; compute with the same `now`.
- A Reaction lasts 2 s. A shot taken later than that shows the Mood after it.
- Edit `buddy-dev.json` only for the light check and restore it byte for byte. Never touch `settings.json` or another layout.
- This is the person's real Buddy. Their clicks change it; you never write it.
- A narrow window wraps the row, and the strip scrolls. No step here narrows the person's window, so the wrap is not covered.
