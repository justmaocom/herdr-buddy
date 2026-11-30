# Panel UI

The panel shows, top to bottom: a `Herdr Buddy` header with ⚙, the Pose with its Badge, the Buddy's name, Mood and Level, a message line, three labeled bars with numbers (Fullness, Happiness, Energy), an XP line (`Lv 1 · 0 XP`), the Pet, Feed, Play and Sleep (or Wake) buttons, and, while Agent sync is on, the Agent status line (see [Agent status](./agent-status.md)). Clicking a button or the cat runs that care action. For 2 s the message line shows its Reaction (or `Level N!`), or why it was rejected. Colors follow the theme, and every state also has a text label.

## Sub-features

- `ui-layout` everything above is shown in order at 200, 240 and 360 px; narrow panels wrap the buttons.
- `ui-numbers` the bars, Mood, Level and XP line match the stored Buddy.
- `ui-theme` the panel is readable in a light and a dark theme.
- `ui-care` each button and a click on the cat do the care action: Reaction text, happy Pose and Badge, then back after 2 s; a rejection shows its reason for 2 s.

## How to get to it (user POV)

- Open the `buddy-dev` layout and look at the rightmost panel.
- Pick a light or dark theme from the theme menu (palette, ⌘⇧P).
- Click Pet, Feed, Play, Sleep or Wake, or click the cat.

## Driving it with herdr-app

Preconditions:

- The baseline in [`README.md`](./README.md) holds, and Doctor's `panel.px` is recorded.
- `key` from [Persistence](./persistence.md) is defined.

- **Layout.** For each of 200, 240 and 360: `herdr-app do layout.resize --id "$ID" --px <px>`, then shoot and crop into `ui-<px>.png`/`.json`. Read each crop: the order above, nothing clipped at the right edge, the Badge (if any) at the Pose's top-right clear of the cat. The buttons sit on one row at 360, wrap to three and one at 240, and two and two at 200.
- **Numbers.** Right after a crop, run `key > "$RUN/ui-key.json"` and compute what the panel should show: `node --input-type=module -e 'import { advanceTime } from "./mods/herdr-buddy/lib/engine.js"; import { levelOf } from "./mods/herdr-buddy/lib/model.js"; const s = advanceTime(JSON.parse(process.argv[1]), Date.now()); const b = s.buddy; console.log(Math.round(b.fullness), Math.round(b.happiness), Math.round(b.energy), "Lv", levelOf(b.xp), b.xp, "XP", b.sleeping ? "asleep" : "awake")' "$(key)"`. The crop's three numbers, Level and XP line equal it.
- **Light theme.** No command shows a light theme while the system is dark: `app.theme` sets only the half of the layout's theme that matches the name's lightness. Copy `layouts/buddy-dev.json` to `$TMPSHOT/buddy-dev.json`, add `"theme": "paper"` to its root object with an edit, wait a second, check that `layouts/layout.error` does not mention it, then shoot and crop into `ui-light.png`. Restore the copy with `cp`, and `cmp` it against `$TMPSHOT/buddy-dev.json`. `cmp` proves the file, not the window: wait a second, shoot and crop into `ui-dark-after-restore.png`, and check that the panel is dark again. The dark check is the Layout step under the person's dark theme. Measured on 2026-11-30: `paper` applied within 2 s with no `layout.error`, and the restored file stayed byte-identical after Herdr reloaded it.
- **Care.** Not drivable: it needs clicks. Report `ui-care` as not verified with the reason "no click driver (no Accessibility grant)". The person can click through this script while you shoot after each step, starting with Wake if the toggle reads Wake: Pet (`Mochi purrs ♥`, happy Pose, heart Badge, gone after 2 s); the cat again within 5 s (`Ready in Ns`); Play (`Mochi is playing`, Energy down 10); Sleep (sleep Pose, Zz Badge, `Asleep`, the button reads Wake); Feed (`Mochi is asleep`); Wake. Then `herdr-app status` shows no errors.

## Gotchas

- The panel draws the Needs as `advanceTime(stored, now)`, not the stored values. A minute that has passed since the last write can lower a number by one; compute with the same `now`.
- A Reaction lasts 2 s. A shot taken later than that shows the Mood after it.
- Edit `buddy-dev.json` only for the light check and restore it byte for byte. Never touch `settings.json` or another layout.
- This is the person's real Buddy. Their clicks change it; you never write it.
