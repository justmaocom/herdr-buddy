import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { render } from "../scripts/art.mjs";
import { deriveMood } from "../mods/herdr-buddy/lib/engine.js";
import { createInitialState } from "../mods/herdr-buddy/lib/model.js";
import { ACTIONS, LOW_NEED } from "../mods/herdr-buddy/lib/constants.js";

const ASSETS = new URL("../mods/herdr-buddy/assets/", import.meta.url);
const read = (path) => readFileSync(new URL(path, ASSETS), "utf8");

const fresh = createInitialState(0);
const stateWith = (buddy) => ({ buddy: { ...fresh.buddy, ...buddy }, settings: { ...fresh.settings, agentSync: true } });
const MOODS = [
  deriveMood(stateWith({ sleeping: true }), null, "none"),
  ...Object.keys(ACTIONS).map((reaction) => deriveMood(stateWith({}), reaction, "none")),
  ...["fullness", "energy", "happiness"].map((need) => deriveMood(stateWith({ [need]: LOW_NEED }), null, "none")),
  ...["blocked", "done", "working", "none"].map((status) => deriveMood(stateWith({}), null, status)),
];

test("the committed art is exactly what scripts/art.mjs renders, with no stale files", () => {
  const files = render();
  const svgs = readdirSync(ASSETS, { recursive: true }).filter((f) => f.endsWith(".svg"));
  assert.deepEqual(svgs.sort(), Object.keys(files).sort(), "run `node scripts/art.mjs`");
  for (const [path, svg] of Object.entries(files)) assert.equal(read(path), svg, `${path}: run \`node scripts/art.mjs\``);
});

test("every Pose and Badge deriveMood returns has a file", () => {
  for (const { mood, pose, badge } of MOODS) {
    assert.ok(existsSync(new URL(`${pose}.svg`, ASSETS)), `${mood}: no ${pose}.svg`);
    if (badge) assert.ok(existsSync(new URL(`badge/${badge}.svg`, ASSETS)), `${mood}: no badge/${badge}.svg`);
  }
});

test("every Pose has the same frame and stands on row 19", () => {
  const frame = (svg) => svg.match(/viewBox="[^"]*" width="[^"]*" height="[^"]*"/)[0];
  for (const path of Object.keys(render()).filter((p) => !p.includes("/"))) {
    const svg = read(path);
    assert.equal(frame(svg), frame(read("idle.svg")), path);
    assert.match(svg, /<rect [^>]*y="19"/, `${path}: nothing on the baseline row`);
  }
});
