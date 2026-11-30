# Pose motion

The Pose bobs up and down by 2 px on a native loop, about once every 1.6 s while the Buddy is awake and once every 3.2 s while it is asleep. The Reduced motion setting turns it off.

## Sub-features

- `bob-loop` the Pose's top edge swings 2 px while bobbing.
- `bob-asleep` while the Buddy is asleep, the swing takes 3.2 s.
- `bob-reduced` with Reduced motion on, the Pose stands still.

## How to get to it (user POV)

- Look at the panel: the cat bobs by default.
- Click Sleep under the cat; the bob slows. Click Wake to wake it.
- Click ⚙, click the button next to `Reduced motion` so it reads `On`, then click `Done`. The cat stands still. Set it back the same way.

## Driving it with herdr-app

Preconditions:

- The baseline in [`README.md`](./README.md) holds, Doctor's `panel.px` is recorded, and you know whether the Buddy is awake (the toggle reads `Sleep`) or asleep (`Wake`). Bob loop needs it awake and Asleep needs it asleep; the person's Buddy decides which one runs.

- **Set width.** Run `herdr-app do layout.resize --id "$ID" --px 240`, so the crops below match the panel.
- **Bob loop.** Take a burst of 60 shots (about 2.8 s, more than one 1.6 s period) and crop each. Run `for i in $(seq -w 60); do herdr-app shot "$TMPSHOT/bob$i.png" >/dev/null; done; for i in $(seq -w 60); do .claude/skills/verify-herdr-buddy/panel.mjs "$TMPSHOT/bob$i.png" "$RUN/bob$i.png"; done > "$RUN/bob.jsonl"`, then `node -e 'const t=require("fs").readFileSync(process.argv[1],"utf8").trim().split("\n").map(l=>JSON.parse(l).pose.top);console.log(t.join(" "),"range",Math.max(...t)-Math.min(...t))' "$RUN/bob.jsonl"`. `pose.top` moves smoothly through a range of 2 (±0.5), both falling and rising within the burst; `pose.width` and `pose.height` stay constant. Measured on 2026-11-29 at 240 px on a 2× display: tops between 447 and 449, plateaus about 1.7 s apart.
- **Asleep.** Only when the stored key already has `sleeping: true` (see [Persistence](./persistence.md)): putting the Buddy to sleep needs a click. Otherwise report `bob-asleep` as not verified with the reason "no click driver (no Accessibility grant)". Take a burst of 220 shots with a timestamp each (a shot takes about 28 ms at 1×, so this spans about 6 s, more than one 3.2 s period): `node -e 'const {execFileSync}=require("child_process");const t0=Date.now(),ts=[];for(let i=0;i<220;i++){ts.push(Date.now()-t0);execFileSync("herdr-app",["shot",`${process.argv[1]}/sleep${String(i).padStart(3,"0")}.png`],{stdio:"ignore"})}require("fs").writeFileSync(process.argv[2],ts.join("\n"))' "$TMPSHOT" "$RUN/bob-asleep-ms.txt"; for f in "$TMPSHOT"/sleep*.png; do .claude/skills/verify-herdr-buddy/panel.mjs "$f" /dev/null; done > "$RUN/bob-asleep.jsonl"`. Pair line N of the two files and list the times the Pose reaches its highest and its lowest position (the smallest and the largest `pose.top`). Consecutive highs, and consecutive lows, come about 3.2 s apart. Measured on 2026-11-30 at 240 px on a 1× display: tops 58 to 60, highs at 88 and 3297 ms, lows at 1711 and 4897 ms.
- **Reduced motion.** It needs clicks, and the key must not be written from outside. Without the person, report `bob-reduced` as not verified with the reason "no click driver (no Accessibility grant)". `tests/main.test.mjs` covers it against a fake host. If the person helps, they click ⚙, then the button next to `Reduced motion` so it reads `On`, then `Done`. `settings.reducedMotion` in the key (see [Persistence](./persistence.md)) is `true`. Run the Bob loop step with `bob-reduced` in place of `bob` in its file names. Every `pose.top` is equal. Then the person sets it back to `Off` the same way, and a second burst shows a range of 2 again.
- **Restore.** Run `herdr-app do layout.resize --id "$ID" --px <doctor panel.px>`. `doctor.mjs` exits 0 with the recorded `panel`.

## Gotchas

- A shot takes about 47 ms on a 2× display and about 28 ms at 1×. A burst shorter than one period (1.6 s awake, 3.2 s asleep) comes out short of a range of 2 even when the loop is fine, so size the burst to the display. The burst samples the loop; it cannot judge smoothness, which needs a person watching.
- On a 2× display the top moves in 0.5 steps (one physical pixel), so expect intermediate values, not two levels.
- If every `pose.top` is equal, read `settings.reducedMotion` in the stored key first (see [Persistence](./persistence.md)): `true` means the bob is off on purpose, not that the loop broke.
- Delete nothing but `$TMPSHOT`: the crops, `bob.jsonl`, `bob-asleep.jsonl` and `bob-asleep-ms.txt` in `$RUN` are the proof.
