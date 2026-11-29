// Loads the real main.js against a fake Herdr host, so the glue rules
// (spec §3 Storage and Lifetime, §7) are checked by counting setShared calls.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { applyAction } from "../mods/herdr-buddy/lib/engine.js";
import { createInitialState, normalizeState } from "../mods/herdr-buddy/lib/model.js";

const CHAIN = "const el = new Proxy({}, { get: () => () => el });";
const FAKES = {
  "gpui-kit": `${CHAIN} export class View {} export const div = () => el; export const image = () => el;`,
  "gpui-base": `${CHAIN} export const h_flex = () => el; export const v_flex = () => el;`,
  herdr: `
    const h = () => globalThis.host;
    export const shared = (k) => h().store[k];
    // shared.json is JSON, so a stored value comes back as a copy.
    export const setShared = (k, v) => { h().writes.push(k); h().store[k] = JSON.parse(JSON.stringify(v)); return null; };
    export const checking = () => h().checking;
    export const window = () => (h().checking ? null : { visible: h().visible });
    export const settings = () => ({ zoom: 1 });
    export const theme = () => ({});`,
};
registerHooks({
  resolve: (spec, ctx, next) =>
    Object.hasOwn(FAKES, spec) ? { url: `fake:${spec}`, shortCircuit: true } : next(spec, ctx),
  load: (url, ctx, next) =>
    url.startsWith("fake:") ? { format: "module", source: FAKES[url.slice(5)], shortCircuit: true } : next(url, ctx),
});
const { default: Buddy } = await import("../mods/herdr-buddy/main.js");

const KEY = "herdr-buddy.state.v1";
const T0 = 1_700_000_000_000;
const MIN = 60_000;
let host;

beforeEach((t) => {
  host = globalThis.host = { store: {}, writes: [], checking: false, visible: true };
  t.mock.timers.enable({ apis: ["Date"], now: T0 });
});

// One panel copy, as the host makes it: init, then the minute timer firing.
function open() {
  const timers = [];
  const view = new Buddy();
  view.init(undefined, { timer: { every: (ms, fn) => timers.push({ ms, fn }) } });
  return { view, timers, tick: () => timers.forEach(({ fn }) => fn({})) };
}

test("an empty key is written once at init, as a fresh Buddy", () => {
  open();
  open();
  assert.equal(host.writes.length, 1);
  assert.deepEqual(host.store[KEY], createInitialState(T0));
});

test("a malformed value is repaired and written once at init", () => {
  const raw = { buddy: { name: 7, fullness: 140, xp: -3, lastActionAt: { feed: T0, nap: 1 } }, settings: "x" };
  host.store[KEY] = raw;
  open();
  open();
  assert.equal(host.writes.length, 1);
  assert.deepEqual(host.store[KEY], normalizeState(raw, T0));
});

test("a non-object value loads and is replaced once at init", () => {
  for (const raw of [null, "junk", 42, []]) {
    host.store = { [KEY]: raw };
    host.writes = [];
    open();
    assert.equal(host.writes.length, 1);
    assert.deepEqual(host.store[KEY], createInitialState(T0));
  }
});

test("a good stored Buddy is not rewritten at init, whatever its key order", () => {
  // Feed then Pet stores lastActionAt as { feed, pet }; normalizing gives { pet, feed }.
  const fed = applyAction(createInitialState(T0 - 10 * MIN), "feed", T0 - 2 * MIN).state;
  const petted = applyAction(fed, "pet", T0 - MIN).state;
  assert.deepEqual(Object.keys(petted.buddy.lastActionAt), ["feed", "pet"]);
  host.store[KEY] = JSON.parse(JSON.stringify(petted));
  open();
  assert.equal(host.writes.length, 0);
});

test("while checking, init writes nothing and starts no timer", () => {
  host.checking = true;
  const { timers } = open();
  assert.equal(host.writes.length, 0);
  assert.equal(timers.length, 0);
});

test("the timer runs once a minute", () => {
  const { timers } = open();
  assert.deepEqual(timers.map((x) => x.ms), [MIN]);
});

test("two copies ticking together write once per shown change", (t) => {
  const a = open();
  const b = open();
  host.writes = [];
  // Awake fullness 80 → 79.5 after 15 min, still shown as 80.
  t.mock.timers.setTime(T0 + 15 * MIN);
  a.tick();
  b.tick();
  assert.equal(host.writes.length, 0);
  t.mock.timers.setTime(T0 + 16 * MIN);
  a.tick();
  b.tick();
  assert.equal(host.writes.length, 1);
  assert.equal(host.store[KEY].buddy.lastUpdatedAt, T0 + 16 * MIN);
  assert.equal(host.store[KEY].buddy.fullness, 80 - 16 / 30);
});

test("a hidden window ticks without writing, and catches up once shown", (t) => {
  const a = open();
  host.writes = [];
  host.visible = false;
  t.mock.timers.setTime(T0 + 60 * MIN);
  a.tick();
  assert.equal(host.writes.length, 0);
  host.visible = true;
  a.tick();
  assert.equal(host.writes.length, 1);
  assert.equal(host.store[KEY].buddy.lastUpdatedAt, T0 + 60 * MIN);
});

test("care actions in different copies build on the latest state", (t) => {
  const a = open();
  const b = open();
  host.writes = [];
  t.mock.timers.setTime(T0 + 1_000);
  assert.equal(a.view.act("pet").accepted, true);
  const second = b.view.act("pet");
  assert.equal(second.accepted, false);
  assert.equal(second.reason.code, "cooldown");
  t.mock.timers.setTime(T0 + 2_000);
  assert.equal(b.view.act("feed").accepted, true);
  t.mock.timers.setTime(T0 + 3_000);
  assert.equal(a.view.act("play").accepted, true);
  assert.equal(host.writes.length, 3);
  const { buddy } = host.store[KEY];
  assert.equal(buddy.xp, 2 + 3 + 5);
  assert.equal(buddy.fullness, 100);
  assert.deepEqual(buddy.lastActionAt, { pet: T0 + 1_000, feed: T0 + 2_000, play: T0 + 3_000 });
});

test("a rejected action writes nothing", () => {
  const a = open();
  host.writes = [];
  assert.equal(a.view.act("wake").accepted, false);
  assert.equal(host.writes.length, 0);
});

test("render writes nothing, even over a malformed value", () => {
  host.checking = true;
  host.store[KEY] = "junk";
  open().view.render();
  assert.equal(host.writes.length, 0);
  assert.equal(host.store[KEY], "junk");
});
