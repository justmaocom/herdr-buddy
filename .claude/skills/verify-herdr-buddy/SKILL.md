---
name: verify-herdr-buddy
description: Drive the herdr-buddy mod in the person's running Herdr window (the strip docked along the bottom of the buddy-dev layout) and capture proof that a change works there, not only in `node --test`. Use after changing anything under mods/herdr-buddy/ (main.js, assets, lib wiring), or when asked to check the panel, the Pose, its size, its animation or its roaming in the real app.
---

# Verify herdr-buddy in the running app

herdr-buddy is a Herdr mod: a strip docked along the bottom of the `buddy-dev` layout, across the full window width, that draws the Buddy (see `GLOSSARY.md`). The surface is the panel inside the Herdr desktop window. The harness is the `herdr-app` CLI (`status`, `do`, `shot`, `check`) plus three scripts in this folder. Feature recipes are in [`features/README.md`](features/README.md).

## Read this first: you are driving the person's own window

- There is one Herdr window, the one this session and the person work in. Isolation is untested: herdr-core's config lives outside the app home, so a second `HERDR_APP_HOME` would likely share the person's terminals. Treat the window as shared. Never launch bare `herdr-app`, and never quit, close, restart or signal the app or `hc`.
- One installed copy at `~/.config/herdr-app/mods/herdr-buddy` serves every checkout. Runs are not parallel-safe across worktrees or agents: whoever synced last owns the panel. Doctor catches a copy that is not yours.
- No clicks. Herdr has no command that clicks inside a mod, and synthetic input needs an Accessibility grant the person has not given. Anything only a click reaches (today the care buttons, clicking or dragging the Buddy, the settings view behind ⚙, and what follows from them: the message line, a Reaction, a rename or a toggle) is reported as not verified, with that reason. Do not add mod commands or test hooks to reach it.
- The panel reads and writes the person's real Buddy in `shared("herdr-buddy.state.v1")`, saved in `shared.json`. Read that key as evidence; never write or reset it. A sync reloads the panel, and the reload writes the key once if it was absent or malformed.
- The Pose animates and the Buddy roams only while the Herdr window is the active window. Nothing here reports which window is active. Never bring Herdr to the front yourself, with `open`, `osascript` or anything else: ask the person.

## Launch

First make the run's folders (see Evidence for what goes where):

```sh
RUN="$HOME/.cache/herdr-buddy-verify/$(date +%Y%m%d-%H%M%S)"; mkdir -p "$RUN"
TMPSHOT=$(mktemp -d)
```

The window is already running; launch means installing this checkout into it. A symlink never hot-reloads, so copy:

```sh
APP_HOME="${HERDR_APP_HOME:-$HOME/.config/herdr-app}"
rsync -a --delete --exclude jsconfig.json --exclude '*.d.ts' mods/herdr-buddy/ "$APP_HOME/mods/herdr-buddy/"
herdr-app check "$APP_HOME/mods/herdr-buddy"
```

Each sync reloads every copy in place within about a second. Ready means all three hold:

1. `herdr-app check` exits 0.
2. `.claude/skills/verify-herdr-buddy/doctor.mjs` exits 0. That needs `errors` empty in `herdr-app status`; a broken save keeps the old build running and lands there.
3. A shot through `panel.mjs` reports a non-null `pose`, and the crop shows what you changed. `check` alone is not readiness: it passes when an image path is missing or `on_size_change` throws.

If `herdr-app status` fails, there is no window. Stop and ask the person to open Herdr; do not open it yourself.

## Doctor

```sh
.claude/skills/verify-herdr-buddy/doctor.mjs > "$RUN/doctor.json"; echo "doctor exit $?"; cat "$RUN/doctor.json"
```

Read-only. It checks that the window answers, the shown layout is `buddy-dev`, zoom is 1, no window errors and no overlay, the Buddy block exists, is the bottom strip (the last child of a root column) and is shown, and the installed copy matches this checkout by content. It prints `panel: {id, px, hidden}`, where `px` is the strip's height. Keep that output: Cleanup restores it. Run Doctor before driving and whenever anything looks off. Exit 1 lists every failed check. Measured with Herdr 0.1.18 on a 1× display at zoom 1, in runs on 2026-12-03 and 2026-12-04: against the bottom dock it exited 0 and printed `panel: {id, px: 172, hidden: false}`.

## Drive

Every action is an app command a person can also run from the palette (⌘⇧P). Get the block id from Doctor's `panel.id` (it is generated on first dock):

```sh
ID=$(.claude/skills/verify-herdr-buddy/doctor.mjs | node -e 'process.stdin.on("data",d=>console.log(JSON.parse(d).panel.id))')
herdr-app do layout.resize --id "$ID" --px 200   # drag the strip's top edge
herdr-app do layout.hide --id "$ID"              # the layout's hide control
herdr-app do layout.show --id "$ID"
```

`do` prints `{"ok": true}` on success, or `{"error": …}` and exits 1. Read it. Commands apply within a frame, but take the proof shot after `do` has returned, never in parallel with it.

To see the panel, shoot the window and crop:

```sh
herdr-app shot "$TMPSHOT/s.png" >/dev/null
.claude/skills/verify-herdr-buddy/panel.mjs "$TMPSHOT/s.png" "$RUN/<name>.png" <panel px>
```

`panel.mjs` crops the bottom `<panel px>` (default 160) of the shot, which is the Buddy strip, and prints JSON in logical px:

- `scale` is 2 on a Retina display.
- `panel` is `{top, height}`: where the crop starts, and the px you passed. It does not detect the strip, so pass the strip's real height.
- `pose` is the bounding box of pixels in the Pose palette, read from `mods/herdr-buddy/assets/*.svg`. The room's stills in `assets/scene/` share no color with it (`tests/art.test.mjs`), so the furniture never counts, and in a dark theme neither do the wall and floor. Measured on 2026-12-04 in a 172 px strip under a dark theme: in front of the furniture, before the room had a wall and floor, the idle box was 124 × 116 as on bare spots; with the wall and floor, the walk box was 116 × 104 and 116 × 100, the walk Pose's own sizes. With the wall and floor and the 96 px Pose, measured on 2026-12-07, the idle box was 93 × 87. A light theme whose surface is `#ffffff` breaks the box (see [`features/panel-ui.md`](features/panel-ui.md)). `left` counts from the window's left edge and `top` from the top of the crop. `null` means no Pose drawn.
- `frame` is a hash of the pixels inside `pose`. Another frame of the Pose gives another value. The Badge's corner is inside the box too, and a Pose drawn between whole pixels while it slides may also change the hash, so back a change of `frame` with the crops.

The Pose image is a square of `body` px inside a spot of `side` px. `side` is the largest multiple of 32 px that fits the strip's height: 160 px for every height from 160 to 191, and 192 px at 200. `body` is the multiple of 32 px nearest 2/3 of `side`: 96 px at 160, 128 px at 192. Each art pixel of the Pose's 32 × 32 grid is then a square of `body / 32` px, 3 px at 96, and each art pixel of the room `side / 32` px, 5 px at 160. The yard is as tall as the strip, `H` px, and starts at the window's left edge and the crop's top; the room's grid sits on its bottom. A Pose does not fill its grid. Its box in art pixels, derived from the grids in `scripts/art.mjs`, is:

| Pose | Left | Top | Width | Height | Still (first frame) |
| --- | --- | --- | --- | --- | --- |
| idle | 1 | 3–4 | 31 | 28–29 | 1, 3, 31, 29 |
| happy | 0–1 | 1–4 | 31–32 | 28–30 | 0, 2, 32, 30 |
| sleep | 1 | 2–7 | 31 | 25–30 | 1, 2, 31, 30 |
| sad | 1 | 6–7 | 31 | 25–26 | 1, 6, 31, 26 |
| walk-right | 1 | 6–7 | 29 | 22–26 | none |
| walk-left | 2 | 6–7 | 29 | 22–26 | none |
| groom | 1 | 3–4 | 31 | 28–29 | none |
| perch | 1 | 15–16 | 31 | 16–17 | none |
| eat | 1 | 9–10 | 31 | 22–23 | none |
| drink | 0 | 9–10 | 31 | 22–23 | none |
| held | 7 | 0 | 18 | 32 | 7, 0, 18, 32 |

A range covers every frame of the GIF. On spot `n`, `pose.left` is `n × side + inset + Left × body / 32`, where `inset` is `(side − body) / 2`, `side − body + 10 × side / 32` while eating and `−10 × side / 32` while drinking (`REACH_ART_PX` in `main.js`). During a Visit, add `nudge × side / 32`, where `nudge` is how many of the room's art pixels the Visit's thing (`thing` in `VISITS`) stands right of its spot's middle: the last value of its entry in `ROOM` in `lib/roam.js`. A run to a Visit ends where the Visit stands, so its last `pose.left` takes the Visit's `inset` and `nudge`, with the walk Pose's Left, and a Buddy that sits on after a Visit keeps them too. `pose.top` is `H − body + Top × body / 32`. During a Visit the Pose is drawn up by its `liftArtPx` from `VISITS` in `lib/constants.js`, counted in the room's art pixels, so `pose.top` is `H − body + Top × body / 32 − liftArtPx × side / 32`. Held up, the Pose hangs at the yard's top with its left edge `left` px into the yard, the pointer's x there minus `body / 2`, kept inside the yard's spots: `pose.left` is `left + Left × body / 32` and `pose.top` is `Top × body / 32`. Recompute the table if the art changes. Measured with Herdr 0.1.18 on a 1× display at zoom 1, in runs on 2026-12-03 and 2026-12-04: with the sleep Pose in a 172 px strip of a 2560 px wide window, `panel.mjs` printed `panel: {top: 1238, height: 172}` and `pose: {left: 20, top: 24, width: 124, height: 120}`. That matches the sleep Pose's first frame on spot 0, at 4 px per art pixel. That was before the bed, and before the Buddy was drawn at 96 px: a sleeping Buddy now lies on its bed, 4 of the room's art pixels up. Measured with Herdr 0.1.20 on a 1× display at zoom 1 on 2026-12-07, in a 183 px strip with the 96 px Pose: the idle Pose on spot 0 printed `pose: {left: 35, top: 57, width: 93, height: 87}`, its first frame at 3 px per art pixel, with its feet on the same row as before (`top + height` 144). Measured with Herdr 0.1.21 on 2026-12-11, with the yard flush and 160 px spots: in a 183 px strip the sad Pose on spot 0 printed `pose: {left: 20, top: 79, width: 124, height: 104}`, its first frame at 4 px per art pixel with its feet on the strip's bottom row (`top + height` 183), and in a 160 px strip a walk printed `top + height` 160. Measured with Herdr 0.1.21 on 2026-12-18, with the Pose at 2/3 of the side, 96 px in 160 px spots: in a 183 px strip the sleep Pose on its bed on spot 3 printed `pose: {left: 505, top: 73, width: 93, height: 90}`, its first frame at 3 px per art pixel, drawn up 4 of the room's art pixels. After a resize, `pose.top` reaches the new floor by its 140 ms `top` transition, so shoot at least 200 ms after `layout.resize`. Look at the crop too (Read the PNG): numbers do not show a wrong Pose or a missing label.

## Evidence

- `$RUN` is the proof and outlives cleanup: Doctor's JSON, each crop, and each `panel.mjs` line saved as `<name>.json`. It is outside the repo so nothing is committed by accident.
- Full window shots go only in `$TMPSHOT`. They show the person's terminals, prompts and other spaces. Never keep, attach or upload them; keep the crop.
- Prove the action and the end state: shoot before and after each step, not just at the end.
- Exercise the user path (the commands above, a synced edit), never state set from inside the mod.
- Report every journey in the map you were asked to cover. A journey you could not drive is reported as not verified with the command you tried and the reason. Never report it as passed through a different path.

## Cleanup

Restore what Doctor recorded, then drop the full shots:

```sh
herdr-app do layout.resize --id "$ID" --px <doctor panel.px>
herdr-app do layout.show --id "$ID"      # only if doctor had hidden: false
rm -rf "$TMPSHOT"
.claude/skills/verify-herdr-buddy/doctor.mjs   # must match the first run's panel
```

Leave `$RUN`. Leave the installed copy as synced; the next run's Launch overwrites it. If you edited a file in the repo only to test a reload, revert it and run the Launch rsync again. Run Cleanup after a failed attempt too. Never edit other layouts, `settings.json` or `shared.json`, and never quit the app. The one exception is the light theme check in [`features/panel-ui.md`](features/panel-ui.md): it sets `buddy-dev`'s root theme for one shot and restores the file byte for byte.

## Helpers

- `doctor.mjs`: the read-only check above. Honours `HERDR_APP_HOME`.
- `panel.mjs <shot.png> <crop.png> [panel-px]`: crop the strip, locate the Pose and hash its pixels. It reads `window.json` for the window's logical size and refuses a shot that does not match it. It assumes zoom 1 and the strip as the window's bottom block, as in `buddy-dev`. Doctor checks both.

- `agent-status.mjs <run dir> <tmp shot dir> <panel id>`: show a throwaway space, drive its reporter terminal through every Agent status, crop the panel at each step, then show the person's space again and close the throwaway one. See [`features/agent-status.md`](features/agent-status.md).

All three need only Node (no packages). Run them from the repo root.
