import { test } from "node:test";
import assert from "node:assert/strict";
import * as strings from "../mods/herdr-buddy/lib/strings.js";

const MOODS = {
  asleep: "Asleep",
  reacting: "Reacting",
  hungry: "Hungry",
  tired: "Tired",
  sad: "Sad",
  curious: "Curious",
  celebrating: "Celebrating",
  busy: "Busy",
  content: "Content",
};
const REJECTIONS = {
  asleep: "Mochi is asleep",
  full: "Mochi is full",
  tooTired: "Mochi is too tired",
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
  assert.equal(strings.REACTIONS.play("Kuro"), "Kuro is playing");
});

test("every Need and care action has a label", () => {
  assert.deepEqual(strings.NEED_LABELS, { fullness: "Fullness", happiness: "Happiness", energy: "Energy" });
  assert.deepEqual(strings.ACTION_LABELS, { pet: "Pet", feed: "Feed", play: "Play", sleep: "Sleep", wake: "Wake" });
});

test("Level, level-up and XP lines read as the spec writes them", () => {
  assert.equal(strings.levelText(3), "Level 3");
  assert.equal(strings.levelUpText(3), "Level 3!");
  assert.equal(strings.xpText(3, 240), "Lv 3 · 240 XP");
});
