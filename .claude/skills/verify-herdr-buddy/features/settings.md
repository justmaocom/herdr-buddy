# Settings

Clicking ⚙ at the top right of the strip swaps the panel body for the settings view. The view keeps the strip's one row, with no title and ⚙ last. It shows a `Name` field with ✓ and ✕ to its right and a note line under it, an On/Off button for each of `Agent sync`, `Freeze time` and `Reduced motion`, a `Reset` button and `Done`. Enter in the field or ✓ saves the name, or the note line says why the name was refused. ✕ puts the stored name back in the field and writes nothing. `Reset` asks first with a prompt that names the Buddy, plus `Confirm reset` and `Cancel`. Clicking ⚙ again or `Done` returns to the panel. Every change writes the stored key at once.

## Sub-features

- `settings-open` ⚙ shows the settings view, and ⚙ or `Done` shows the panel again.
- `settings-layout` the settings view fits the 160 px strip with nothing clipped.
- `settings-keyboard` the Name field takes the keyboard only when clicked, and gives it up after a saved name.
- `settings-rename` Enter or ✓ saves a trimmed name of 1 to 24 characters. An empty or too long name shows its reason and writes nothing. ✕ restores the stored name, clears the note and writes nothing.
- `settings-toggles` each button flips its setting in the key and its On/Off text.
- `settings-freeze` the stored Needs do not change while Freeze time is on, and time counts again from the moment it is turned off.
- `settings-reset` `Reset` and `Cancel` write nothing, and leaving the view disarms `Reset`. `Confirm reset` writes a fresh Buddy.
- `settings-persist` a hot reload and a layout switch keep the name and the settings.

## How to get to it (user POV)

- Click ⚙ at the top right of the panel.
- Click the Name field, type a name and press Enter or click ✓. Click ✕ to drop the typed text.
- Click the On or Off button next to a setting.
- Click `Reset`, then `Cancel` or `Confirm reset`.
- Click `Done` or ⚙ to go back to the panel.

## Driving it with herdr-app

No command reaches the settings view. Report each step the person does not click as not verified, with the reason "no click driver (no Accessibility grant)". The person can click through the script below while you shoot and read the key after each step.

Preconditions:

- The baseline in [`README.md`](./README.md) holds, and Doctor's `panel.px` is recorded.
- `key` from [Persistence](./persistence.md) is defined. Wait about a second after each click before you call it.
- `named` prints the parts of the key that the settings view changes:

  ```sh
  named() { key | node -e 'const s = JSON.parse(require("fs").readFileSync(0, "utf8")); console.log(JSON.stringify({ name: s.buddy.name, settings: s.settings }))'; }
  ```

- Run `named > "$RUN/settings-before.json"` and `key > "$RUN/settings-key-before.json"`. The Restore step returns the Buddy to `settings-before.json`.

Steps:

- **Open.** Run `herdr-app do layout.resize --id "$ID" --px 160`. The person clicks ⚙. Shoot and crop into `settings-open.png` at 160. The row has no title, the field holds the stored name, and each button's On or Off matches `settings` in the key. Then the person clicks ⚙ again, and the panel is back. Then they click ⚙ once more.
- **Layout.** With the settings view open, shoot and crop into `settings-160.png` at 160. From left to right, the crop shows the Name block, the three settings with their buttons, `Reset` and `Done`, with ⚙ last. No text is clipped, nothing scrolls, and the field row has ✓ and ✕ unclipped at its right. The strip stays at 160 for the later steps, so crop them at 160. Measured on 2026-12-04 in a 172 px strip, with the person clicking: the row showed in this order with nothing clipped and no scrollbar. Not yet measured at 160 px.
- **Keyboard.** Before clicking the field, the person types one letter. It does not appear in the field. Then the person clicks the Name field and types one letter. The letter appears in the field and not in the terminal they last used. They delete it again.
- **Rename refused.** The person clears the field and presses Enter. The note reads `Enter a name`. Then they type or paste `abcdefghijklmnopqrstuvwxy` (25 letters) and press Enter. The note reads `24 characters at most`. After each step, `named | cmp - "$RUN/settings-before.json"` matches.
- **Rename saved.** The person replaces the text in the field with `  Kuro  `, spaces included, and presses Enter. The note reads `Name saved`, and `named` shows `"name":"Kuro"`. `lastUpdatedAt` in `key` equals the value in `settings-key-before.json`, unless a minute tick wrote in between. The next letter the person types does not appear in the field.
- **Rename with ✓.** The person clicks the field, replaces the text with `Momo` and clicks ✓. The note reads `Name saved`, `named` shows `"name":"Momo"`, and the next letter the person types does not appear in the field.
- **Rename cancelled with ✕.** Run `named > "$RUN/settings-named.json"`. The person clicks the field, replaces the text with `Zed` and clicks ✕. The field reads `Momo` again, the note line is empty, `named | cmp - "$RUN/settings-named.json"` matches, and the next letter the person types does not appear in the field.
- **Toggles.** The person clicks `Agent sync` and `Reduced motion` once each. After each click, `named` shows that one setting flipped, and the button text flipped between `On` and `Off`. Leave both settings flipped for the Persist step. `pose-reduced` in [Pose motion](./pose-motion.md) checks what Reduced motion does to the Pose.
- **Freeze.** If `Freeze time` reads `On`, the person clicks it once so it reads `Off`. Then the person clicks `Freeze time` so it reads `On`, and `named` shows `"freezeTime":true`. Run `key > "$RUN/freeze-on.json"`. Wait at least 3 minutes. While you wait, `key | cmp - "$RUN/freeze-on.json"` keeps matching. The person clicks `Freeze time` so it reads `Off`, and you run `key > "$RUN/freeze-off.json"`. Compare the stored fractional Needs, not the bars: `node -e 'const [a, b] = process.argv.slice(1).map((f) => JSON.parse(require("fs").readFileSync(f, "utf8")).buddy); console.log(["fullness", "hydration", "happiness", "energy", "cleanliness"].every((n) => a[n] === b[n]), b.lastUpdatedAt - a.lastUpdatedAt)' "$RUN/freeze-on.json" "$RUN/freeze-off.json"`. It prints `true` and the wait in ms, give or take the click delays. `lastUpdatedAt` in `freeze-off.json` falls within a second of the Off click.
- **Reset, cancelled.** The person clicks `Reset`. The view shows `Reset <name>? Everything starts over.` with `Confirm reset` and `Cancel`. Shoot and crop into `settings-armed.png` at 160, and check that the prompt and both buttons show unclipped. The person clicks `Cancel`, and `Reset` shows again. Then they click `Reset`, ⚙, and ⚙ again. The view shows `Reset`, not `Confirm reset`. `named` is unchanged through all of this. Never ask for `Confirm reset`, because it wipes the person's real Buddy. `tests/main.test.mjs` covers it. If the person chooses to reset anyway, `key` then shows Mochi, Needs 80, XP 0, the default settings and a `lastUpdatedAt` within a second of the click.
- **Persist.** Run `named > "$RUN/settings-changed.json"`. Run the Reload step in [Persistence](./persistence.md) (the `Feed` → `Feed!` label edit and the Launch rsync), then `named | cmp - "$RUN/settings-changed.json"`. Run `herdr-app do layout.switch --name main`, then `herdr-app do layout.switch --name buddy-dev`, and compare again. A restart is the person's call, as in Persistence.
- **Restore.** The person opens ⚙ and renames the Buddy back to its name in `settings-before.json`, then sets each button back. `named | cmp - "$RUN/settings-before.json"` matches. Run `herdr-app do layout.resize --id "$ID" --px <doctor panel.px>`, and `doctor.mjs` exits 0.

## Gotchas

- Only Enter or ✓ saves the name. `Done` or ⚙ drops text that was not sent, and the next visit shows the stored name again.
- The minute tick moves `lastUpdatedAt` and the Needs between two reads. Compare the name and the settings with `named`, and compare the Needs only across a Freeze time window, where no tick writes.
- Turning Freeze time on first applies the whole minutes since the last write, then sets `lastUpdatedAt` to the click. The Needs in `freeze-on.json` can therefore sit a little below the ones in `settings-key-before.json`.
- `Agent sync` also removes or brings back the Agent status line and the agent Moods. `agent-sync` in [Agent status](./agent-status.md) checks that.
- A hot reload closes the settings view, and the panel shows its usual body. That is not a lost setting.
- The script changes the person's real Buddy. Always end with Restore, and never write the key yourself.
