# Docked panel

The Buddy lives in a panel docked on the right of the window, full height, right of the work column. The Pose is centered and scales with the panel's width; the person can resize the panel and hide and reopen it through the layout.

## Sub-features

- `dock-shown` the panel shows the Pose and its buttons at the default 240 px.
- `dock-resize` the Pose scales with the panel at 200, 240 and 360 px.
- `dock-hide-show` hiding the panel removes it; showing it brings back the same Pose.

## How to get to it (user POV)

- Open the `buddy-dev` layout. The panel is the rightmost column.
- Drag the panel's left edge to resize it.
- Hide and show the block through the layout's hide/show commands (palette, ⌘⇧P).

## Driving it with herdr-app

Preconditions:

- The baseline in [`README.md`](./README.md) holds, and Doctor's `panel.px` is recorded.

- **Shown.** Set the default width first: run `herdr-app do layout.resize --id "$ID" --px 240`. Restore puts back Doctor's width at the end. Then run `herdr-app shot "$TMPSHOT/shown.png" >/dev/null && .claude/skills/verify-herdr-buddy/panel.mjs "$TMPSHOT/shown.png" "$RUN/dock-shown.png" 240 | tee "$RUN/dock-shown.json"`. `pose` is non-null with `width` within 1 of `0.9 × (240 − 32)` = 187.2 and `height` within 1 of 197.6. The crop shows the panel as in [Panel UI](./panel-ui.md): header, cat, stage text, bars and the four care buttons.
- **Resize to 200.** Run `herdr-app do layout.resize --id "$ID" --px 200`, then shoot and crop with panel px `200` into `dock-200.png`/`.json`. `pose.width` is within 1 of 151.2 and `pose.height` within 1 of 159.6. The four care buttons wrap onto two rows.
- **Resize to 360.** Run `herdr-app do layout.resize --id "$ID" --px 360`, then shoot and crop with panel px `360` into `dock-360.png`/`.json`. `pose.width` is within 1 of 295.2 and `pose.height` within 1 of 311.6. The crop's Pose edges are sharp, not blended ramps.
- **Hide.** Run `herdr-app do layout.hide --id "$ID"`, then shoot and run `.claude/skills/verify-herdr-buddy/panel.mjs "$TMPSHOT/hidden.png" "$TMPSHOT/hidden-crop.png" 360 | tee "$RUN/dock-hidden.json"`. `pose` is `null` and `doctor.mjs` reports `hidden: true` (and exits 1 for it). Keep only the JSON: with the panel hidden, the crop shows the person's terminal.
- **Show.** Run `herdr-app do layout.show --id "$ID"`, then shoot and crop with panel px `360` into `dock-reshown.png`/`.json`. `pose.width` and `pose.height` match the 360 step; `pose.top` may differ by up to 2 because of the bob.
- **Restore.** Run `herdr-app do layout.resize --id "$ID" --px <doctor panel.px>`. `doctor.mjs` exits 0 with the recorded `panel`.

## Gotchas

- The cat does not fill its image: it spans 18 of 20 columns and 19 of 20 rows. Compare `pose` with the formulas above, not with `px − 32`.
- `panel.mjs` crops the rightmost N px. Pass the width you just set, or the crop cuts the Pose or includes the work column.
- The Pose size follows `on_size_change`, which arrives after layout. A crop taken in the same instant as a resize can show the old size; shoot after `do` returns and reshoot once if the numbers match the previous width.
- Resize and hide write the layout's state file (`layouts/.state/buddy-dev.json`), which survives restarts. Always run Restore.
- Only zoom 1 is covered. At other zooms the `on_size_change` units are an open question (spec §12).
