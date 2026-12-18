import { test } from "node:test";
import assert from "node:assert/strict";
import { advanceTime, applyAction, deriveMood, needsChanged, setFreezeTime, tick } from "../mods/herdr-buddy/lib/engine.js";
import { createInitialState } from "../mods/herdr-buddy/lib/model.js";

const NOW = 1_700_000_000_000;
const SEC = 1_000;
const MIN = 60 * SEC;
const HOUR = 60 * MIN;

const deepFreeze = (o) => {
  for (const v of Object.values(o)) if (typeof v === "object" && v !== null) deepFreeze(v);
  return Object.freeze(o);
};

const stateWith = (buddy = {}, settings = {}) => {
  const fresh = createInitialState(NOW);
  return deepFreeze({ buddy: { ...fresh.buddy, ...buddy }, settings: { ...fresh.settings, ...settings } });
};

const needsOf = ({ buddy }) => ({
  fullness: buddy.fullness,
  hydration: buddy.hydration,
  happiness: buddy.happiness,
  energy: buddy.energy,
  cleanliness: buddy.cleanliness,
});

const assertClose = (actual, expected, msg) =>
  assert.ok(Math.abs(actual - expected) < 1e-9, `${msg}: ${actual} != ${expected}`);

test("1 h awake drops each Need at its rate and keeps the partial minute", () => {
  const out = advanceTime(stateWith(), NOW + HOUR + 59 * SEC);
  assert.deepEqual(needsOf(out), { fullness: 78, hydration: 77, happiness: 80 - 60 / 45, energy: 79, cleanliness: 77.5 });
  assert.equal(out.buddy.lastUpdatedAt, NOW + HOUR);
});

test("1 h asleep recovers energy and holds cleanliness while fullness and happiness still drop", () => {
  const out = advanceTime(stateWith({ sleeping: true, energy: 20 }), NOW + HOUR);
  assert.deepEqual(needsOf(out), { fullness: 78, hydration: 77, happiness: 80 - 60 / 45, energy: 50, cleanliness: 80 });
});

test("Needs clamp at 0 awake", () => {
  assert.equal(advanceTime(stateWith({ fullness: 1 }), NOW + HOUR).buddy.fullness, 0);
});

test("an awake Buddy falls asleep the minute its energy is down to 20, and only then recovers", () => {
  const awake = stateWith({ energy: 25 });
  const seen = (minutes) => {
    const { buddy } = advanceTime(awake, NOW + minutes * MIN);
    return [buddy.sleeping, buddy.energy];
  };
  assert.deepEqual(seen(299), [false, 25 - 299 / 60]);
  assert.deepEqual(seen(300), [true, 20]);
  assert.deepEqual(seen(301), [true, 20.5]);
  assert.equal(advanceTime(stateWith({ energy: 20.05 }), NOW + 3 * MIN).buddy.sleeping, true, "a turn a float's hair past the minute");
});

test("a sleeping Buddy wakes the minute its energy is back up to 100, and only then tires again", () => {
  const asleep = stateWith({ sleeping: true, energy: 20 });
  const seen = (minutes) => {
    const { buddy } = advanceTime(asleep, NOW + minutes * MIN);
    return [buddy.sleeping, buddy.energy];
  };
  assert.deepEqual(seen(159), [true, 99.5]);
  assert.deepEqual(seen(160), [false, 100]);
  assertClose(seen(220)[1], 99, "an hour awake after");
  assert.equal(seen(220)[0], false);
});

test("8 h can hold falling asleep, sleeping to 100, waking and tiring again, each at its own rates, however it is cut up", () => {
  // Awake 300 min (energy 25 to 20, the litter box dirty from minute 120), asleep 160 (20 to 100, cleanliness held), awake 20.
  const start = stateWith({ energy: 25, cleanliness: 25 });
  const want = {
    fullness: 80 - 480 / 30,
    hydration: 80 - 480 / 20,
    happiness: 80 - 480 / 45 - 360 / 45,
    energy: 100 - 20 / 60,
    cleanliness: 25 - 320 / 24,
  };
  const once = deepFreeze(advanceTime(start, NOW + 8 * HOUR));
  for (const n of Object.keys(want)) assertClose(once.buddy[n], want[n], n);
  assert.deepEqual([once.buddy.sleeping, once.buddy.lastUpdatedAt], [false, NOW + 8 * HOUR]);
  assert.deepEqual(advanceTime(once, NOW + 8 * HOUR), once, "advanced again to the same now");
  for (const [why, cut] of [["awake", 150], ["on falling asleep", 300], ["asleep", 400], ["on waking", 460], ["awake again", 470]]) {
    const twice = advanceTime(deepFreeze(advanceTime(start, NOW + cut * MIN)), NOW + 8 * HOUR);
    for (const n of Object.keys(want)) assertClose(twice.buddy[n], want[n], `cut ${why}: ${n}`);
    assert.equal(twice.buddy.sleeping, false, `cut ${why}`);
  }
});

test("a Play that leaves an awake Buddy at 20 or below keeps it awake until a whole minute past the Play, and that minute it sleeps", () => {
  const played = deepFreeze(applyAction(stateWith({ energy: 25 }), "play", NOW + 30 * SEC).state);
  assert.deepEqual([played.buddy.sleeping, played.buddy.energy], [false, 15]);
  assert.deepEqual(advanceTime(played, NOW + 89 * SEC), played);
  assert.equal(tick(played, NOW + 89 * SEC), null);
  const slept = advanceTime(played, NOW + 90 * SEC);
  assert.deepEqual([slept.buddy.sleeping, slept.buddy.energy, slept.buddy.lastUpdatedAt], [true, 15.5, NOW + 90 * SEC]);
  assert.deepEqual(tick(played, NOW + 90 * SEC), slept);
});

test("a stored Buddy asleep at 100 sleeps on until a whole minute has gone, and that minute it is awake", () => {
  const rested = stateWith({ sleeping: true, energy: 100 });
  assert.deepEqual(advanceTime(rested, NOW + 59 * SEC), rested);
  const woke = advanceTime(rested, NOW + MIN);
  assert.deepEqual([woke.buddy.sleeping, woke.buddy.energy, woke.buddy.lastUpdatedAt], [false, 100 - 1 / 60, NOW + MIN]);
});

test("woken at 15 energy, the Buddy stays awake until a whole minute past the care action, then sleeps again", () => {
  const woken = deepFreeze(applyAction(stateWith({ sleeping: true, energy: 15 }), "pet", NOW).state);
  assert.equal(woken.buddy.sleeping, false);
  assert.equal(advanceTime(woken, NOW + 59 * SEC).buddy.sleeping, false);
  assert.equal(tick(woken, NOW + 59 * SEC), null);
  assert.equal(advanceTime(woken, NOW + MIN).buddy.sleeping, true);
  assert.equal(tick(woken, NOW + MIN).buddy.sleeping, true);
});

test("a tick writes the minute the Buddy falls asleep or wakes, though no rounded Need changes", () => {
  // Just over 20, the other Needs as far from a rounding edge as 15 minutes reach.
  const awake = stateWith({ fullness: 80.4, hydration: 80.4, happiness: 80.4, energy: 20.25, cleanliness: 80.4 });
  assert.equal(tick(awake, NOW + 14 * MIN), null);
  const slept = tick(awake, NOW + 15 * MIN);
  assert.deepEqual([slept.buddy.sleeping, slept.buddy.energy, slept.buddy.lastUpdatedAt], [true, 20, NOW + 15 * MIN]);

  const woke = tick(stateWith({ sleeping: true, energy: 99.5 }), NOW + MIN);
  assert.deepEqual([woke.buddy.sleeping, woke.buddy.energy, woke.buddy.lastUpdatedAt], [false, 100, NOW + MIN]);
});

test("20 h away counts exactly 8 h once, even across two ticks", () => {
  const away = NOW + 20 * HOUR;
  const first = tick(stateWith(), away);
  assert.deepEqual(needsOf(first), { fullness: 64, hydration: 56, happiness: 80 - 480 / 45, energy: 72, cleanliness: 60 });
  assert.equal(first.buddy.lastUpdatedAt, away);
  assert.equal(tick(deepFreeze(first), away), null);
});

test("a tick with no rounded change writes nothing, and the partial minute carries", () => {
  const stored = stateWith({ fullness: 79.5 + 1.5 / 30 });
  assert.equal(tick(stored, NOW + 90 * SEC), null);

  const later = tick(stored, NOW + 150 * SEC);
  assert.equal(later.buddy.fullness, 79.5 + 1.5 / 30 - 2 / 30);
  assert.equal(later.buddy.lastUpdatedAt, NOW + 2 * MIN);
});

test("repeated minute ticks with no rounded change never write", () => {
  const stored = stateWith();
  for (let m = 1; m <= 10; m++) assert.equal(tick(stored, NOW + m * MIN), null, `minute ${m}`);
  assert.equal(Math.round(tick(stored, NOW + 11 * MIN).buddy.hydration), 79);
});

test("turning freeze on applies the unfrozen time first", () => {
  const on = setFreezeTime(stateWith(), true, NOW + HOUR);
  assert.deepEqual(needsOf(on), { fullness: 78, hydration: 77, happiness: 80 - 60 / 45, energy: 79, cleanliness: 77.5 });
  assert.equal(on.settings.freezeTime, true);
  assert.equal(on.buddy.lastUpdatedAt, NOW + HOUR);
});

test("while frozen, time changes nothing, asleep included, and the Buddy neither falls asleep nor wakes", () => {
  for (const buddy of [{ sleeping: true, energy: 20 }, { energy: 10 }, { sleeping: true, energy: 100 }]) {
    const frozen = stateWith(buddy, { freezeTime: true });
    assert.deepEqual(advanceTime(frozen, NOW + 3 * HOUR), frozen, JSON.stringify(buddy));
    assert.equal(tick(frozen, NOW + 3 * HOUR), null, JSON.stringify(buddy));
  }
});

test("while frozen, a Pet wakes a sleeping Buddy, and it stays awake", () => {
  const woken = deepFreeze(applyAction(stateWith({ sleeping: true, energy: 15 }, { freezeTime: true }), "pet", NOW + HOUR).state);
  assert.deepEqual([woken.buddy.sleeping, woken.buddy.happiness, woken.buddy.xp], [false, 85, 2]);
  assert.deepEqual(advanceTime(woken, NOW + 4 * HOUR), woken);
  assert.equal(tick(woken, NOW + 4 * HOUR), null);
});

test("turning freeze off applies none of the frozen time, then time counts again", () => {
  const frozen = stateWith({}, { freezeTime: true });
  const off = deepFreeze(setFreezeTime(frozen, false, NOW + 3 * HOUR));
  assert.deepEqual(needsOf(off), needsOf(frozen));
  assert.equal(off.settings.freezeTime, false);
  assert.equal(off.buddy.lastUpdatedAt, NOW + 3 * HOUR);

  const after = advanceTime(off, NOW + 4 * HOUR);
  assert.deepEqual(needsOf(after), { fullness: 78, hydration: 77, happiness: 80 - 60 / 45, energy: 79, cleanliness: 77.5 });
});

test("freeze on then off counts only the unfrozen hours", () => {
  const on = deepFreeze(setFreezeTime(stateWith(), true, NOW + HOUR));
  const off = deepFreeze(setFreezeTime(on, false, NOW + 4 * HOUR));
  const after = advanceTime(off, NOW + 5 * HOUR);
  assertClose(after.buddy.fullness, 80 - 120 / 30, "fullness");
  assertClose(after.buddy.hydration, 80 - 120 / 20, "hydration");
  assertClose(after.buddy.happiness, 80 - 120 / 45, "happiness");
  assertClose(after.buddy.energy, 80 - 120 / 60, "energy");
  assertClose(after.buddy.cleanliness, 80 - 120 / 24, "cleanliness");
});

test("a clock rollback keeps the Needs, writes, and re-anchors to now", () => {
  const back = NOW - 10 * MIN;
  const rolled = tick(stateWith(), back);
  assert.deepEqual(needsOf(rolled), { fullness: 80, hydration: 80, happiness: 80, energy: 80, cleanliness: 80 });
  assert.equal(rolled.buddy.lastUpdatedAt, back);

  const later = tick(deepFreeze(rolled), back + HOUR);
  assert.deepEqual(needsOf(later), { fullness: 78, hydration: 77, happiness: 80 - 60 / 45, energy: 79, cleanliness: 77.5 });
  assert.equal(later.buddy.lastUpdatedAt, back + HOUR);
});

test("a clock rollback re-anchors even while frozen", () => {
  const rolled = tick(stateWith({}, { freezeTime: true }), NOW - MIN);
  assert.equal(rolled.buddy.lastUpdatedAt, NOW - MIN);
  assert.deepEqual(needsOf(rolled), { fullness: 80, hydration: 80, happiness: 80, energy: 80, cleanliness: 80 });
});

test("advancing twice to the same now equals advancing once", () => {
  for (const [label, now] of [["capped", NOW + 20 * HOUR], ["uncapped", NOW + HOUR + 59 * SEC]]) {
    const once = deepFreeze(advanceTime(stateWith(), now));
    assert.deepEqual(advanceTime(once, now), once, label);
  }
});

test("a dirty litter box drags happiness by 1/45 a minute more, the same however time is cut up", () => {
  const whole = (buddy, minutes) => advanceTime(stateWith(buddy), NOW + minutes * MIN);
  const split = (buddy, a, b) => advanceTime(deepFreeze(advanceTime(stateWith(buddy), NOW + a * MIN)), NOW + (a + b) * MIN);
  for (const [why, buddy, a, b, happiness] of [
    ["crossing in the first part", { cleanliness: 25 }, 200, 100, 80 - 300 / 45 - 180 / 45],
    ["crossing in the second part", { cleanliness: 25 }, 60, 240, 80 - 300 / 45 - 180 / 45],
    ["crossing where the parts meet", { cleanliness: 25 }, 120, 180, 80 - 300 / 45 - 180 / 45],
    ["already dirty", { cleanliness: 10 }, 100, 200, 80 - 600 / 45],
    ["dirty down to 0", { cleanliness: 5 }, 100, 200, 80 - 600 / 45],
    ["clean all along", { cleanliness: 80 }, 100, 200, 80 - 300 / 45],
    ["asleep and dirty, awake from minute 40", { sleeping: true, cleanliness: 20 }, 100, 200, 80 - 600 / 45],
    // Asleep 40 min with cleanliness held at 20.4, then awake, dirty from 9.6 min later.
    ["asleep and just clean, cut while asleep", { sleeping: true, cleanliness: 20.4 }, 20, 280, 80 - 300 / 45 - 250.4 / 45],
    // Awake 120 min to dirty and 300 min to asleep, then asleep and dirty.
    ["falling asleep dirty, cut while asleep", { energy: 25, cleanliness: 25 }, 350, 100, 80 - 450 / 45 - 330 / 45],
  ]) {
    const once = whole(buddy, a + b), twice = split(buddy, a, b);
    assertClose(once.buddy.happiness, happiness, why);
    for (const n of ["fullness", "hydration", "happiness", "energy", "cleanliness"]) assertClose(twice.buddy[n], once.buddy[n], `${why}: ${n}`);
    assert.equal(twice.buddy.lastUpdatedAt, once.buddy.lastUpdatedAt, why);
  }
  assert.equal(whole({ cleanliness: 5 }, 300).buddy.cleanliness, 0);
});

test("20 h away drags happiness for the dirty part of the 8 h that count, as 8 h cut in two would", () => {
  const away = tick(stateWith({ cleanliness: 25 }), NOW + 20 * HOUR);
  assertClose(away.buddy.happiness, 80 - 480 / 45 - 360 / 45, "capped");
  for (const a of [60, 120, 200]) {
    const first = deepFreeze(advanceTime(stateWith({ cleanliness: 25 }), NOW + a * MIN));
    assertClose(advanceTime(first, NOW + 8 * HOUR).buddy.happiness, away.buddy.happiness, `cut at ${a} min`);
  }
});

test("a frozen dirty Buddy keeps its happiness, and a Clean stops the drag", () => {
  const frozen = stateWith({ cleanliness: 10 }, { freezeTime: true });
  assert.deepEqual(advanceTime(frozen, NOW + 3 * HOUR), frozen);
  const cleaned = deepFreeze(applyAction(stateWith({ cleanliness: 10 }), "clean", NOW + HOUR).state);
  assertClose(cleaned.buddy.happiness, 80 - 120 / 45, "dirty for the first hour");
  assertClose(advanceTime(cleaned, NOW + 2 * HOUR).buddy.happiness, 80 - 120 / 45 - 60 / 45, "clean for the second");
});

test("needsChanged compares rounded Needs only", () => {
  assert.equal(needsChanged(stateWith({ energy: 79.6 }), stateWith({ energy: 80.4 })), false);
  assert.equal(needsChanged(stateWith({ energy: 79.4 }), stateWith({ energy: 79.6 })), true);
  assert.equal(needsChanged(stateWith({ cleanliness: 79.4 }), stateWith({ cleanliness: 79.6 })), true);
  assert.equal(needsChanged(stateWith({ hydration: 79.4 }), stateWith({ hydration: 79.6 })), true);
});

const REJECTED = [
  ["Feed above 95, unrounded", { fullness: 95.4 }, "feed", NOW, { code: "full" }],
  ["Water above 95, unrounded", { hydration: 95.4 }, "water", NOW, { code: "quenched" }],
  ["Water quenched and on cooldown", { hydration: 100, lastActionAt: { water: NOW } }, "water", NOW + SEC, { code: "quenched" }],
  ["Water with 12 s left", { lastActionAt: { water: NOW } }, "water", NOW + 18 * SEC, { code: "cooldown", secondsLeft: 12 }],
  ["Play below 10, unrounded", { energy: 9.6 }, "play", NOW, { code: "tooTired" }],
  ["Clean above 95, unrounded", { cleanliness: 95.4 }, "clean", NOW, { code: "clean" }],
  ["Clean asleep and above 95", { sleeping: true, cleanliness: 100 }, "clean", NOW, { code: "clean" }],
  ["Play a minute after an awake Buddy at 5 fell asleep (5.5, asleep)", { energy: 5 }, "play", NOW + MIN, { code: "tooTired" }],
  ["Pet 4999 ms into its cooldown", { lastActionAt: { pet: NOW } }, "pet", NOW + 4999, { code: "cooldown", secondsLeft: 1 }],
  ["Feed with 12 s left", { lastActionAt: { feed: NOW } }, "feed", NOW + 18 * SEC, { code: "cooldown", secondsLeft: 12 }],
  ["Play the same ms it was played", { lastActionAt: { play: NOW } }, "play", NOW, { code: "cooldown", secondsLeft: 60 }],
  ["Feed asleep and full", { sleeping: true, fullness: 100 }, "feed", NOW, { code: "full" }],
  ["Pet asleep and on cooldown", { sleeping: true, lastActionAt: { pet: NOW } }, "pet", NOW + SEC, { code: "cooldown", secondsLeft: 4 }],
  ["Feed full and on cooldown", { fullness: 100, lastActionAt: { feed: NOW } }, "feed", NOW + SEC, { code: "full" }],
  ["Play tired and on cooldown", { energy: 5, lastActionAt: { play: NOW } }, "play", NOW + SEC, { code: "tooTired" }],
];

test("a rejected care action returns the input state and its reason", () => {
  for (const [label, buddy, action, now, reason] of REJECTED) {
    const input = stateWith(buddy);
    const out = applyAction(input, action, now);
    assert.equal(out.state, input, label);
    assert.deepEqual(out, { state: input, accepted: false, reason, reaction: null, leveledUp: false }, label);
  }
});

const ACCEPTED = [
  ["Pet", {}, "pet", { happiness: 85, xp: 2, lastActionAt: { pet: NOW } }, "pet"],
  ["Pet at 98 clamps to 100 and earns XP", { happiness: 98 }, "pet", { happiness: 100, xp: 2, lastActionAt: { pet: NOW } }, "pet"],
  ["Pet at 99.4 (shown 99) earns XP", { happiness: 99.4 }, "pet", { happiness: 100, xp: 2, lastActionAt: { pet: NOW } }, "pet"],
  ["Pet at 99.6 (shown 100) earns no XP", { happiness: 99.6 }, "pet", { happiness: 100, lastActionAt: { pet: NOW } }, "pet"],
  ["Pet at 100 earns no XP", { happiness: 100 }, "pet", { lastActionAt: { pet: NOW } }, "pet"],
  ["Feed at 95 clamps to 100", { fullness: 95 }, "feed", { fullness: 100, xp: 3, lastActionAt: { feed: NOW } }, "feed"],
  ["Water", { hydration: 50 }, "water", { hydration: 75, xp: 3, lastActionAt: { water: NOW } }, "water"],
  ["Water at 95 clamps to 100", { hydration: 95 }, "water", { hydration: 100, xp: 3, lastActionAt: { water: NOW } }, "water"],
  ["Play at energy 10 and happiness 95", { energy: 10, happiness: 95 }, "play", { happiness: 100, energy: 0, xp: 5, lastActionAt: { play: NOW } }, "play"],
  ["Clean at 95 fills to 100", { cleanliness: 95 }, "clean", { cleanliness: 100, xp: 3, lastActionAt: { clean: NOW } }, "clean"],
  ["Clean at 0 fills to 100", { cleanliness: 0 }, "clean", { cleanliness: 100, xp: 3, lastActionAt: { clean: NOW } }, "clean"],
  ["Pet while asleep wakes it", { sleeping: true }, "pet", { sleeping: false, happiness: 85, xp: 2, lastActionAt: { pet: NOW } }, "pet"],
  ["Feed while asleep wakes it", { sleeping: true }, "feed", { sleeping: false, fullness: 100, xp: 3, lastActionAt: { feed: NOW } }, "feed"],
  ["Water while asleep wakes it", { sleeping: true }, "water", { sleeping: false, hydration: 100, xp: 3, lastActionAt: { water: NOW } }, "water"],
  ["Play while asleep wakes it", { sleeping: true }, "play", { sleeping: false, happiness: 95, energy: 70, xp: 5, lastActionAt: { play: NOW } }, "play"],
  ["Clean while asleep leaves it asleep", { sleeping: true, cleanliness: 10 }, "clean", { cleanliness: 100, xp: 3, lastActionAt: { clean: NOW } }, "clean"],
];

test("an accepted care action applies only its effect, XP, cooldown and Reaction", () => {
  for (const [label, buddy, action, change, reaction] of ACCEPTED) {
    const input = stateWith(buddy);
    const expected = { ...input, buddy: { ...input.buddy, ...change } };
    assert.deepEqual(applyAction(input, action, NOW), { state: expected, accepted: true, reason: null, reaction, leveledUp: false }, label);
  }
});

test("Level up is reported only when Pet crosses a threshold", () => {
  for (const [xp, after, leveledUp] of [[97, 99, false], [98, 100, true], [99, 101, true], [100, 102, false]]) {
    const out = applyAction(stateWith({ xp }), "pet", NOW);
    assert.deepEqual([out.state.buddy.xp, out.leveledUp], [after, leveledUp], `xp ${xp}`);
  }
});

test("conditions read the Needs after time advances", () => {
  const out = applyAction(stateWith({ fullness: 96 }), "feed", NOW + HOUR);
  assert.equal(out.accepted, true);
  assert.equal(out.state.buddy.fullness, 100);
});

test("the Pet XP gate reads the advanced happiness", () => {
  assert.equal(applyAction(stateWith({ happiness: 100 }), "pet", NOW + 22 * MIN).state.buddy.xp, 0);
  assert.equal(applyAction(stateWith({ happiness: 100 }), "pet", NOW + 23 * MIN).state.buddy.xp, 2);
});

test("every accepted care action anchors time to now, dropping the partial minute", () => {
  for (const action of ["pet", "feed", "water", "play", "clean"]) {
    assert.equal(applyAction(stateWith(), action, NOW + 90 * SEC).state.buddy.lastUpdatedAt, NOW + 90 * SEC, action);
  }
});

test("each cooldown ends at exactly its length", () => {
  for (const [action, ms] of [["pet", 5 * SEC], ["feed", 30 * SEC], ["water", 30 * SEC], ["play", 60 * SEC]]) {
    const out = applyAction(stateWith({ lastActionAt: { [action]: NOW } }), action, NOW + ms);
    assert.equal(out.accepted, true, action);
    assert.equal(out.state.buddy.lastActionAt[action], NOW + ms, action);
  }
});

test("Clean has no cooldown: it is accepted the same ms it was last done", () => {
  const out = applyAction(stateWith({ cleanliness: 50, lastActionAt: { clean: NOW } }), "clean", NOW);
  assert.equal(out.accepted, true);
  assert.equal(out.state.buddy.cleanliness, 100);
});

test("a lastActionAt in the future counts as no cooldown and is overwritten", () => {
  const out = applyAction(stateWith({ lastActionAt: { pet: NOW + HOUR } }), "pet", NOW);
  assert.equal(out.accepted, true);
  assert.deepEqual(out.state.buddy.lastActionAt, { pet: NOW });
});

test("with time frozen, an action changes the Needs only by its effect and anchors to now", () => {
  const out = applyAction(stateWith({}, { freezeTime: true }), "pet", NOW + 3 * HOUR);
  assert.equal(out.accepted, true);
  assert.deepEqual(needsOf(out.state), { fullness: 80, hydration: 80, happiness: 85, energy: 80, cleanliness: 80 });
  assert.equal(out.state.buddy.lastUpdatedAt, NOW + 3 * HOUR);
});

test("repeated Pets within one cooldown grant a single reward", () => {
  let state = stateWith();
  for (const t of [0, 2 * SEC, 4 * SEC]) state = deepFreeze(applyAction(state, "pet", NOW + t).state);
  assert.equal(state.buddy.xp, 2);
  assert.equal(state.buddy.happiness, 85);
});

test("cooldowns are per action", () => {
  const out = applyAction(stateWith({ lastActionAt: { pet: NOW } }), "feed", NOW + SEC);
  assert.equal(out.accepted, true);
  assert.deepEqual(out.state.buddy.lastActionAt, { pet: NOW, feed: NOW + SEC });
});

// Spec §5 Mood table, highest first: [mood, pose, badge, { buddy, reaction, agentStatus }].
const MOODS = [
  ["asleep", "sleep", "sleep", { buddy: { sleeping: true } }],
  ["reacting", "happy", "pet", { reaction: "pet" }],
  ["hungry", "sad", "fullness", { buddy: { fullness: 20 } }],
  ["thirsty", "sad", "hydration", { buddy: { hydration: 20 } }],
  ["tired", "sad", "energy", { buddy: { energy: 20 } }],
  ["dirty", "sad", "cleanliness", { buddy: { cleanliness: 20 } }],
  ["sad", "sad", "happiness", { buddy: { happiness: 20 } }],
  ["curious", "idle", "blocked", { agentStatus: "blocked" }],
  ["celebrating", "happy", "done", { agentStatus: "done" }],
  ["busy", "idle", "working", { agentStatus: "working" }],
  ["content", "idle", null, {}],
];

const moodOf = ({ buddy, reaction = null, agentStatus = "none" }, settings) =>
  deriveMood(stateWith(buddy, settings), reaction, agentStatus);

test("each Mood row alone gives its Mood, Pose and Badge", () => {
  for (const [mood, pose, badge, trigger] of MOODS) assert.deepEqual(moodOf(trigger), { mood, pose, badge }, mood);
});

test("when two rows apply, the higher one wins", () => {
  for (let i = 0; i < MOODS.length; i++) {
    for (let j = i + 1; j < MOODS.length; j++) {
      const [mood, pose, badge, a] = MOODS[i];
      const b = MOODS[j][3];
      if (a.agentStatus && b.agentStatus) continue;
      const merged = { ...b, ...a, buddy: { ...b.buddy, ...a.buddy } };
      assert.deepEqual(moodOf(merged), { mood, pose, badge }, `${mood} over ${MOODS[j][0]}`);
    }
  }
});

test("a Need is low at exactly 20 and not at 20.4, unrounded", () => {
  for (const [need, mood] of [["fullness", "hungry"], ["hydration", "thirsty"], ["energy", "tired"], ["happiness", "sad"], ["cleanliness", "dirty"]]) {
    assert.equal(moodOf({ buddy: { [need]: 20 } }).mood, mood, `${need} 20`);
    assert.equal(moodOf({ buddy: { [need]: 20.4 } }).mood, "content", `${need} 20.4`);
  }
});

test("agent statuses drive Moods only while agent sync is on", () => {
  const STATUSES = [["blocked", "curious"], ["done", "celebrating"], ["working", "busy"], ["idle", "content"], ["none", "content"]];
  for (const [agentStatus, mood] of STATUSES) {
    assert.equal(moodOf({ agentStatus }).mood, mood, `sync on, ${agentStatus}`);
    assert.equal(moodOf({ agentStatus }, { agentSync: false }).mood, "content", `sync off, ${agentStatus}`);
  }
  assert.equal(moodOf({ buddy: { energy: 5 }, agentStatus: "blocked" }, { agentSync: false }).mood, "tired");
});

test("a Reaction shows as its Badge on the happy Pose", () => {
  for (const reaction of ["pet", "feed", "water", "play", "clean"]) {
    assert.deepEqual(moodOf({ reaction }), { mood: "reacting", pose: "happy", badge: reaction }, reaction);
  }
});
