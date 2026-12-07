import { test } from "node:test";
import assert from "node:assert/strict";
import { validateName } from "../mods/herdr-buddy/lib/model.js";
import * as strings from "../mods/herdr-buddy/lib/strings.js";

const MOODS = {
  asleep: "Asleep",
  reacting: "Reacting",
  hungry: "Hungry",
  thirsty: "Thirsty",
  tired: "Tired",
  sad: "Sad",
  dirty: "Dirty",
  curious: "Curious",
  celebrating: "Celebrating",
  busy: "Busy",
  content: "Content",
};
const REJECTIONS = {
  asleep: "Mochi is asleep",
  full: "Mochi is full",
  quenched: "Mochi isn't thirsty",
  tooTired: "Mochi is too tired",
  clean: "Mochi's litter box is already clean",
  cooldown: "Ready in 12s",
  alreadyAwake: "Mochi is already awake",
  alreadyAsleep: "Mochi is already asleep",
};

test("every Mood deriveMood can return has its GLOSSARY name", () => {
  assert.deepEqual(strings.MOOD_LABELS, MOODS);
});

test("every rejection reason has its text, naming the Buddy", () => {
  assert.deepEqual(Object.keys(strings.REJECTIONS).sort(), Object.keys(REJECTIONS).sort());
  for (const [code, text] of Object.entries(REJECTIONS)) {
    assert.equal(strings.REJECTIONS[code]("Mochi", { code, secondsLeft: 12 }), text);
  }
  assert.equal(strings.REJECTIONS.asleep("Kuro", { code: "asleep" }), "Kuro is asleep");
});

test("every Reaction has its text, naming the Buddy", () => {
  assert.equal(strings.REACTIONS.pet("Kuro"), "Kuro purrs ♥");
  assert.equal(strings.REACTIONS.feed("Kuro"), "Kuro is eating");
  assert.equal(strings.REACTIONS.water("Kuro"), "Kuro is drinking");
  assert.equal(strings.REACTIONS.play("Kuro"), "Kuro is playing");
  assert.equal(strings.REACTIONS.clean("Kuro"), "Kuro's litter box is clean");
});

test("every Agent status has its line, keyed by the status Herdr reports", () => {
  assert.deepEqual(strings.AGENT_STATUS_LINES, {
    working: "A coding agent is working",
    blocked: "A coding agent needs you",
    done: "A coding agent is done",
    idle: "Coding agents are idle",
    none: "No coding agents here",
  });
});

test("every Need and care action has a label", () => {
  assert.deepEqual(strings.NEED_LABELS, { fullness: "Fullness", hydration: "Hydration", happiness: "Happiness", energy: "Energy", cleanliness: "Cleanliness" });
  assert.deepEqual(strings.ACTION_LABELS, { pet: "Pet", feed: "Feed", water: "Water", play: "Play", clean: "Clean", sleep: "Sleep", wake: "Wake" });
});

test("level-up and XP lines read as the spec writes them", () => {
  assert.equal(strings.levelUpText(3), "Level 3!");
  assert.equal(strings.xpText(3, 240), "Lv 3 · 240 XP");
});

test("every way validateName rejects a name has its text", () => {
  const reasons = ["   ", "a\u0007b", "x".repeat(25)].map((name) => validateName(name).reason);
  assert.deepEqual(Object.keys(strings.NAME_REJECTIONS).sort(), reasons.sort());
  assert.deepEqual(strings.NAME_REJECTIONS, {
    empty: "Enter a name",
    control: "No control characters",
    tooLong: "24 characters at most",
  });
});

test("the settings view reads as the spec names it", () => {
  assert.equal(strings.SETTINGS_TITLE, "Settings");
  assert.equal(strings.NAME_LABEL, "Name");
  assert.equal(strings.NAME_SAVED, "Name saved");
  assert.deepEqual(
    [strings.SAVE_NAME_GLYPH, strings.SAVE_NAME, strings.DISCARD_NAME_GLYPH, strings.DISCARD_NAME],
    ["✓", "Save name", "✕", "Discard changes"],
  );
  assert.deepEqual(strings.SETTING_LABELS, {
    agentSync: "Agent sync",
    freezeTime: "Freeze time",
    reducedMotion: "Reduced motion",
  });
  assert.deepEqual([strings.onOffText(true), strings.onOffText(false)], ["On", "Off"]);
  assert.deepEqual(
    [strings.RESET, strings.CONFIRM_RESET, strings.CANCEL, strings.DONE],
    ["Reset", "Confirm reset", "Cancel", "Done"],
  );
  assert.equal(strings.resetPrompt("Kuro"), "Reset Kuro? Everything starts over.");
});
