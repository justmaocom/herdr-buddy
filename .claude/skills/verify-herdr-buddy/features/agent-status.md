# Agent status

While Agent sync is on, the line under the care buttons names the Agent status of the shown space. Herdr ranks the agents in that space as blocked, then done, then working, then idle. The line reads `A coding agent needs you`, `A coding agent is done`, `A coding agent is working`, `Coding agents are idle` or `No coding agents here`. Blocked, done and working also set the Mood: Curious with a `?` Badge, Celebrating with a ✓ Badge and the happy Pose, and Busy with a gear Badge. Idle and no agents leave the Mood at Content. When the person shows another space, the line and the Mood follow it with no other input. With Agent sync off, the panel has no line and no agent Mood.

## Sub-features

- `agent-line` each Agent status of the shown space gives its line.
- `agent-mood` blocked, done and working give Curious, Celebrating and Busy with their Badges. Idle and no agents give Content with no Badge.
- `agent-follow` a status change, or a switch to another space, shows on the panel within a second, with no click in the panel. The `none` step is the proof for a switch: the script shows `buddy-verify` while you run it, so the space shown just before has `working`.
- `agent-look` a done turns idle once someone shows the tab of that agent, and Celebrating ends.
- `agent-width` the line shows unclipped in the 160 px strip.
- `agent-asleep` while the Buddy is asleep, the line still shows, and the Mood is Asleep.
- `agent-sync` turning Agent sync off in the settings view removes the line and the agent Mood. Turning it on brings both back.

## How to get to it (user POV)

- Look under the care buttons in the strip. The line names what the coding agents in the shown space are doing.
- Show another space. The line and the Mood change to match it.
- Click ⚙, click the button next to `Agent sync`, then click `Done`.

## Driving it with herdr-app

`agent-status.mjs` drives every status. It makes a throwaway space named `buddy-verify` with two tabs. The first tab holds a shell with no status. The second tab, named `reporter`, holds a terminal that reports each status word as OSC 7501 (`ESC ] 7501 ; state=<word> BEL`). The script shows `buddy-verify`, feeds the reporter one word at a time, and crops the panel after each word. It sets the strip to 160 px before each step's shot. At the end it shows the person's space and tab again, resizes the strip back to Doctor's `panel.px`, and closes `buddy-verify`.

Preconditions:

- The baseline in [`README.md`](./README.md) holds, and Doctor's `panel.px` is recorded.
- `key` from [Persistence](./persistence.md) shows `agentSync: true`, `sleeping: false`, and every Need above 20. Otherwise Asleep, Hungry, Thirsty, Tired, Dirty or Sad hides the agent Moods, and only the line can be checked.
- Tell the person that the shown space changes for about 30 seconds. Ask them not to switch spaces and not to click a Herdr notification until the script ends.

Steps:

1. Run the script:

   ```sh
   .claude/skills/verify-herdr-buddy/agent-status.mjs "$RUN" "$TMPSHOT" "$ID"
   ```

   It prints one JSON line per step and writes all of them to `$RUN/agent-status.json`. Each crop is `$RUN/agent-<step>.png`. `shown` lists every terminal of the shown space before the shot, as `[tab, terminal, status]`. `after` lists them again after the shot.
2. Check that every step has `valid: true`. A step is not valid when the shown space was not `buddy-verify` at the shot. If a step is not valid, run the script again.
3. Read each crop. Compare it with this table:

   | Step | Reporter status in `shown` | Line | Mood | Badge |
   | --- | --- | --- | --- | --- |
   | `none` | `null` | `No coding agents here` | Content | none |
   | `working` | `working` | `A coding agent is working` | Busy | gear |
   | `blocked` | `blocked` | `A coding agent needs you` | Curious | `?` |
   | `idle` | `done` | `A coding agent is done` | Celebrating | ✓ |
   | `done` | `done` | `A coding agent is done` | Celebrating | ✓ |
   | `looked` | `idle` | `Coding agents are idle` | Content | none |
   | `back` | the person's space | its status | its Mood | its Badge |

4. Check `agent-width` in every crop. No text of the line is clipped.
5. Remove the two finished `buddy-verify` terminals. Closing the space ends them, but `hc` keeps them in its list:

   ```sh
   hc ls --all --json | node -e 'for (const t of JSON.parse(require("fs").readFileSync(0, "utf8")).terminals) if (t.where.startsWith("buddy-verify") && t.state === "finished") console.log(t.address)' | xargs -n1 hc rm
   ```

The table is not yet measured in the strip.

`agent-sync` needs clicks. `agent-asleep` needs a sleeping Buddy, and no command makes one: the Buddy falls asleep by itself only when its Energy reaches 20. Report each one as not verified, with the reason "no click driver (no Accessibility grant)" or "the Buddy is awake". `tests/main.test.mjs` covers both against a fake host. If the person helps, keep `buddy-verify` out of it and use the space they are in:

- **Asleep.** Only while `key` shows `sleeping: true`. The line still shows, the Mood reads `Asleep`, and the Badge is Zz. A click on the cat, Feed, Water or Play wakes it, so check this before the person clicks anything but Clean.
- **Agent sync.** The person clicks ⚙, then the button next to `Agent sync` so that it reads `Off`, then `Done`. The panel has no line under the buttons. The Mood shows no Curious, Celebrating or Busy, even when the space has an agent at work. `key` shows `agentSync: false`. The person sets it back to `On` the same way, and the line and the agent Mood come back.

Neither step is measured yet in the strip.

## Gotchas

- While nobody shows its tab, an agent whose program reports `idle` after `blocked` or `done` reads `done`. The `idle` step therefore reads `done`. Only a look gives `idle`. The script shows the reporter tab, which is a look, before the `looked` step. Working followed by idle was not measured.
- Herdr shows a notification when the reporter turns blocked or done. A click on it likely shows the reporter tab, which is a look and also switches the shown space. In one run, a step after those notifications showed another space, and the reporter read `idle` too early.
- `hc send` waits while the target terminal reports `working`. The script therefore feeds the words through a FIFO in `$TMPSHOT`, not through `hc send`.
- The agent Moods rank below Asleep, a Reaction, and a Need at 20 or less. With any of those, the Mood text is not the agent Mood, but the line still shows.
- Other coding agents, this session included, change the status of their own spaces at any time. Pair every crop with the `shown` list taken at that moment.
- The script resizes the strip to 160 px for each step. It resizes the strip back to Doctor's `panel.px` before it exits, also after an error.
- While the Buddy may roam (Content or Busy, with Herdr the active window), the `none`, `working` and `looked` crops can catch it anywhere in the yard, in the walk or groom Pose. Read the Mood text and the Badge, not the Pose or its place. See [Pose motion](./pose-motion.md).
