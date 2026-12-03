import { test } from "node:test";
import assert from "node:assert/strict";
import { ROAM_START, settleRoam, stepRoam } from "../mods/herdr-buddy/lib/roam.js";

// The given values in turn, then the last one forever.
const script = (...values) => () => (values.length > 1 ? values.shift() : values[0]);
// A repeatable stand-in for Math.random (Park–Miller), for long walks.
const seeded = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

const seen = ({ kind, at, from }) => ({ kind, at, from });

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

test("a long roam stays inside the yard on whole spots, and every run covers 1 to 5 spots", () => {
  for (const cells of [1, 2, 3, 5, 7, 20]) {
    for (const random of randoms()) {
      for (const { kind, at, from } of walk(cells, random, 3000)) {
        assert.ok(Number.isInteger(at) && at >= 0 && at <= cells, `at ${at} of ${cells}`);
        if (kind !== "run") continue;
        assert.ok(Number.isInteger(from) && from >= 0 && from <= cells, `from ${from} of ${cells}`);
        const distance = Math.abs(at - from);
        assert.ok(distance >= 1 && distance <= 5, `run ${from}→${at}`);
      }
    }
  }
});

test("a run lasts a tick per spot and ends in a sit or a groom; a groom lasts 4 ticks and a sit 1 to 3, then it runs", () => {
  for (const random of randoms()) {
    const stretches = walk(7, random, 3000).slice(0, -1);
    stretches.forEach((s, i) => {
      const next = stretches[i + 1];
      if (s.kind === "run") assert.equal(s.ticks, Math.abs(s.at - s.from));
      if (s.kind === "groom") assert.equal(s.ticks, 4);
      if (s.kind === "sit") assert.ok(s.ticks >= 1 && s.ticks <= 3, `sat ${s.ticks}`);
      if (!next) return;
      if (s.kind === "run") assert.ok(["sit", "groom"].includes(next.kind) && next.at === s.at);
      else assert.deepEqual([next.kind, next.from], ["run", s.at]);
    });
  }
});

test("about one pause in three is a groom, and the Buddy is on the move about half the time", () => {
  const stretches = walk(9, seeded(7), 20_000);
  const pauses = stretches.filter((s) => s.kind !== "run");
  const grooms = pauses.filter((s) => s.kind === "groom").length / pauses.length;
  const moving = stretches.filter((s) => s.kind === "run").reduce((n, s) => n + s.ticks, 0) / 20_000;
  assert.ok(grooms > 0.28 && grooms < 0.38, `grooms ${grooms}`);
  assert.ok(moving > 0.4 && moving < 0.6, `moving ${moving}`);
});

test("ticks that change nothing a person sees return the same object; a new kind or spot is a new object", () => {
  const random = script(0.5, 0.2, 0, 0.5, 0.9);
  let roam = stepRoam(ROAM_START, 5, random);
  assert.deepEqual(seen(roam), { kind: "run", at: 3, from: 0 });
  const steps = [];
  for (let i = 0; i < 12; i++) {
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
  const left = { kind: "run", at: 1, from: 4, steps: 3 };
  for (const [run, ms, at] of [
    [right, -800, 1], [right, 0, 1], [right, 499, 1], [right, 500, 2], [right, 1600, 3], [right, 2600, 4], [right, 60_000, 4],
    [left, 0, 4], [left, 700, 3], [left, 1400, 3], [left, 3000, 1], [left, 9000, 1],
  ]) {
    assert.deepEqual(settleRoam(run, ms, 9), { kind: "sit", at, from: at, steps: 1 }, `${run.from}→${run.at} at ${ms} ms`);
  }
});

test("settling a sit keeps it, settling a groom sits on the same spot, and either carries on from there", () => {
  const sat = { kind: "sit", at: 3, from: 3, steps: 2 };
  assert.equal(settleRoam(sat, 5000, 9), sat);
  const groomed = settleRoam({ kind: "groom", at: 6, from: 6, steps: 3 }, 2000, 9);
  assert.deepEqual(groomed, { kind: "sit", at: 6, from: 6, steps: 1 });
  assert.deepEqual(seen(stepRoam(groomed, 9, script(0))), { kind: "run", at: 1, from: 6 });
  const stopped = settleRoam({ kind: "run", at: 5, from: 0, steps: 5 }, 2200, 9);
  assert.deepEqual(seen(stepRoam(stopped, 9, script(0.999999))), { kind: "run", at: 7, from: 2 });
});

test("after the yard shrinks, the next value is inside the new range and the roam goes on inside it", () => {
  for (const roam of [
    { kind: "sit", at: 7, from: 7, steps: 2 },
    { kind: "groom", at: 6, from: 6, steps: 4 },
    { kind: "run", at: 9, from: 4, steps: 2 },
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
