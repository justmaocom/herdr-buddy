# Herdr Buddy

Your little coding companion. Herdr Buddy is a pixel-art cat that lives in a panel on the right of the [Herdr App](https://herdr.dev) window. You care for it, it grows through that care, and while Agent sync is on it shows what the coding agents in the shown space are doing. It only watches them and never sends anything to a terminal.

![Herdr Buddy](preview.png)

## Install

Herdr Buddy was built and tested on Herdr App 0.1.18. Later versions are untested.

Herdr docks the panel into the shown layout the first time it sees the mod folder. Herdr replaces its own layouts on every start, and a dock into one of them is untested. Show a layout of your own before you add the folder.

1. If one of Herdr's own layouts is shown, clone it. `layout.clone` also switches to the clone.

   ```sh
   herdr-app do layout.clone '{"name":"main","as":"my-layout"}'
   ```

2. Copy the mod folder into your Herdr home.

   ```sh
   git clone https://github.com/justmaocom/herdr-buddy
   cp -R herdr-buddy/mods/herdr-buddy ~/.config/herdr-app/mods/
   ```

3. Check the mod.

   ```sh
   herdr-app check ~/.config/herdr-app/mods/herdr-buddy
   ```

The panel docks on the right at 240 px. Drag its edge to resize it. It fits widths of 200 to 360 px. Hide and show it with your layout's own controls.

## Use it

Four buttons under the cat care for it. A click on the cat is the same as **Pet**.

| Button | Effect | Cooldown |
| --- | --- | --- |
| **Pet** | Happiness +5, XP +2 unless Happiness is already 100. | 5 s |
| **Feed** | Fullness +20, XP +3. Refused above 95 fullness. | 30 s |
| **Play** | Happiness +15, Energy −10, XP +5. Refused below 10 energy. | 60 s |
| **Sleep**, **Wake** | Puts the cat to bed or wakes it. Energy comes back while it sleeps. | none |

- Pet, Feed and Play are refused while the cat sleeps. A refused press shows its reason under the cat for 2 s and changes nothing.
- Fullness, Happiness and Energy drift down over time. Expect to feed the cat once or twice a day. Only the first 8 hours that Herdr is closed or hidden count. Nothing dies, and XP never goes down. Every 100 XP is one Level.
- The cat's Mood follows its Needs: Hungry, Tired or Sad when a Need is 20 or less. With Agent sync on, it is also Busy while a coding agent works, Curious while one needs you, and Celebrating when one finished while you looked elsewhere. A line under the buttons names the Agent status.
- The ⚙ opens the settings: the name, **Agent sync**, **Freeze time** (stops all change over time), **Reduced motion** (stops the 2 px bob) and **Reset**, which asks you to confirm.

[RECIPE.md](RECIPE.md) describes every state, Mood and message. [docs/herdr-buddy-SPEC.md](docs/herdr-buddy-SPEC.md) has the full rules.

## Resource use and privacy

- The mod uses no network, runs no programs (`exec` or `hc`), and never reads or writes a terminal. It has no telemetry.
- It stores one value under the key `herdr-buddy.state.v1` in Herdr's `shared.json`: the name, the three Needs, XP, whether the cat sleeps, four timestamps and the three settings. Other mods can read that key.
- It has one 60 s timer, which does nothing while the Herdr window is not visible, and one 2 s timer after each care action to clear the message.
- It writes on each accepted care action and setting change. While the window is visible, it also writes about every 20 to 30 minutes while the cat is awake, and every 2 minutes while it sleeps until Energy is full.
- The bob is Herdr's native `.loop()` animation, and it is where the idle CPU goes. **Reduced motion** turns it off.

### Idle CPU

No target is claimed. On 2026-12-03, Herdr App 0.1.18 ran on macOS 27.2 on a MacBook Pro with an Apple M2 Pro. Its window was on a 2560 × 1440 display at 75 Hz. The Buddy was awake and the panel was 240 px wide. Nothing drove the window during the run, but its other terminals kept running, and their activity is part of every number.

`top -l 61 -s 1 -pid <Herdr pid> -stats pid,cpu` sampled the %CPU of the `Herdr` process once a second. That is the figure Activity Monitor shows, where 100% is one core. Five 60 s blocks with the mod off alternated with five blocks with it on. Off is the `main` layout, which has no Buddy block. On is the same layout with the Buddy docked.

| Mod | Median %CPU over 5 minutes | Median of each minute |
| --- | --- | --- |
| Off | 12.9% | 8.4% to 17.6% |
| On | 25.6% | 22.6% to 30.5% |

The off baseline drifted during the run, so compare each pair of minutes. In all five pairs, on was 11 to 16 points above off. Three more minutes with the panel hidden kept the mod's timers running but drew nothing, and they stayed close to off. The cost is in drawing the shown panel.

A second run, after a restart, used the same method with **Reduced motion** on. In its first three pairs, on and off differed by −0.2, 0.7 and 0.3 points, which is no measurable difference. The bob is the cost, and **Reduced motion** removes it. From the fourth pair on, Herdr fell to 0.8% on both sides. The window most likely stopped drawing, so those pairs do not count.

## Develop

- The rules live in `mods/herdr-buddy/lib/` as pure functions. Run `node --test` from the repo root. It needs no install.
- The art comes from ASCII grids in `scripts/art.mjs`. Edit the grids, then run `node scripts/art.mjs` to rewrite `mods/herdr-buddy/assets/`.
- Herdr does not reload a symlinked mod folder on save. Develop in the repo, and copy the folder over after each save:

  ```sh
  rsync -a --delete --exclude jsconfig.json --exclude '*.d.ts' mods/herdr-buddy/ "${HERDR_APP_HOME:-$HOME/.config/herdr-app}/mods/herdr-buddy/"
  ```

- [GLOSSARY.md](GLOSSARY.md) defines the terms. [docs/adr/](docs/adr/) records the design decisions.

## License

[MIT](LICENSE). All art is original to this repo.
