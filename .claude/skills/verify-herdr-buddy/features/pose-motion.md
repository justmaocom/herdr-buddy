# Pose motion

The Pose bobs up and down by 2 px on a native loop, about once every 1.6 s. A button under the Pose turns the bob off (`Stop bob`) and back on (`Bob`).

## Sub-features

- `bob-loop` the Pose's top edge swings 2 px while bobbing.
- `bob-toggle` the button stops and restarts the bob and swaps its label.

## How to get to it (user POV)

- Look at the panel: the cat bobs by default.
- Click `Stop bob` under the cat; click `Bob` to start again.

## Driving it with herdr-app

Preconditions:

- The baseline in [`README.md`](./README.md) holds, Doctor's `panel.px` is recorded, and the button reads `Stop bob`.

- **Set width.** Run `herdr-app do layout.resize --id "$ID" --px 240`, so the crops below match the panel.
- **Bob loop.** Take a burst of 60 shots (about 2.8 s, more than one 1.6 s period) and crop each. Run `for i in $(seq -w 60); do herdr-app shot "$TMPSHOT/bob$i.png" >/dev/null; done; for i in $(seq -w 60); do .claude/skills/verify-herdr-buddy/panel.mjs "$TMPSHOT/bob$i.png" "$RUN/bob$i.png"; done > "$RUN/bob.jsonl"`, then `node -e 'const t=require("fs").readFileSync(process.argv[1],"utf8").trim().split("\n").map(l=>JSON.parse(l).pose.top);console.log(t.join(" "),"range",Math.max(...t)-Math.min(...t))' "$RUN/bob.jsonl"`. `pose.top` moves smoothly through a range of 2 (±0.5), both falling and rising within the burst; `pose.width` and `pose.height` stay constant. Measured on 2026-11-29 at 240 px on a 2× display: tops between 447 and 449, plateaus about 1.7 s apart.
- **Restore.** Run `herdr-app do layout.resize --id "$ID" --px <doctor panel.px>`. `doctor.mjs` exits 0 with the recorded `panel`.
- **Bob toggle.** Not drivable: clicking the button needs a click driver. Report `bob-toggle` as not verified with the reason "no click driver (no Accessibility grant)".

## Gotchas

- A shot takes about 47 ms. Fewer than about 35 shots cover less than one period, and the range comes out short of 2 even when the loop is fine. The burst samples the loop; it cannot judge smoothness, which needs a person watching.
- On a 2× display the top moves in 0.5 steps (one physical pixel), so expect intermediate values, not two levels.
- If every `pose.top` is equal, check the crop for the button label first: `Bob` means the bob was turned off by a click, not that the loop broke.
- Delete nothing but `$TMPSHOT`: the 60 crops and `bob.jsonl` in `$RUN` are the proof.
