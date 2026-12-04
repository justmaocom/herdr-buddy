# Herdr Buddy

Your little coding companion. Herdr Buddy is a pixel-art cat that lives in a strip along the bottom of the [Herdr App](https://herdr.dev) window. You care for it, it grows through that care, and while Agent sync is on it shows what the coding agents in the shown space are doing. It only watches them and never sends anything to a terminal.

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

The panel docks as a strip across the bottom of the window, 160 px tall. Drag its edge to resize it. Hide and show it with your layout's own controls. In the strip, everything sits in one row. If you move the panel to the side of your layout, where it is taller than it is wide, it lays out as one column that fits widths of 200 to 360 px.

### Upgrade from v0.1.0

Herdr docks a mod folder only once and records it in `seen.json`. A panel that v0.1.0 docked on the right therefore stays on the right after you update. To move it to the bottom, edit the layout file that holds it, `~/.config/herdr-app/layouts/<layout>.json`. Make the file's root a column whose last child is the Buddy block, the block whose `content` has `"mod": "herdr-buddy"`. Give that block `"size": {"px": 160}`. If the strip comes up at another height, drag its edge.

## Use it

Four buttons care for the cat. A click on the cat is the same as **Pet**.

| Button | Effect | Cooldown |
| --- | --- | --- |
| **Pet** | Happiness +5, XP +2 unless Happiness is already 100. | 5 s |
| **Feed** | Fullness +20, XP +3. Refused above 95 fullness. | 30 s |
| **Play** | Happiness +15, Energy −10, XP +5. Refused below 10 energy. | 60 s |
| **Sleep**, **Wake** | Puts the cat to bed or wakes it. Energy comes back while it sleeps. | none |

- Pet, Feed and Play are refused while the cat sleeps. A refused press shows its reason under the cat's Level for 2 s and changes nothing.
- Fullness, Happiness and Energy drift down over time. Expect to feed the cat once or twice a day. Only the first 8 hours that Herdr is closed or hidden count. Nothing dies, and XP never goes down. Every 100 XP is one Level.
- The cat's Mood follows its Needs: Hungry, Tired or Sad when a Need is 20 or less. With Agent sync on, it is also Busy while a coding agent works, Curious while one needs you, and Celebrating when one finished while you looked elsewhere. A line under the buttons names the Agent status.
- The cat is animated. It breathes, blinks and swishes its tail. It hops when happy, breathes under drifting Zs when asleep, and sighs and sheds a tear when sad.
- In the bottom strip, the cat roams by itself. While its Mood is Content or Busy and the Herdr window is the active window, it runs back and forth along the strip and sometimes stops to groom. A click, any other Mood or a switch to another window stops it where it is.
- The ⚙ opens the settings: the name, **Agent sync**, **Freeze time** (stops all change over time), **Reduced motion** (shows a still cat that stays in place) and **Reset**, which asks you to confirm.

[RECIPE.md](RECIPE.md) describes every state, Mood and message. [docs/herdr-buddy-SPEC.md](docs/herdr-buddy-SPEC.md) has the full rules.

## Resource use and privacy

- The mod uses no network, runs no programs (`exec` or `hc`), and never reads or writes a terminal. It has no telemetry.
- It stores one value under the key `herdr-buddy.state.v1` in Herdr's `shared.json`: the name, the three Needs, XP, whether the cat sleeps, four timestamps and the three settings. Other mods can read that key.
- It has two repeating timers. The 60 s timer does nothing while the Herdr window is not visible. The 1 s timer does nothing unless the cat is roaming, and redraws only when a run or a pause starts. After each care action, a 2 s timer clears the message.
- It writes on each accepted care action and setting change. While the window is visible, it also writes about every 20 to 30 minutes while the cat is awake, and every 2 minutes while it sleeps until Energy is full.
- Herdr plays the cat's GIFs itself and slides the cat natively while it roams. Herdr plays a GIF only while its window is the active window. **Reduced motion** shows still pictures, keeps the cat in place and starts no motion at all.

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
- The art comes from ASCII grids in `scripts/art.mjs`, with a list of timed frames for each Pose. Edit them, then run `node scripts/art.mjs` to rewrite the GIFs, the SVG stills and the Badges in `mods/herdr-buddy/assets/`.
- Herdr does not reload a symlinked mod folder on save. Develop in the repo, and copy the folder over after each save:

  ```sh
  rsync -a --delete --exclude jsconfig.json --exclude '*.d.ts' mods/herdr-buddy/ "${HERDR_APP_HOME:-$HOME/.config/herdr-app}/mods/herdr-buddy/"
  ```

- [GLOSSARY.md](GLOSSARY.md) defines the terms. [docs/adr/](docs/adr/) records the design decisions.

## License

[MIT](LICENSE). All art is original to this repo.
