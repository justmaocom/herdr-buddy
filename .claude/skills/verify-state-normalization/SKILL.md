---
name: verify-state-normalization
description: Check that loading the stored Buddy (normalizeState in mods/herdr-buddy/lib/model.js) never crashes on, malforms, alters or resets it, and repairs a partly bad one field by field, across tens of thousands of generated stored values. Use when a change touches model.js, constants.js, or the BuddyState schema in docs/herdr-buddy-SPEC.md §7, and before calling such a change done.
---

# Verify stored-state normalization

## The promise

- **A. Any stored value loads.** Whatever sits under `shared("herdr-buddy.state.v1")`, `normalizeState(raw, now)` returns a well-formed BuddyState (spec §7) without throwing and without mutating `raw`. Harm if broken: one bad value from an old build or another mod crashes the panel on every start, or the Buddy runs with Needs outside 0–100 or a name that rename would reject.
- **B. A good Buddy loads unchanged.** For every well-formed stored state, `normalizeState(state, now)` returns the same state as stored JSON, whatever `now` is. Harm if broken: loading silently resets the person's Buddy (its name, XP, sleep or cooldowns), and init writes the damage back.

- **C. A partly bad Buddy keeps its good parts.** Damage one to four fields of a well-formed state: delete them, mistype them, push a Need or XP out of range, add unknown keys, or replace `buddy`, `settings` or `lastActionAt` whole. Loading repairs exactly those fields as spec §7 says and leaves every other field as stored. A missing or mistyped field gets its default. A Need is clamped to the nearer bound. XP is floored and kept at 0 or above. A bad cooldown entry or unknown key is dropped. A bad `lastUpdatedAt` becomes the `now` passed in. Harm if broken: one bad field wipes the person's XP, name or Needs along with it.

Idempotence follows: A makes the output well-formed, and B keeps it unchanged.

## What kind of check this is

This is a generated-input check, not a proof. No verifier runs on JavaScript, and this machine has no JDK for TLA+. So `check.mjs` runs the real `normalizeState` on seeded, generated inputs and judges each result with an oracle written from spec §7, not from `model.js`. It imports nothing from `model.js` but `normalizeState`, so the oracle can disagree with the code.

Scope and bounds, per run (default seed `20261129`, about 1.1 s on Node 25):

- **A:** 20001 stored values. Case 0 is a key never written (`undefined`). The rest is JSON text parsed with `JSON.parse`, since `shared.json` is JSON. 85% follow the schema's shape, with each field missing, mistyped or taken from edge pools. The pools include `1e999` (parses to Infinity), `-0`, `1e-320`, `9007199254740993`, names with surrounding spaces, NBSP, BOM, C0/C1 controls, a lone surrogate, 24 and 25 code points of ASCII and emoji, own `__proto__`/`constructor` keys, duplicate keys, and unknown keys. The other 15% are any JSON value up to depth 2.
- **B:** 20000 well-formed states, built from spec §7 and round-tripped through JSON. They cover boundary Needs (0, 100, `-0`, `1e-300`, fractions), XP up to `1e300`, names including 24 emoji and a lone surrogate, and every subset of `lastActionAt` keys in random order.
- **C:** 20000 partly damaged states, each a B state with 1–4 damages on unrelated paths, stored as JSON. The expected result is built from spec §7 defaults written as literals in `check.mjs` (Mochi, Needs 80, XP 0, awake, no cooldowns, all three settings as spec §7), not read from `constants.js`.
- **Equality** is equality as stored JSON, ignoring key order. `-0` and `0` store the same.

Not covered:

- A value another mod sets in-session with `setShared` that JSON cannot hold (a function, `NaN` inside an object). Such values become JSON only when saved.
- `main.js` glue: init writing only when the normalized state differs, never writing during `checking()`, and reading right before each write.
- Rename as typed in the settings view, beyond what reaches `validateName` through `normalizeState`.
- `levelOf`, the time engine and the care actions. `tests/engine.test.mjs` and `tests/model.test.mjs` cover them.
- Inputs outside the pools. Other seeds reach other combinations, not other atoms.

## Coverage record

| Check | Covers |
|---|---|
| A, B, C | `mods/herdr-buddy/lib/model.js`: `normalizeState`, `validateName`, `createInitialState` |
| A, B, C | `mods/herdr-buddy/lib/constants.js`: `DEFAULT_NAME`, `NAME_MAX_CODE_POINTS`, `DEFAULT_NEED`, `NEED_MIN`, `NEED_MAX`, `ACTIONS` keys |
| oracle | `docs/herdr-buddy-SPEC.md` §5 Defaults, §7 (schema, Name, Normalizing) |

**Sync commit:** `15bc3bdb4017bbe058fcd7993407183276997ee1`, confirmed 2026-12-07, after Hydration and the `water` cooldown key joined the schema. The check describes the covered code as of that commit.

Does your change touch it? Run:

```sh
git diff --stat 15bc3bdb4017bbe058fcd7993407183276997ee1 -- mods/herdr-buddy/lib/model.js mods/herdr-buddy/lib/constants.js docs/herdr-buddy-SPEC.md
```

Any output means rerun the check and reread the oracle against the diff. Move the sync commit forward only after you have confirmed that `check.mjs` still states spec §7 and the code at the new commit, and that it still fails on the three scratch breaks below.

## Run

From the repo root:

```sh
node .claude/skills/verify-state-normalization/check.mjs
for s in 1 2 3 4 5; do node .claude/skills/verify-state-normalization/check.mjs --seed $s; done
```

`--cases N` changes the count per property. It needs only Node; there is no package to install. It is not named `*.test.mjs`, so bare `node --test` does not run it. Run it yourself.

## Read the result

- `PASS (seed …)` means no generated case broke A, B or C.
- `FAIL` followed by `A: … throws`, `A: … malformed state: <clause>` or `A: loading mutated…` means a real bug in loading. The `stored:` line is the exact JSON text to reproduce it, and the clause names the field and the rule from spec §7 that broke.
- `FAIL` followed by `B: loading changed a well-formed stored Buddy` means real data loss. The next line names the field, as in `state.buddy.sleeping: stored true, loaded false`.
- `FAIL` followed by `C: with only <fields> bad, loading did not repair just those fields` means one bad field damaged others or got the wrong fallback. The next line names the field, as in `state.buddy.fullness: expected 99.99, loaded 80`.
- `MODEL ERROR, not a code bug` means the generator built a state the oracle rejects. Fix `check.mjs`, not `model.js`.

Before calling a FAIL a bug, check the broken clause against spec §7. If the spec changed on purpose (a new field, a new limit), update the oracle (`problem()`, the key lists), both generators and their pools to match, citing the spec line. Then rerun and re-prove. Never loosen a clause just to make the current code pass. A real counterexample is a finding: report it in the code's words, and change product code only when asked.

## Prove the check still bites

Break a scratch copy, never the working tree. Another agent may be editing `model.js`.

```sh
S=$(mktemp -d); mkdir -p "$S/.claude/skills" "$S/mods/herdr-buddy"
cp -R .claude/skills/verify-state-normalization "$S/.claude/skills/"; cp -R mods/herdr-buddy/lib "$S/mods/herdr-buddy/"
M="$S/mods/herdr-buddy/lib/model.js"
perl -pi -e 's/isFiniteNumber\(v\) \? Math\.min\(NEED_MAX, Math\.max\(NEED_MIN, v\)\) : fallback/isFiniteNumber(v) ? v : fallback/' "$M"
node "$S/.claude/skills/verify-state-normalization/check.mjs"   # must FAIL with A: buddy.<need> … is not in 0–100
cp mods/herdr-buddy/lib/model.js "$M"
perl -pi -e 's/sleeping: orBool\(buddy\.sleeping, fresh\.buddy\.sleeping\)/sleeping: false/' "$M"
node "$S/.claude/skills/verify-state-normalization/check.mjs"   # must FAIL with B: state.buddy.sleeping: stored true, loaded false
cp mods/herdr-buddy/lib/model.js "$M"
perl -pi -e 's/(const name = validateName\(buddy\.name\);)/$1 if (!name.ok) return fresh;/' "$M"
node "$S/.claude/skills/verify-state-normalization/check.mjs"   # must FAIL with C: … state.buddy.<field>: expected …, loaded …
rm -rf "$S"
```

If a `perl` edit stops matching after a refactor, `cmp` the copy with the original before trusting a PASS, and write an equivalent break. On 2026-11-29 the check caught each of these breaks on the default seed:

- the Need clamp removed (A);
- `sleeping` hard-coded to false (B);
- no `trim` (A);
- no control-character check (A);
- no XP floor (A);
- `play` dropped from the kept cooldowns (B);
- the length counted in UTF-16 units instead of code points (B: a 24-emoji name reset to Mochi);
- `lastUpdatedAt` always reset to `now` (B);
- the whole Buddy reset when only the name is bad (C; A and B alone passed this);
- an out-of-range Need falling back to 80 instead of clamping (C; A and B alone passed this);
- a bad XP also dropping the cooldowns (C).

On 2026-12-07 the three breaks above still failed on the default seed, and so did two more:

- a stored cleanliness replaced by its default (B: `state.buddy.cleanliness: stored 0, loaded 80`);
- `clean` dropped from the kept cooldowns (B: `state.buddy.lastActionAt.clean: stored 0.5, loaded undefined`).

Later on 2026-12-07, with Hydration in the schema, the three breaks above still failed on the default seed, and so did two more:

- a stored hydration replaced by its default (B: `state.buddy.hydration: stored 44.589389907196164, loaded 80`);
- `water` dropped from the kept cooldowns (B: `state.buddy.lastActionAt.water: stored 1704445612707.6409, loaded undefined`).

To bring this check back in line after changes that skipped it, use `/pstack:maintain-formal-verification-skill`.
