import { readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { VISITS } from "../mods/herdr-buddy/lib/constants.js";
import { ROAM_START, dropRoam, furnish, guideRoam, settleRoam, stepRoam } from "../mods/herdr-buddy/lib/roam.js";

// The given values in turn, then the last one forever.
const script = (...values) => () => (values.length > 1 ? values.shift() : values[0]);
const TRIP = 0;
const NO_TRIP = 0.5;
// A repeatable stand-in for Math.random (Park–Miller), for long walks.
const seeded = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

const seen = ({ kind, at, from, visit }) => ({ kind, at, from, ...(visit && { visit }) });

// Ticks n times from the start. Each stretch is one returned object and the ticks it stayed the value.
const walk = (cells, random, n, roam = ROAM_START) => {
  const stretches = [];
  for (let i = 0; i < n; i++) {
    const next = stepRoam(roam, cells, random);
    if (next !== roam) stretches.push({ ...seen(next), ticks: 0 });
    if (stretches.length) stretches.at(-1).ticks += 1;
    roam = next;
  }
  return stretches;
};

const randoms = () => [script(0), script(0.999999), seeded(1), seeded(42), seeded(2024)];

const besideItsThing = (visit, cells) => furnish(cells).find(([name]) => name === VISITS[visit].thing)[1] + VISITS[visit].spotOffset;

test("a long roam stays inside the yard on whole spots; a run covers 1 to 5 spots, and a trip to a Visit ends beside its thing", () => {
  for (const cells of [1, 2, 3, 5, 7, 20]) {
    for (const random of randoms()) {
      for (const { kind, at, from, visit } of walk(cells, random, 3000)) {
        assert.ok(Number.isInteger(at) && at >= 0 && at <= cells, `at ${at} of ${cells}`);
        if (kind !== "run") continue;
        assert.ok(Number.isInteger(from) && from >= 0 && from <= cells, `from ${from} of ${cells}`);
        const distance = Math.abs(at - from);
        assert.ok(distance >= 1 && (visit || distance <= 5), `run ${from}→${at}`);
        if (visit) assert.equal(at, besideItsThing(visit, cells), `${visit} in ${cells + 1} spots`);
      }
    }
  }
});

test("in every yard up to 41 spots, the room's things, each drawn its nudge off its spot, share no art pixel and stay inside the yard's spots", () => {
  // A scene still's art pixels as [x, y], from the <rect>s of its 32 × 32 grid.
  const still = (name) =>
    [...readFileSync(new URL(`../mods/herdr-buddy/assets/scene/${name}.svg`, import.meta.url), "utf8").matchAll(/<rect x="(\d+)" y="(\d+)" width="(\d+)" height="(\d+)"/g)]
      .map((m) => m.slice(1).map(Number))
      .flatMap(([x, y, w, h]) => Array.from({ length: w * h }, (_, i) => [x + (i % w), y + Math.floor(i / w)]));
  // The litter box is drawn clean or dirty, so it holds the pixels of both.
  const pixels = { "litter-box": [...still("litter-box"), ...still("litter-box-dirty")] };
  for (let cells = 0; cells <= 40; cells++) {
    const taken = new Map();
    for (const [name, spot, nudge] of furnish(cells)) {
      pixels[name] ??= still(name);
      assert.ok(pixels[name].length > 0, `${name} has art pixels`);
      for (const [x, y] of pixels[name]) {
        const column = spot * 32 + nudge + x;
        assert.ok(column >= 0 && column < (cells + 1) * 32, `${name} leaves a yard of ${cells + 1} spots`);
        const under = taken.get(`${column},${y}`);
        assert.ok(under === undefined || under === name, `${name} over ${under} in a yard of ${cells + 1} spots`);
        taken.set(`${column},${y}`, name);
      }
    }
  }
});

test("a run lasts a tick per spot and ends in a sit, a groom or its Visit; a groom lasts 4 ticks, a sit 1 to 3, a Visit its ticks, then it runs", () => {
  for (const random of randoms()) {
    const stretches = walk(7, random, 3000).slice(0, -1);
    stretches.forEach((s, i) => {
      const next = stretches[i + 1];
      if (s.kind === "run") assert.equal(s.ticks, Math.abs(s.at - s.from));
      if (s.kind === "groom") assert.equal(s.ticks, 4);
      if (s.kind === "sit") assert.ok(s.ticks >= 1 && s.ticks <= 3, `sat ${s.ticks}`);
      if (s.kind === "visit") assert.equal(s.ticks, VISITS[s.visit].ticks, s.visit);
      if (!next) return;
      if (s.kind === "run" && s.visit) assert.deepEqual(seen(next), { kind: "visit", at: s.at, from: s.at, visit: s.visit });
      else if (s.kind === "run") assert.ok(["sit", "groom"].includes(next.kind) && next.at === s.at);
      else assert.deepEqual([next.kind, next.from], ["run", s.at]);
    });
  }
});

test("about one pause in three is a groom, one new run in four is a trip to a Visit, and the Buddy is on the move about half the time", () => {
  const stretches = walk(9, seeded(7), 20_000);
  const pauses = stretches.filter((s) => s.kind === "sit" || s.kind === "groom");
  const grooms = pauses.filter((s) => s.kind === "groom").length / pauses.length;
  const runs = stretches.filter((s) => s.kind === "run");
  const trips = runs.filter((s) => s.visit).length / runs.length;
  const moving = runs.reduce((n, s) => n + s.ticks, 0) / 20_000;
  assert.ok(grooms > 0.28 && grooms < 0.38, `grooms ${grooms}`);
  assert.ok(trips > 0.22 && trips < 0.28, `trips ${trips}`);
  assert.ok(moving > 0.4 && moving < 0.6, `moving ${moving}`);
});

test("by itself it perches, scratches and uses the litter box, each about as often, never eats, drinks or sleeps, and always goes somewhere else", () => {
  const stretches = walk(9, seeded(11), 40_000);
  const trips = stretches.filter((s) => s.kind === "run" && s.visit);
  for (const visit of ["perch", "scratch", "litter"]) {
    const share = trips.filter((s) => s.visit === visit).length / trips.length;
    assert.ok(share > 0.27 && share < 0.4, `${visit} ${share}`);
  }
  assert.ok(trips.every((s) => !["eat", "drink", "sleep"].includes(s.visit) && s.at !== s.from));
});

test("ticks that change nothing a person sees return the same object; a new kind or spot is a new object", () => {
  const random = script(NO_TRIP, 0.5, 0.2, NO_TRIP, 0, 0.5, 0.9, TRIP, 0);
  let roam = stepRoam(ROAM_START, 5, random);
  assert.deepEqual(seen(roam), { kind: "run", at: 3, from: 0 });
  const steps = [];
  for (let i = 0; i < 18; i++) {
    const next = stepRoam(roam, 5, random);
    steps.push(next === roam ? "same" : seen(next));
    roam = next;
  }
  assert.deepEqual(steps, [
    "same", "same",
    { kind: "groom", at: 3, from: 3 },
    "same", "same", "same",
    { kind: "run", at: 0, from: 3 },
    "same", "same",
    { kind: "sit", at: 0, from: 0 },
    "same", "same",
    { kind: "run", at: 5, from: 0, visit: "perch" },
    "same", "same", "same", "same",
    { kind: "visit", at: 5, from: 5, visit: "perch" },
  ]);
});

test("with no spot to run to, it sits forever and the same object comes back", () => {
  let roam = ROAM_START;
  for (let i = 0; i < 50; i++) assert.equal((roam = stepRoam(roam, 0, seeded(3))), ROAM_START);
  roam = { kind: "groom", at: 0, from: 0, steps: 4 };
  const stretches = walk(0, seeded(3), 50, roam);
  assert.deepEqual(stretches, [{ kind: "sit", at: 0, from: 0, ticks: 47 }]);
});

test("settling a run sits at the spot nearest where it is drawn, between where it started and where it was going", () => {
  const right = { kind: "run", at: 4, from: 1, steps: 3 };
  const left = { kind: "run", at: 1, from: 4, steps: 3, visit: "litter" };
  for (const [run, ms, at] of [
    [right, -800, 1], [right, 0, 1], [right, 499, 1], [right, 500, 2], [right, 1600, 3], [right, 2600, 4], [right, 60_000, 4],
    [left, 0, 4], [left, 700, 3], [left, 1400, 3], [left, 3000, 1], [left, 9000, 1],
  ]) {
    assert.deepEqual(settleRoam(run, ms, 9), { kind: "sit", at, from: at, steps: 1 }, `${run.from}→${run.at} at ${ms} ms`);
  }
});

test("settling a sit keeps it, settling a groom or a Visit sits on the same spot, and either carries on from there", () => {
  const sat = { kind: "sit", at: 3, from: 3, steps: 2 };
  assert.equal(settleRoam(sat, 5000, 9), sat);
  const groomed = settleRoam({ kind: "groom", at: 6, from: 6, steps: 3 }, 2000, 9);
  assert.deepEqual(groomed, { kind: "sit", at: 6, from: 6, steps: 1 });
  assert.deepEqual(seen(stepRoam(groomed, 9, script(NO_TRIP, 0))), { kind: "run", at: 1, from: 6 });
  assert.deepEqual(settleRoam({ kind: "visit", at: 8, from: 8, steps: 4, visit: "perch" }, 2000, 9), { kind: "sit", at: 8, from: 8, steps: 1 });
  const stopped = settleRoam({ kind: "run", at: 5, from: 0, steps: 5 }, 2200, 9);
  assert.deepEqual(seen(stepRoam(stopped, 9, script(0.999999))), { kind: "run", at: 7, from: 2 });
});

test("a drop sits on its spot, or on the yard's nearest end, and runs on from there", () => {
  // -0 is what Math.round gives just left of spot 0.
  for (const [at, cells, sits] of [[3, 9, 3], [0, 9, 0], [-0, 9, 0], [-1, 9, 0], [9, 9, 9], [12, 9, 9], [2, 0, 0]]) {
    assert.deepEqual(dropRoam(at, cells), { kind: "sit", at: sits, from: sits, steps: 1 }, `${at} in 0..${cells}`);
  }
  assert.deepEqual(seen(stepRoam(dropRoam(4, 9), 9, script(NO_TRIP, 0))), { kind: "run", at: 0, from: 4 });
});

test("after the yard shrinks, the next value is inside the new range and the roam goes on inside it", () => {
  for (const roam of [
    { kind: "sit", at: 7, from: 7, steps: 2 },
    { kind: "groom", at: 6, from: 6, steps: 4 },
    { kind: "run", at: 9, from: 4, steps: 2 },
    { kind: "visit", at: 8, from: 8, steps: 3, visit: "perch" },
  ]) {
    for (const cells of [0, 2, 3]) {
      const next = stepRoam({ ...roam }, cells, seeded(5));
      assert.ok(next.at <= cells && next.from <= cells, `${roam.kind} at ${roam.at} into ${cells}`);
      for (const s of walk(cells, seeded(9), 200, next)) assert.ok(s.at <= cells && s.from <= cells);
    }
  }
  assert.equal(settleRoam({ kind: "run", at: 9, from: 4, steps: 5 }, 4000, 6).at, 6);
  assert.equal(settleRoam({ kind: "sit", at: 9, from: 9, steps: 1 }, 0, 6).at, 6);
});

test("each render decides once: go on, hold on the bed, start for the bed, or settle where it is drawn", () => {
  const run = { kind: "run", at: 4, from: 1, steps: 3 };
  const toTree = { kind: "run", at: 5, from: 1, steps: 4, visit: "perch" };
  const perching = { kind: "visit", at: 5, from: 5, steps: 6, visit: "perch" };
  const toBowl = { kind: "run", at: 2, from: 0, steps: 2, visit: "eat" };
  const eating = { kind: "visit", at: 2, from: 2, steps: 4, visit: "eat" };
  const toWater = { kind: "run", at: 4, from: 0, steps: 4, visit: "drink" };
  const drinking = { kind: "visit", at: 4, from: 4, steps: 3, visit: "drink" };
  const toBed = { kind: "run", at: 2, from: 5, steps: 3, visit: "sleep" };
  const onBed = { kind: "visit", at: 2, from: 2, steps: Infinity, visit: "sleep" };
  const sit = (at) => ({ kind: "sit", at, from: at });
  const roaming = { cells: 5, ms: 0, asleep: false, canMove: true, moodRoams: true };
  const asleep = { ...roaming, asleep: true, moodRoams: false };
  for (const [why, roam, facts, want, roams] of [
    ["roaming goes on", run, roaming, "same", true],
    ["a Mood that does not roam stops a run where it is drawn", run, { ...roaming, ms: 1600, moodRoams: false }, sit(3), false],
    ["so does an inactive window, settings, Reduced motion or a tall panel", run, { ...roaming, ms: 1600, canMove: false }, sit(3), false],
    ["a trip goes on like a run", toTree, roaming, "same", true],
    ["a Visit it made by itself stops like a run", perching, { ...roaming, moodRoams: false }, sit(5), false],
    ["going to its bowl goes on in any Mood", toBowl, { ...roaming, moodRoams: false }, "same", true],
    ["so does eating", eating, { ...roaming, moodRoams: false }, "same", true],
    ["going to drink goes on in any Mood too, since a person starts it", toWater, { ...roaming, moodRoams: false }, "same", true],
    ["so does drinking", drinking, { ...roaming, moodRoams: false }, "same", true],
    ["but neither once it may not move", toBowl, { ...roaming, ms: 1000, canMove: false }, sit(1), false],
    ["asleep, it stops where it is drawn and starts for the bed", run, { ...asleep, ms: 2000 }, { kind: "run", at: 2, from: 3, visit: "sleep" }, true],
    ["already at the bed's spot, it lies down there at once", sit(2), asleep, { kind: "visit", at: 2, from: 2, visit: "sleep" }, false],
    ["so it does while it may not move", sit(2), { ...asleep, canMove: false }, { kind: "visit", at: 2, from: 2, visit: "sleep" }, false],
    ["going to bed goes on", toBed, asleep, "same", true],
    ["but stops where it is drawn once it may not move", toBed, { ...asleep, ms: 1000, canMove: false }, sit(4), false],
    ["lying on its bed, it stays there while it may not move", onBed, { ...asleep, canMove: false }, "same", false],
    ["with no bed in the yard it sleeps where it stops", run, { ...asleep, cells: 3, ms: 1000 }, sit(2), false],
    ["woken on its bed, it sits there and roams on", onBed, roaming, sit(2), true],
    ["woken on its way to bed, it stops where it is drawn", toBed, { ...roaming, ms: 1000, moodRoams: false }, sit(4), false],
    ["after a reload, a sleeping Buddy is on its bed at once, even while it may not move", ROAM_START, { ...asleep, canMove: false }, { kind: "visit", at: 2, from: 2, visit: "sleep" }, false],
    ["an awake one starts on spot 0", ROAM_START, roaming, sit(0), true],
    ["with no bed in the yard yet, nothing has moved", ROAM_START, { ...asleep, cells: 3 }, "same", false],
    ["a Visit whose thing moved in a resize ends as a sit", perching, { ...roaming, cells: 7 }, sit(5), true],
    ["lying on a bed that moved, it starts for the bed again", onBed, { ...asleep, cells: 7 }, { kind: "run", at: 3, from: 2, visit: "sleep" }, true],
    ["a yard that shrank under it pulls it inside", run, { ...roaming, cells: 2 }, sit(1), true],
  ]) {
    const next = guideRoam(roam, facts);
    if (want === "same") assert.equal(next.roam, roam, why);
    else assert.deepEqual(seen(next.roam), want, why);
    assert.equal(next.roams, roams, why);
  }
});
