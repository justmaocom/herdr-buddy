# Pose motion

The Pose is an animated drawing that loops through its frames while the Herdr window is the active window, and holds its frame while another window is active. In the strip, a Content or Busy Buddy also roams the yard. It runs to another spot at most 5 spots away, one spot per second, in the walk Pose that faces its way, then pauses on that spot. A pause is a 4 s groom one time in three, otherwise a sit of 1, 2 or 3 s in the idle Pose, and then the Buddy runs again. One run in four is instead a trip to a Visit: it lies on the cat tree's shelf, scratches the scratching board or sits in the litter box, drawn up onto the thing, then runs on. Fed, it runs to the food bowl and eats, given water it runs to the water bowl and drinks, and asleep it lies on its bed. Any other Mood or an inactive window stops the Buddy on the nearest spot, in its Mood's Pose, except that eating, drinking and the bed carry on in any Mood and the bed holds in an inactive window. The settings view hides the Buddy and stops it too. The Reduced motion setting shows a still of the Pose's first frame and stops roaming. In the strip a person can also pick the Buddy up by dragging it: it hangs by its scruff at the yard's top in the held Pose, follows the pointer along the yard and does not roam, and letting go drops it onto the nearest spot, from where it roams on.

## Sub-features

- `pose-anim` while the window is active, the Pose plays its frames.
- `pose-hold` while another window is active, the Pose holds one frame and the Buddy stays on its spot.
- `pose-asleep` while the Buddy is asleep, the sleep Pose plays on the bed, drawn 4 art pixels up, and the Buddy does not roam.
- `roam-run` a Content or Busy Buddy runs 1 to 5 spots at one spot per second, in the walk Pose for its direction, then sits for 1 to 3 s or grooms for 4 s on the spot it reached, and runs again.
- `roam-walk` the walk Pose plays its frames while it slides.
- `roam-visit` now and then a run goes to the cat tree, the scratching board or the litter box, and the Buddy shows that Visit's Pose there, drawn up onto the thing, for 6, 3 or 4 s.
- `visit-eat` after an accepted Feed, the Buddy runs to the food bowl and eats there for 4 s.
- `visit-drink` after an accepted Water, the Buddy runs to the water bowl and drinks there for 3 s.
- `pose-reduced` with Reduced motion on, the still shows, nothing moves, and the Buddy does not roam.
- `pose-held` a drag on the Buddy picks it up: the held Pose hangs at the yard's top under the pointer and the Buddy does not roam. Letting go drops it onto the nearest spot, where it sits about a second and runs on. A press let go without dragging is Pet.

## How to get to it (user POV)

- Bring the Herdr window to the front and look at the strip. The Buddy moves through its Pose. While it is Content or Busy, it runs along the yard and stops to sit or groom.
- Click another app's window. The Buddy holds still where it stands.
- Click Feed. The Buddy runs to the food bowl, left of the window, and eats.
- Click Water. The Buddy runs to the water bowl, right of the window, and drinks.
- Wait for the Buddy's Energy to come down to 20. It falls asleep by itself, runs to its bed, and the sleep Pose plays on it. When Energy is back up to 100, it wakes by itself and sits on the bed's spot. A click on it, Feed, Water or Play wakes it sooner.
- Click ⚙, click the button next to `Reduced motion` so it reads `On`, then click `Done`. The cat stands still. Set it back the same way.
- Press on the Buddy and drag it along the strip. It hangs by its scruff from the pointer. Let go, and it drops to the floor at the nearest spot.

## Driving it with herdr-app

Preconditions:

- The baseline in [`README.md`](./README.md) holds, Doctor's `panel.px` is recorded, and `key` from [Persistence](./persistence.md) is defined.
- `settings.reducedMotion` in `key` is `false`, except in the Reduced motion step.
- You know the Mood from a crop. Roaming needs Content or Busy: the Buddy awake, every Need above 20, no Reaction showing, and, while Agent sync is on, the shown space's Agent status working, idle or none. The person's Buddy decides which steps can run.
- Nothing here makes Herdr the active window or reports it. Ask the person to keep Herdr in front for every step but Hold, and to bring another app to the front for the Hold step.
- `burst <name> <shots> <gap ms> <panel px>` takes a shot every gap, then crops each one into `$RUN/<name><i>.png` and writes one `panel.mjs` line per shot, with its start time `ms`, to `$RUN/<name>.jsonl`. `show <name>` prints `ms`, `pose` and `frame` per shot. The gap of 230 ms does not divide the 500 ms walk loop, so consecutive shots land on different walk frames.

  ```sh
  burst() {
    node -e 'const { execFileSync: x } = require("child_process"); const [tmp, run, name, n, gap, px] = process.argv.slice(1);
      const wait = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, Math.max(0, ms));
      const t0 = Date.now(), ms = [];
      for (let i = 0; i < n; i++) { wait(t0 + i * gap - Date.now()); ms.push(Date.now() - t0); x("herdr-app", ["shot", `${tmp}/${name}${i}.png`], { stdio: "ignore" }); }
      for (let i = 0; i < n; i++) console.log(JSON.stringify({ ms: ms[i], ...JSON.parse(x(".claude/skills/verify-herdr-buddy/panel.mjs", [`${tmp}/${name}${i}.png`, `${run}/${name}${i}.png`, px], { encoding: "utf8" })) }));' \
      "$TMPSHOT" "$RUN" "$@" > "$RUN/$1.jsonl"
  }
  show() {
    node -e 'for (const l of require("fs").readFileSync(process.argv[1], "utf8").trim().split("\n")) { const { ms, pose: p, frame } = JSON.parse(l); console.log(ms, p && `${p.left} ${p.top} ${p.width}x${p.height}`, frame); }' "$RUN/$1.jsonl"
  }
  ```

Steps:

- **Set height.** Run `herdr-app do layout.resize --id "$ID" --px 160`, so the crops below match the strip. The numbers below are for its 160 px spots and 96 px Pose, 3 px per art pixel, and the art-pixel table in the Drive section of [`../SKILL.md`](../SKILL.md).
- **Animation.** With Herdr in front, run `burst anim 30 230 160 && show anim`. Among shots with the same `pose.left`, `frame` takes more than one value. Read two crops with different `frame` values: the Buddy's drawing differs, not only its place. Measured with Herdr 0.1.18 on a 1× display at zoom 1, in runs on 2026-12-03 and 2026-12-04: with the window active, the `frame` hash changed from shot to shot.
- **Hold.** Wait a second after the person brings another app to the front: a Buddy stopped mid-run glides to its spot for 200 ms. Then run `burst hold 20 230 160 && show hold`. Every `frame` is equal. Measured on 2026-12-04: in an inactive window, six shots in a row gave the same `frame`. Every `pose` is equal too. Measured on 2026-12-04: 11 shots over 8 s gave one `frame` and one `pose`.
- **Asleep.** Only when the stored key already has `sleeping: true` (see [Persistence](./persistence.md)): the Buddy falls asleep by itself only when its Energy reaches 20, no command puts it to sleep, and a click on it, Feed, Water or Play wakes it. Otherwise report `pose-asleep` as not verified with the reason "the Buddy is awake". With Herdr in front, run `burst asleep 30 230 160 && show asleep`. Every `pose.left` is equal, at `25 + 160 × n` for the bed's spot `n` (the bed stands 2 of the room's art pixels left of its spot's middle), and the crop shows the Buddy lying on the bed. `pose.width` is 93, `pose.height` is between 75 and 90, `pose.top` is between 50 and 65 (the sleep Pose 4 of the room's art pixels up), and `frame` takes more than one value. The same holds with another app in front, except that `frame` holds. The box on spot 0 was measured once, before the bed (see the Drive section of [`../SKILL.md`](../SKILL.md)). The burst on the bed is not yet measured.
- **Feed.** It needs a click. Without the person, report `visit-eat` as not verified with the reason "no click driver (no Accessibility grant)". `tests/main.test.mjs` covers it against a fake host. If the person clicks Feed with Herdr in front, `burst feed 40 230 160 && show feed` shows a run that ends on the spot left of the window over the bowls, then for 4 s the eat Pose there, reaching past the spot's right edge in front of the food bowl: `pose.left` `122 + 160 × n`, `pose.width` 93, `pose.top` 91 to 94 and `pose.height` 66 to 69. The run's last shot is within 6 px of that `pose.left`, since only the Poses' Left differs, and no 200 ms glide follows. In a Mood that does not roam, `pose.left` stays put after the 4 s. Not yet measured.
- **Water.** It needs a click. Without the person, report `visit-drink` as not verified with the reason "no click driver (no Accessibility grant)". `tests/main.test.mjs` covers it against a fake host. If the person clicks Water with Herdr in front, `burst water 40 230 160 && show water` shows a run that ends on the spot right of the window over the bowls, then for 3 s the drink Pose there, reaching past the spot's left edge in front of the water bowl: `pose.left` `160 × n − 45`, `pose.width` 93, `pose.top` 91 to 94 and `pose.height` 66 to 69. As with Feed, the run ends within 6 px of it with no glide, and a Mood that does not roam leaves it there after the 3 s. Not yet measured.
- **Run.** With Herdr in front and a Content or Busy Buddy, run `key > "$RUN/roam-key.json"`, then `burst roam 90 230 160 && show roam`. The 90 shots span about 21 s, more than the longest pause and run back to back (4 s and 5 s). The code predicts the list below. Measured on 2026-12-04, in a 172 px strip, over one 18 s burst: the Pose moved 358 px in 2.79 s in even steps (spec §11), stood on `pose.left` 276, 404 and 532 with `pose.width` 124, ran with `pose.width` 116, sat for 2 s twice and groomed for 4 s once. That was before the Buddy was drawn at 96 px. The last two items are not yet measured.
  - On a spot, `pose.width` is 93 and `pose.left` is `35 + 160 × n`. Idle and groom have the same box, so read the crops to tell a sit from a groom.
  - During a run, `pose.width` is 87 and `pose.left` changes by about 160 px for each 1000 ms of `ms`. It grows in `walk-right` and shrinks in `walk-left`. The crop shows the Buddy facing the way it moves.
  - A run lasts 1 to 5 s and ends on a spot 1 to 5 spots away. A sit lasts 1, 2 or 3 s and a groom 4 s, each within one shot gap. Then the next run starts.
  - One new run in four is a trip instead, of any length, and ends on a Visit's spot: perch on the cat tree, scratch on the scratching board, litter in the litter box. There the crop shows the Visit's Pose drawn up onto its thing, for 6, 3 or 4 s, and `pose.top` is 19 to 22, 52 to 61 or 43 to 46 (see the lift rule in [`../SKILL.md`](../SKILL.md)). `pose.left` is `35 + 160 × n` on the cat tree and in the litter box, and `42 + 160 × n` to `45 + 160 × n` on the scratching board, which stands 2 of the room's art pixels right of its spot's middle. A burst may hold no trip. Measured on 2026-12-07 in a 160 px strip with Herdr 0.1.20, before the Buddy was drawn at 96 px: a perch with `pose.top` 4 for about 6 s and a scratch with `pose.top` 8 to 20 for about 3 s, each followed by a run that moved in even steps, and a litter trip drawn up 24 px for 4 s. The run after a litter trip is not yet measured.
  - The Pose stays in the yard, left of the Buddy's name.
  - `key | cmp - "$RUN/roam-key.json"` matches afterward, unless a minute tick wrote in between: roaming writes nothing.
- **Walk.** Read the run shots of the Run step: the ones where `pose.width` is 87 and `pose.left` moves. Within one run, `frame` takes more than one value. `pose.height` also takes more than one value between 66 and 78 (22 to 26 art pixels): the walk frames differ in height, and a change of place alone cannot change it. Read two run crops with different `frame` values: the legs differ. Measured on 2026-12-04 (spec §11): shots 0.2 s apart showed six different pictures of the running Buddy while it moved, in an order that repeated every 1.0 s. The heights come from the art and are not yet measured.
- **Pick up.** It needs a press and a drag. Without the person, report `pose-held` as not verified with the reason "no click driver (no Accessibility grant)". `tests/main.test.mjs` covers it against a fake host. If the person drags the Buddy with Herdr in front, `burst held 20 230 160 && show held` shows the held Pose while they hold it: `pose.top` 0, `pose.width` 54 and `pose.height` 96, with `pose.left` following the pointer. After they let go, `pose.left` is `35 + 160 × n` for the spot nearest where it hung, with `pose.width` 93 in the idle Pose, and it runs on within about a second. `key` matches before and after: picking up writes nothing. Not yet measured.
- **Reduced motion.** It needs clicks, and the key must not be written from outside. Without the person, report `pose-reduced` as not verified with the reason "no click driver (no Accessibility grant)". `tests/main.test.mjs` covers it against a fake host. If the person helps, they click ⚙, then the button next to `Reduced motion` so it reads `On`, then `Done`. `settings.reducedMotion` in the key (see [Persistence](./persistence.md)) is `true`. With Herdr in front, run `burst reduced 20 230 160 && show reduced`. Every `frame` and every `pose` is equal, and the box is the Pose's still in the art-pixel table. The crop shows a Mood Pose, never a walk or a groom. Then the person sets it back to `Off` the same way, and `burst reduced-off 30 230 160` gives more than one `frame` again. Measured on 2026-12-04 with the person clicking, in a 172 px strip with Herdr in front: with the setting on, 23 shots over 17 s gave one `frame` and one `pose`, the idle still on spot 9. With it off again, the Buddy ran within 3 s.
- **Restore.** Run `herdr-app do layout.resize --id "$ID" --px <doctor panel.px>`. `doctor.mjs` exits 0 with the recorded `panel`.

## Gotchas

- If every `frame` in a burst is equal, read `settings.reducedMotion` in the stored key first (see [Persistence](./persistence.md)): `true` means the still shows on purpose. With `false`, the Herdr window was most likely not active, which is the Hold case, not a broken GIF.
- `frame` hashes every pixel inside `pose`, the Badge's corner included. A Pose drawn between whole pixels while it slides may change the hash with no new frame. Back a change with `pose.height` or the crops.
- Runs and pauses last whole seconds. Read `ms`, not the shot index: a shot that takes longer than the gap delays the next one.
- Each run picks its spot at random, and each copy of the panel roams on its own. A burst cannot predict where the Buddy goes, only check each run and pause against the rules above.
- A hot reload puts an awake Buddy back on spot 0 and a sleeping one on its bed. Its place in the yard is not stored.
- A burst keeps one full window shot per shot in `$TMPSHOT` until Cleanup.
- A burst samples the motion. It cannot judge smoothness, which needs a person watching.
- Nothing here is measured on a 2× display. There `pose` stays in logical px, and one art pixel of a 96 px Pose covers 6 physical px.
- Only the strip roams. A tall panel shows its Pose in place and fails Doctor, so this file does not cover it.
- Delete nothing but `$TMPSHOT`: the crops and the `.jsonl` files in `$RUN` are the proof.
