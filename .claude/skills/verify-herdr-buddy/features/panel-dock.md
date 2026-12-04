# Docked panel

The Buddy lives in a strip docked along the bottom of the window, across its full width and 160 px tall by default. The strip is a wide panel, so it lays out as one row: the yard with the Pose on the left, then the stage text, the bars and the care buttons, with ⚙ at the top right. The Pose is the largest multiple of 32 px that fits the strip's height minus 32; the person can resize the strip's height and hide and reopen it through the layout.

## Sub-features

- `dock-shown` the strip shows the Pose and its blocks at the default 160 px, with nothing scrolled.
- `dock-resize` the Pose follows the strip's height: 128 px at 160, 160 px at 200.
- `dock-hide-show` hiding the strip removes it; showing it brings back the same Pose.

## How to get to it (user POV)

- Open the `buddy-dev` layout. The strip is the bottom block, across the whole window.
- Drag the strip's top edge to resize it.
- Hide and show the block through the layout's hide/show commands (palette, ⌘⇧P).

## Driving it with herdr-app

Preconditions:

- The baseline in [`README.md`](./README.md) holds, and Doctor's `panel.px` is recorded.

- **Shown.** Set the default height first: run `herdr-app do layout.resize --id "$ID" --px 160`. Restore puts back Doctor's height at the end. Then run `herdr-app shot "$TMPSHOT/shown.png" >/dev/null && .claude/skills/verify-herdr-buddy/panel.mjs "$TMPSHOT/shown.png" "$RUN/dock-shown.png" 160 | tee "$RUN/dock-shown.json"`. `pose` is non-null. `pose.width` is 124 for the idle, sleep, sad or groom Pose, 124 or 128 for happy, and 116 for a walk: the art-pixel widths in the Drive section of [`../SKILL.md`](../SKILL.md) at 4 px each. The crop shows the row as in [Panel UI](./panel-ui.md): the Buddy in the yard, the stage text, the bars and the four care buttons, with ⚙ at the top right and no scrollbar. Measured with Herdr 0.1.18 on a 1× display at zoom 1, in runs on 2026-12-03 and 2026-12-04: at 160 px and at 172 px the Pose image was 128 px, nothing scrolled, and ⚙ sat at the top right.
- **Resize to 200.** Run `herdr-app do layout.resize --id "$ID" --px 200`, then shoot and crop with panel px `200` into `dock-200.png`/`.json`. The Pose image is now 160 px, 5 px per art pixel: `pose.width` is 155 for the idle, sleep, sad or groom Pose, 155 or 160 for happy, and 145 for a walk. The crop's Pose edges are sharp, not blended ramps. Not yet measured.
- **Hide.** Run `herdr-app do layout.hide --id "$ID"`, then shoot and run `.claude/skills/verify-herdr-buddy/panel.mjs "$TMPSHOT/hidden.png" "$TMPSHOT/hidden-crop.png" 200 | tee "$RUN/dock-hidden.json"`. `doctor.mjs` reports `hidden: true` (and exits 1 for it), which is the proof. Keep only the JSON: with the strip hidden, the crop shows the person's terminals. Expect `pose` to be `null`, but a terminal that shows a color of the Pose palette, such as white `#ffffff`, gives a box. Not yet measured with the strip.
- **Show.** Run `herdr-app do layout.show --id "$ID"`, then shoot and crop with panel px `200` into `dock-reshown.png`/`.json`. For the same Pose, `pose.width` matches the 200 step. `pose.left`, `pose.top` and `pose.height` may differ, because the Pose animates and the Buddy roams.
- **Restore.** Run `herdr-app do layout.resize --id "$ID" --px <doctor panel.px>`. `doctor.mjs` exits 0 with the recorded `panel`.

## Gotchas

- The cat does not fill its image. Compare `pose` with the art-pixel table in the Drive section of [`../SKILL.md`](../SKILL.md), not with the image size.
- The Pose grows only in steps of 32 px. Every height from 160 to 191 draws a 128 px Pose, so a resize to 172 changes nothing in `pose`.
- `panel.mjs` crops the bottom N px of the window. Pass the height you just set, or the crop cuts the Pose or includes the terminals above the strip.
- The Pose size follows `on_size_change`, which arrives after layout. A crop taken in the same instant as a resize can show the old size; shoot after `do` returns and reshoot once if the numbers match the previous height.
- Resize and hide write the layout's state file (`layouts/.state/buddy-dev.json`), which survives restarts. Always run Restore.
- Only zoom 1 is covered. At other zooms the `on_size_change` units are an open question (spec §12).
- Only the bottom strip is covered. A tall panel, such as a right dock kept from v0.1.0, fails Doctor. `tests/main.test.mjs` covers its column against a fake host.
