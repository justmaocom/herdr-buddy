import { test } from "node:test";
import assert from "node:assert/strict";
import { advanceTime, needsChanged, setFreezeTime, tick } from "../mods/herdr-buddy/lib/engine.js";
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

const needsOf = ({ buddy }) => ({ fullness: buddy.fullness, happiness: buddy.happiness, energy: buddy.energy });

const assertClose = (actual, expected, msg) =>
  assert.ok(Math.abs(actual - expected) < 1e-9, `${msg}: ${actual} != ${expected}`);

test("1 h awake drops each Need at its rate and keeps the partial minute", () => {
  const out = advanceTime(stateWith(), NOW + HOUR + 59 * SEC);
  assert.deepEqual(needsOf(out), { fullness: 78, happiness: 80 - 60 / 45, energy: 79 });
  assert.equal(out.buddy.lastUpdatedAt, NOW + HOUR);
});

test("1 h asleep recovers energy while fullness and happiness still drop", () => {
  const out = advanceTime(stateWith({ sleeping: true, energy: 20 }), NOW + HOUR);
  assert.deepEqual(needsOf(out), { fullness: 78, happiness: 80 - 60 / 45, energy: 50 });
});

test("Needs clamp at 100 asleep and at 0 awake", () => {
  assert.equal(advanceTime(stateWith({ sleeping: true, energy: 90 }), NOW + HOUR).buddy.energy, 100);
  assert.equal(advanceTime(stateWith({ fullness: 1 }), NOW + HOUR).buddy.fullness, 0);
});

test("20 h away counts exactly 8 h once, even across two ticks", () => {
  const away = NOW + 20 * HOUR;
  const first = tick(stateWith(), away);
  assert.deepEqual(needsOf(first), { fullness: 64, happiness: 80 - 480 / 45, energy: 72 });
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
  for (let m = 1; m <= 15; m++) assert.equal(tick(stored, NOW + m * MIN), null, `minute ${m}`);
  assert.equal(Math.round(tick(stored, NOW + 16 * MIN).buddy.fullness), 79);
});

test("turning freeze on applies the unfrozen time first", () => {
  const on = setFreezeTime(stateWith(), true, NOW + HOUR);
  assert.deepEqual(needsOf(on), { fullness: 78, happiness: 80 - 60 / 45, energy: 79 });
  assert.equal(on.settings.freezeTime, true);
  assert.equal(on.buddy.lastUpdatedAt, NOW + HOUR);
});

test("while frozen, time changes nothing, asleep included", () => {
  const frozen = stateWith({ sleeping: true, energy: 20 }, { freezeTime: true });
  assert.deepEqual(advanceTime(frozen, NOW + 3 * HOUR), frozen);
  assert.equal(tick(frozen, NOW + 3 * HOUR), null);
});

test("turning freeze off applies none of the frozen time, then time counts again", () => {
  const frozen = stateWith({}, { freezeTime: true });
  const off = deepFreeze(setFreezeTime(frozen, false, NOW + 3 * HOUR));
  assert.deepEqual(needsOf(off), needsOf(frozen));
  assert.equal(off.settings.freezeTime, false);
  assert.equal(off.buddy.lastUpdatedAt, NOW + 3 * HOUR);

  const after = advanceTime(off, NOW + 4 * HOUR);
  assert.deepEqual(needsOf(after), { fullness: 78, happiness: 80 - 60 / 45, energy: 79 });
});

test("freeze on then off counts only the unfrozen hours", () => {
  const on = deepFreeze(setFreezeTime(stateWith(), true, NOW + HOUR));
  const off = deepFreeze(setFreezeTime(on, false, NOW + 4 * HOUR));
  const after = advanceTime(off, NOW + 5 * HOUR);
  assertClose(after.buddy.fullness, 80 - 120 / 30, "fullness");
  assertClose(after.buddy.happiness, 80 - 120 / 45, "happiness");
  assertClose(after.buddy.energy, 80 - 120 / 60, "energy");
});

test("a clock rollback keeps the Needs, writes, and re-anchors to now", () => {
  const back = NOW - 10 * MIN;
  const rolled = tick(stateWith(), back);
  assert.deepEqual(needsOf(rolled), { fullness: 80, happiness: 80, energy: 80 });
  assert.equal(rolled.buddy.lastUpdatedAt, back);

  const later = tick(deepFreeze(rolled), back + HOUR);
  assert.deepEqual(needsOf(later), { fullness: 78, happiness: 80 - 60 / 45, energy: 79 });
  assert.equal(later.buddy.lastUpdatedAt, back + HOUR);
});

test("a clock rollback re-anchors even while frozen", () => {
  const rolled = tick(stateWith({}, { freezeTime: true }), NOW - MIN);
  assert.equal(rolled.buddy.lastUpdatedAt, NOW - MIN);
  assert.deepEqual(needsOf(rolled), { fullness: 80, happiness: 80, energy: 80 });
});

test("advancing twice to the same now equals advancing once", () => {
  for (const [label, now] of [["capped", NOW + 20 * HOUR], ["uncapped", NOW + HOUR + 59 * SEC]]) {
    const once = deepFreeze(advanceTime(stateWith(), now));
    assert.deepEqual(advanceTime(once, now), once, label);
  }
});

test("needsChanged compares rounded Needs only", () => {
  assert.equal(needsChanged(stateWith({ energy: 79.6 }), stateWith({ energy: 80.4 })), false);
  assert.equal(needsChanged(stateWith({ energy: 79.4 }), stateWith({ energy: 79.6 })), true);
});
