# Herdr Buddy

Your little coding companion. Herdr Buddy is a pixel-art cat that lives in a strip along the bottom of the [Herdr App](https://herdr.dev) window. You care for it, it grows through that care, and while Agent sync is on it shows what the coding agents in the shown space are doing. It only watches them and never sends anything to a terminal.

![Herdr Buddy](preview.png)

## Install

Herdr Buddy was built and tested on Herdr App 0.1.18. Later versions are untested, except for the ⌘⇧B key, which was tested on 0.1.20.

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

4. Add the key from [`keys.json`](keys.json) to the `global` section of `~/.config/herdr-app/keys.json`. ⌘⇧B then hides the panel and shows it again. It is a macOS key. On Linux and Windows, bind a key of your own to the same action.

   ```json
   "cmd-shift-b": "mod.open:herdr-buddy"
   ```

The panel docks as a strip across the bottom of the window, 160 px tall. Drag its edge to resize it. Hide and show it with ⌘⇧B or with your layout's own controls. In the strip, everything sits in one row. If you move the panel to the side of your layout, where it is taller than it is wide, it lays out as one column that fits widths of 200 to 360 px.

An install older than v0.2.1 gets the key the same way: copy the mod folder again, then add the key.

### Upgrade from v0.1.0

Herdr docks a mod folder only once and records it in `seen.json`. A panel that v0.1.0 docked on the right therefore stays on the right after you update. To move it to the bottom, edit the layout file that holds it, `~/.config/herdr-app/layouts/<layout>.json`. Make the file's root a column whose last child is the Buddy block, the block whose `content` has `"mod": "herdr-buddy"`. Give that block `"size": {"px": 160}`. If the strip comes up at another height, drag its edge.

## Use it

Four buttons care for the cat, and a click on the cat is **Pet**. In the bottom strip you can also pick the cat up: press on it and drag, and it hangs long and limp by its scruff from the pointer. Let go and it drops to the floor at the nearest spot, then roams on.

| Care | Effect | Cooldown |
| --- | --- | --- |
| **Pet** (click the cat) | Happiness +5, XP +2 unless Happiness is already 100. | 5 s |
| **Feed** | Fullness +20, XP +3. Refused above 95 fullness. In the bottom strip the cat runs to its food bowl and eats. | 30 s |
| **Water** | Hydration +25, XP +3. Refused above 95 hydration. In the bottom strip the cat runs to its water bowl and drinks. | 30 s |
| **Play** | Happiness +15, Energy −10, XP +5. Refused below 10 energy. | 60 s |
| **Clean** | Cleans the litter box: Cleanliness back to 100, XP +3. Refused above 95 cleanliness. Works while the cat sleeps and leaves it asleep. | none |

- The cat sleeps by itself. When its Energy is down to 20 it falls asleep, and it wakes when Energy is back up to 100, about 2 h 40 min later. Energy comes back while it sleeps. In the bottom strip it sleeps in its bed.
- Pet, Feed, Water and Play wake a sleeping cat and work as usual. Woken at 20 Energy or less, it falls asleep again a minute later. Clean leaves it asleep. A refused press shows its reason under the cat's Level for 2 s and changes nothing, so a sleeping cat sleeps on.
- Fullness, Hydration, Happiness, Energy and Cleanliness drift down over time. Cleanliness is the litter box, and it holds while the cat sleeps. While Cleanliness is 20 or less, the box looks dirty and Happiness drops twice as fast. Expect to feed the cat once or twice a day, to give it water about twice a day and to clean the box about once a day. Only the first 8 hours that Herdr is closed or hidden count. Nothing dies, and XP never goes down. Every 100 XP is one Level.
- The cat's Mood follows its Needs: Hungry, Thirsty, Dirty or Sad when a Need is 20 or less. Low Energy puts it to sleep, so it shows Tired only while it is still awake at 20 Energy or less. That lasts about a minute after a Play takes it there or a care action wakes it, or as long as **Freeze time** keeps it awake. With Agent sync on, it is also Busy while a coding agent works, Curious while one needs you, and Celebrating when one finished while you looked elsewhere. A line under the buttons names the Agent status.
- The cat is animated. It breathes, blinks and swishes its tail. It hops when happy, breathes under drifting Zs when asleep, and sighs and sheds a tear when sad.
- In the bottom strip, the cat roams by itself. While its Mood is Content or Busy and the Herdr window is the active window, it runs back and forth along the strip and sometimes stops to groom. The strip is its room, with a warm wall and a wooden floor that follow a light or a dark theme: a window over a food bowl and a water bowl, a litter box, a cat tree, a scratching board under a framed picture, cardboard boxes, a plant under a wall clock, a cat bed under a shelf, a floor lamp and a bookcase. A narrow window shows fewer of them. A click, any other Mood or a switch to another window stops it where it is. A cat you hold up does not roam, and once dropped it roams on from where it lands.
- The cat uses its room. Now and then it goes by itself to lie on the cat tree, scratch the scratching board or sit in the litter box. Fed, it runs to the food bowl and eats. Given water, it runs to the water bowl and drinks. Asleep, it runs to its bed and stays there until it wakes, even after a reload. With no room to go there, it eats, drinks or sleeps where it is.
- The ⚙ opens the settings: the name, **Agent sync**, **Freeze time** (stops all change over time), **Reduced motion** (shows a still cat that stays in place) and **Reset**, which asks you to confirm.

[RECIPE.md](RECIPE.md) describes every state, Mood and message. [docs/herdr-buddy-SPEC.md](docs/herdr-buddy-SPEC.md) has the full rules.

## Resource use and privacy

- The mod uses no network, runs no programs (`exec` or `hc`), and never reads or writes a terminal. It has no telemetry.
- The key opens the mod as a 1 px overlay that runs Herdr's `layout.toggle` on the panel and closes itself at once. That is the only command the mod runs.
- It stores one value under the key `herdr-buddy.state.v1` in Herdr's `shared.json`: the name, the five Needs, XP, whether the cat sleeps, six timestamps and the three settings. Other mods can read that key.
- It has two repeating timers. The 60 s timer does nothing while the Herdr window is not visible. The 1 s timer does nothing unless the cat is moving in the strip, and redraws only when a run, a pause or a visit starts. After each care action, a 2 s timer clears the message.
- It writes on each accepted care action and setting change. While the window is visible, it also writes about every 7 minutes on average while the cat is awake, every 2 minutes while it sleeps, and once each time it falls asleep or wakes.
- Herdr plays the cat's GIFs itself and slides the cat natively while it roams. Herdr plays a GIF only while its window is the active window. **Reduced motion** shows still pictures, keeps the cat in place and starts no motion at all.

### Idle CPU

No target is claimed, and this build has not been measured yet.

v0.1.0 was measured on 2026-12-03 with `top -l 61 -s 1 -pid <Herdr pid> -stats pid,cpu`, in alternating minutes with the mod off and on. Its 2 px bob was a native loop that redrew the panel on every display frame. While the panel was shown, it cost 11 to 16 points of one core. That loop is gone.

What moves now is a GIF per Pose, a `left` transition while the cat runs or is held up, and a `top` transition when it is picked up or dropped. Herdr plays a GIF only while its window is the active window. While another app is in front, the Pose holds its frame: six shots in a row on 2026-12-04 showed the same pixels. In the active window the frames change from shot to shot.

What a playing Pose costs in the active window is not measured. The same method applies, with the Buddy block hidden for the off minutes and the Herdr window active and untouched throughout. **Reduced motion** shows stills and stops roaming, so nothing in the panel moves.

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
