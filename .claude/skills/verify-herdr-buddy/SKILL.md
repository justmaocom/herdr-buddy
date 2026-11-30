---
name: verify-herdr-buddy
description: Drive the herdr-buddy mod in the person's running Herdr window (the docked right panel in the buddy-dev layout) and capture proof that a change works there, not only in `node --test`. Use after changing anything under mods/herdr-buddy/ (main.js, assets, lib wiring), or when asked to check the panel, the Pose, its size or its motion in the real app.
---

# Verify herdr-buddy in the running app

herdr-buddy is a Herdr mod: a panel docked on the right of the `buddy-dev` layout that draws the Buddy (see `GLOSSARY.md`). The surface is the panel inside the Herdr desktop window. The harness is the `herdr-app` CLI (`status`, `do`, `shot`, `check`) plus three scripts in this folder. Feature recipes are in [`features/README.md`](features/README.md).

## Read this first: you are driving the person's own window

- There is one Herdr window, the one this session and the person work in. Isolation is untested: herdr-core's config lives outside the app home, so a second `HERDR_APP_HOME` would likely share the person's terminals. Treat the window as shared. Never launch bare `herdr-app`, and never quit, close, restart or signal the app or `hc`.
- One installed copy at `~/.config/herdr-app/mods/herdr-buddy` serves every checkout. Runs are not parallel-safe across worktrees or agents: whoever synced last owns the panel. Doctor catches a copy that is not yours.
- No clicks. Herdr has no command that clicks inside a mod, and synthetic input needs an Accessibility grant the person has not given. Anything only a click reaches (today the care buttons, clicking the Buddy, the settings view behind ⚙, and what follows from them: the message line, a Reaction, the Wake label, a rename or a toggle) is reported as not verified, with that reason. Do not add mod commands or test hooks to reach it.
- The panel reads and writes the person's real Buddy in `shared("herdr-buddy.state.v1")`, saved in `shared.json`. Read that key as evidence; never write or reset it. A sync reloads the panel, and the reload writes the key once if it was absent or malformed.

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

Read-only. It checks that the window answers, the shown layout is `buddy-dev`, zoom is 1, no window errors and no overlay, the Buddy block exists and is shown, and the installed copy matches this checkout by content. It prints `panel: {id, px, hidden}`. Keep that output: Cleanup restores it. Run Doctor before driving and whenever anything looks off. Exit 1 lists every failed check.

## Drive

Every action is an app command a person can also run from the palette (⌘⇧P). Get the block id from Doctor's `panel.id` (it is generated on first dock):

```sh
ID=$(.claude/skills/verify-herdr-buddy/doctor.mjs | node -e 'process.stdin.on("data",d=>console.log(JSON.parse(d).panel.id))')
herdr-app do layout.resize --id "$ID" --px 200   # drag the panel edge
herdr-app do layout.hide --id "$ID"              # the layout's hide control
herdr-app do layout.show --id "$ID"
```

`do` prints `{"ok": true}` on success, or `{"error": …}` and exits 1. Read it. Commands apply within a frame, but take the proof shot after `do` has returned, never in parallel with it.

To see the panel, shoot the window and crop:

```sh
herdr-app shot "$TMPSHOT/s.png" >/dev/null
.claude/skills/verify-herdr-buddy/panel.mjs "$TMPSHOT/s.png" "$RUN/<name>.png" <panel px>
```

`panel.mjs` crops the rightmost `<panel px>` (default 240) of the shot, which is the Buddy dock, and prints JSON in logical px: `scale` (2 on a Retina display), `panel`, and `pose` (the bounding box of pixels in the Pose palette, read from `mods/herdr-buddy/assets/*.svg`; `null` means no Pose drawn). The cat fills 18 of the 20 viewBox columns and 19 rows, and the Pose image is the panel width minus 32 (16 px padding each side). So a shown Pose has `pose.width ≈ 0.9 × (px − 32)` and `pose.height ≈ 0.95 × (px − 32)`, within 1 px. The sad Pose spans 18 rows (head lowered), so its height is `0.9 × (px − 32)`. Look at the crop too (Read the PNG): numbers do not show a wrong Pose or a missing label.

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
- `panel.mjs <shot.png> <crop.png> [panel-px]`: crop the dock and locate the Pose. It reads `window.json` for the window's logical size and refuses a shot that does not match it. It assumes zoom 1 and the dock as the rightmost block, as in `buddy-dev`.

- `agent-status.mjs <run dir> <tmp shot dir> <panel id>`: show a throwaway space, drive its reporter terminal through every Agent status, crop the panel at each step, then show the person's space again and close the throwaway one. See [`features/agent-status.md`](features/agent-status.md).

All three need only Node (no packages). Run them from the repo root.
