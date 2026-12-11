# Docked panel

The Buddy lives in a strip docked along the bottom of the window, across its full width and 160 px tall by default. The strip is a wide panel, so it lays out as one row: the yard with the Pose on the left, then the stage text, the bars and the care buttons, with ⚙ at the top right. The yard is as tall as the strip, its spots the largest multiple of 32 px that fits the strip's height, and the Pose the multiple of 32 px nearest 3/4 of a spot; the person can resize the strip's height and hide and reopen it through the layout or with ⌘⇧B.

## Sub-features

- `dock-shown` the strip shows the Pose and its blocks at the default 160 px, with nothing scrolled.
- `dock-resize` the Pose follows the strip's height: 128 px at 160, 160 px at 200.
- `dock-hide-show` hiding the strip removes it; showing it brings back the same Pose.
- `dock-key` ⌘⇧B hides the strip and shows it again, leaving no overlay open and the keyboard where it was.

## How to get to it (user POV)

- Open the `buddy-dev` layout. The strip is the bottom block, across the whole window.
- Drag the strip's top edge to resize it.
- Hide and show the block through the layout's hide/show commands (palette, ⌘⇧P).
- Press ⌘⇧B, the key from the repo's `keys.json` once it is merged into `keys.json` in the app home.

## Driving it with herdr-app

Preconditions:

- The baseline in [`README.md`](./README.md) holds, and Doctor's `panel.px` is recorded.

- **Shown.** Set the default height first: run `herdr-app do layout.resize --id "$ID" --px 160`. Restore puts back Doctor's height at the end. Then run `herdr-app shot "$TMPSHOT/shown.png" >/dev/null && .claude/skills/verify-herdr-buddy/panel.mjs "$TMPSHOT/shown.png" "$RUN/dock-shown.png" 160 | tee "$RUN/dock-shown.json"`. `pose` is non-null. `pose.width` is 124 for the idle, sleep, sad or groom Pose, 124 or 128 for happy, and 116 for a walk: the art-pixel widths in the Drive section of [`../SKILL.md`](../SKILL.md) at 4 px each. The crop shows the row as in [Panel UI](./panel-ui.md): the Buddy in the yard, flush with the crop's top, bottom and left edges and closed on its right by a 1 px line, the stage text, the bars and the six care buttons, with ⚙ at the top right and no scrollbar. Measured with Herdr 0.1.18 on a 1× display at zoom 1, in runs on 2026-12-03 and 2026-12-04: at 160 px and at 172 px the Pose image was 128 px, before the Buddy was drawn at 96 px, nothing scrolled, and ⚙ sat at the top right. That was with four bars and five buttons. The five one-line bars and the six buttons are not yet measured.
- **Resize to 200.** Run `herdr-app do layout.resize --id "$ID" --px 200`, then shoot and crop with panel px `200` into `dock-200.png`/`.json`. The spots are now 192 px and the Pose image 160 px, 5 px per art pixel: `pose.width` is 155 for the idle, sleep, sad or groom Pose, 155 or 160 for happy, and 145 for a walk. The crop's Pose edges are sharp, not blended ramps. Not yet measured.
- **Hide.** Run `herdr-app do layout.hide --id "$ID"`, then shoot and run `.claude/skills/verify-herdr-buddy/panel.mjs "$TMPSHOT/hidden.png" "$TMPSHOT/hidden-crop.png" 200 | tee "$RUN/dock-hidden.json"`. `doctor.mjs` reports `hidden: true` (and exits 1 for it), which is the proof. Keep only the JSON: with the strip hidden, the crop shows the person's terminals. Expect `pose` to be `null`, but a terminal that shows a color of the Pose palette, such as white `#ffffff`, gives a box. Not yet measured with the strip.
- **Show.** Run `herdr-app do layout.show --id "$ID"`, then shoot and crop with panel px `200` into `dock-reshown.png`/`.json`. For the same Pose, `pose.width` matches the 200 step. `pose.left`, `pose.top` and `pose.height` may differ, because the Pose animates and the Buddy roams.
- **Key.** No command presses a key, so drive the key's action and report the press itself as not verified, with the reason "no key driver". Save `herdr-app status` first. Run `herdr-app do mod.open --name herdr-buddy`: `doctor.mjs` reports `hidden: true` (and exits 1 for it). Run it again: `doctor.mjs` exits 0. After each run, `herdr-app status` has `overlays: []`, `errors: []` and the same `focused_pane` as before. Measured with Herdr 0.1.20 on a 1× display at zoom 1, in a run on 2026-12-04: `hidden` went false, true, false, and `overlays` and `focused_pane` never changed.
- **Restore.** Run `herdr-app do layout.resize --id "$ID" --px <doctor panel.px>`. `doctor.mjs` exits 0 with the recorded `panel`.

## Gotchas

- The cat does not fill its image. Compare `pose` with the art-pixel table in the Drive section of [`../SKILL.md`](../SKILL.md), not with the image size.
- The side grows only in steps of 32 px. Every height from 160 to 191 draws 160 px spots and a 128 px Pose. The yard is as tall as the strip and the Buddy stands on its bottom, so a resize to 172 moves `pose.top` 12 px down and changes nothing else in `pose`.
- `panel.mjs` crops the bottom N px of the window. Pass the height you just set, or the crop cuts the Pose or includes the terminals above the strip.
- The Pose size follows `on_size_change`, which arrives after layout. A crop taken in the same instant as a resize can show the old size; shoot after `do` returns and reshoot once if the numbers match the previous height.
- Resize and hide write the layout's state file (`layouts/.state/buddy-dev.json`), which survives restarts. Always run Restore.
- The key's action starts a copy of the mod as a 1 px overlay that closes itself at once. A shot cannot show whether it flashes; ask the person.
- Only zoom 1 is covered. At other zooms the `on_size_change` units are an open question (spec §12).
- Only the bottom strip is covered. A tall panel, such as a right dock kept from v0.1.0, fails Doctor. `tests/main.test.mjs` covers its column against a fake host.
