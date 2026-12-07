import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createInitialState,
  levelOf,
  normalizeState,
  validateName,
} from "../mods/herdr-buddy/lib/model.js";

const NOW = 1_700_000_000_000;

// Literal defaults from the spec (§5, §7), not read from constants.js.
const FRESH = {
  buddy: {
    name: "Mochi",
    fullness: 80,
    hydration: 80,
    happiness: 80,
    energy: 80,
    cleanliness: 80,
    xp: 0,
    sleeping: false,
    lastUpdatedAt: NOW,
    lastActionAt: {},
  },
  settings: { agentSync: true, freezeTime: false, reducedMotion: false },
};

const withBuddy = (fields) => ({ buddy: { ...FRESH.buddy, ...fields }, settings: { ...FRESH.settings } });

test("a fresh state has the spec defaults", () => {
  assert.deepEqual(createInitialState(NOW), FRESH);
});

test("two fresh states share no nested object", () => {
  const a = createInitialState(NOW);
  const b = createInitialState(NOW);
  assert.notEqual(a.buddy, b.buddy);
  assert.notEqual(a.buddy.lastActionAt, b.buddy.lastActionAt);
  assert.notEqual(a.settings, b.settings);
});

test("a non-object value becomes a fresh Buddy", () => {
  for (const raw of [undefined, null, [], [1, 2], 42, "state", true, {}]) {
    assert.deepEqual(normalizeState(raw, NOW), FRESH, `raw = ${JSON.stringify(raw)}`);
  }
});

test("a non-object buddy, settings or lastActionAt gets its defaults", () => {
  for (const bad of [null, [], 7, "x"]) {
    assert.deepEqual(normalizeState({ buddy: bad, settings: bad }, NOW), FRESH);
    assert.deepEqual(normalizeState({ buddy: { lastActionAt: bad } }, NOW), FRESH);
  }
});

// Every field differs from its default.
const STORED = {
  buddy: {
    name: "Biscuit 🐱",
    fullness: 12.345,
    hydration: 44.4,
    happiness: 99.9,
    energy: 0.5,
    cleanliness: 33.3,
    xp: 250,
    sleeping: true,
    lastUpdatedAt: NOW - 123_456,
    lastActionAt: { pet: NOW - 1_000, feed: NOW - 20_000, water: NOW - 25_000, play: NOW - 50_000, clean: NOW - 90_000 },
  },
  settings: { agentSync: false, freezeTime: true, reducedMotion: true },
};

test("a valid non-default state comes back unchanged", () => {
  assert.deepEqual(normalizeState(STORED, NOW), STORED);
});

test("one bad field falls back alone and its siblings are kept", () => {
  const cases = [
    ["buddy", "fullness", "5", 80],
    ["buddy", "cleanliness", -1, 0],
    ["buddy", "hydration", "x", 80],
    ["buddy", "xp", null, 0],
    ["buddy", "sleeping", 1, false],
    ["buddy", "name", "", "Mochi"],
    ["buddy", "lastUpdatedAt", NaN, NOW],
    ["settings", "freezeTime", "yes", false],
  ];
  for (const [part, key, bad, fallback] of cases) {
    const raw = structuredClone(STORED);
    raw[part][key] = bad;
    const expected = structuredClone(STORED);
    expected[part][key] = fallback;
    assert.deepEqual(normalizeState(raw, NOW), expected, `${part}.${key}`);
  }
});

test("normalizing is idempotent", () => {
  const messy = {
    buddy: { name: "  Pip  ", fullness: 140, happiness: -3, energy: "5", xp: 12.7, lastActionAt: { feed: NOW, nap: 1 } },
    settings: { freezeTime: "yes" },
    extra: 1,
  };
  const once = normalizeState(messy, NOW);
  assert.deepEqual(normalizeState(once, NOW + 5_000), once);
});

test("normalizing does not mutate its input and shares no nested object", () => {
  const raw = {
    buddy: { name: " Pip ", fullness: 150, xp: -4, lastActionAt: { pet: NOW, junk: "x" } },
    settings: { agentSync: false },
  };
  const before = structuredClone(raw);
  const out = normalizeState(raw, NOW);
  assert.deepEqual(raw, before);
  assert.notEqual(out, raw);
  assert.notEqual(out.buddy, raw.buddy);
  assert.notEqual(out.buddy.lastActionAt, raw.buddy.lastActionAt);
  assert.notEqual(out.settings, raw.settings);
});

test("a missing, mistyped or non-finite Need gets 80", () => {
  for (const bad of [undefined, null, "5", true, NaN, Infinity, -Infinity, {}, []]) {
    const out = normalizeState(withBuddy({ fullness: bad, hydration: bad, happiness: bad, energy: bad, cleanliness: bad }), NOW);
    assert.equal(out.buddy.fullness, 80, `Need = ${String(bad)}`);
    assert.equal(out.buddy.hydration, 80);
    assert.equal(out.buddy.happiness, 80);
    assert.equal(out.buddy.energy, 80);
    assert.equal(out.buddy.cleanliness, 80);
  }
});

test("a Buddy stored before Cleanliness or Hydration existed loads with that Need at 80 and keeps the rest", () => {
  for (const need of ["cleanliness", "hydration"]) {
    const { [need]: _, ...before } = STORED.buddy;
    assert.deepEqual(normalizeState({ ...STORED, buddy: before }, NOW), { ...STORED, buddy: { ...STORED.buddy, [need]: 80 } }, need);
  }
});

test("Needs are clamped to 0–100 and keep fractions", () => {
  const out = normalizeState(withBuddy({ fullness: 140, hydration: -0.5, happiness: -3, energy: 42.5, cleanliness: 100.5 }), NOW);
  assert.equal(out.buddy.fullness, 100);
  assert.equal(out.buddy.hydration, 0);
  assert.equal(out.buddy.happiness, 0);
  assert.equal(out.buddy.energy, 42.5);
  assert.equal(out.buddy.cleanliness, 100);
});

test("xp is floored and kept at or above 0", () => {
  const xpOf = (xp) => normalizeState(withBuddy({ xp }), NOW).buddy.xp;
  assert.equal(xpOf(12.7), 12);
  assert.equal(xpOf(-4), 0);
  assert.equal(xpOf(-0.5), 0);
  for (const bad of [undefined, null, "5", NaN, Infinity]) assert.equal(xpOf(bad), 0);
});

test("a mistyped sleeping or setting gets its default", () => {
  for (const bad of [undefined, null, 1, 0, "true", {}]) {
    const out = normalizeState(
      { buddy: { sleeping: bad }, settings: { agentSync: bad, freezeTime: bad, reducedMotion: bad } },
      NOW,
    );
    assert.equal(out.buddy.sleeping, false);
    assert.deepEqual(out.settings, FRESH.settings);
  }
});

test("a missing or non-finite lastUpdatedAt becomes now", () => {
  for (const bad of [undefined, null, "1", NaN, Infinity]) {
    assert.equal(normalizeState(withBuddy({ lastUpdatedAt: bad }), NOW).buddy.lastUpdatedAt, NOW);
  }
  // A future anchor is kept: clock rollback is handled by advancing time.
  assert.equal(normalizeState(withBuddy({ lastUpdatedAt: NOW + 9 }), NOW).buddy.lastUpdatedAt, NOW + 9);
});

test("lastActionAt keeps only finite numbers under pet, feed, water, play and clean", () => {
  const out = normalizeState(
    withBuddy({ lastActionAt: { pet: NOW, feed: "1", water: NOW - 2, play: NaN, clean: NOW - 1, sleep: NOW, nap: NOW } }),
    NOW,
  );
  assert.deepEqual(out.buddy.lastActionAt, { pet: NOW, water: NOW - 2, clean: NOW - 1 });
});

test("an invalid or non-string name falls back to Mochi; a valid one is trimmed", () => {
  for (const bad of [undefined, null, 42, "", "   ", "a\u0007b", "🐱".repeat(25)]) {
    assert.equal(normalizeState(withBuddy({ name: bad }), NOW).buddy.name, "Mochi");
  }
  assert.equal(normalizeState(withBuddy({ name: "  Pip " }), NOW).buddy.name, "Pip");
});

test("unknown keys are dropped", () => {
  const out = normalizeState({ buddy: { ...FRESH.buddy, color: "grey" }, settings: { ...FRESH.settings, theme: 1 }, v: 2 }, NOW);
  assert.deepEqual(out, FRESH);
});

test("validateName accepts a trimmed name of 1–24 code points", () => {
  assert.deepEqual(validateName("  Pip  "), { ok: true, name: "Pip" });
  assert.deepEqual(validateName("a"), { ok: true, name: "a" });
  assert.deepEqual(validateName("x".repeat(24)), { ok: true, name: "x".repeat(24) });
});

test("validateName counts an emoji as one code point", () => {
  assert.deepEqual(validateName("🐱".repeat(24)), { ok: true, name: "🐱".repeat(24) });
  assert.deepEqual(validateName("🐱".repeat(25)), { ok: false, reason: "tooLong" });
});

test("validateName rejects 25 code points", () => {
  assert.deepEqual(validateName("x".repeat(25)), { ok: false, reason: "tooLong" });
});

test("validateName rejects empty, whitespace-only and non-string input", () => {
  for (const bad of ["", "   ", "\t\n ", undefined, null, 5, {}]) {
    assert.deepEqual(validateName(bad), { ok: false, reason: "empty" }, `input = ${String(bad)}`);
  }
});

test("validateName rejects control characters", () => {
  for (const bad of ["a\u0000b", "Pip\u0007", "a\tb", "a\nb", "a\u007fb", "a\u0085b"]) {
    assert.deepEqual(validateName(bad), { ok: false, reason: "control" }, JSON.stringify(bad));
  }
});

test("Level is 1 + floor(xp / 100)", () => {
  assert.equal(levelOf(0), 1);
  assert.equal(levelOf(99), 1);
  assert.equal(levelOf(100), 2);
  assert.equal(levelOf(101), 2);
  assert.equal(levelOf(250), 3);
});
