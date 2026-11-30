import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { applyAction } from "../mods/herdr-buddy/lib/engine.js";
import { createInitialState, normalizeState } from "../mods/herdr-buddy/lib/model.js";

const recordingElement = (kind, arg) => {
  const node = { kind, arg, calls: [], kids: [] };
  const self = new Proxy(node, {
    get(target, prop) {
      if (typeof prop === "symbol" || prop === "then") return undefined;
      if (Object.hasOwn(target, prop)) return target[prop];
      return (...args) => {
        if (prop === "when") return args[0] ? args[1](self) : self;
        target.calls.push([prop, ...args]);
        if (prop === "child") target.kids.push(args[0]);
        if (prop === "children") target.kids.push(...args[0]);
        return self;
      };
    },
  });
  return self;
};

let host;
const asJson = (v) => JSON.parse(JSON.stringify(v));
globalThis.fake = {
  View: class {},
  div: () => recordingElement("div"),
  image: (path) => recordingElement("image", path),
  svg: (path) => recordingElement("svg", path),
  h_flex: () => recordingElement("h_flex"),
  v_flex: () => recordingElement("v_flex"),
  Progress: { new: (id) => recordingElement("Progress", id) },
  ProgressTrack: { new: () => recordingElement("ProgressTrack") },
  ProgressIndicator: { new: () => recordingElement("ProgressIndicator") },
  shared: (k) => host.store[k],
  setShared: (k, v) => {
    host.writes.push(k);
    host.store[k] = asJson(v);
    return null;
  },
  checking: () => host.checking,
  window: () => (host.checking ? null : { visible: host.visible }),
  settings: () => ({ zoom: 1 }),
  theme: () => ({}),
};
const HOST_IMPORTS = {
  "gpui-kit": ["View", "div", "image", "svg"],
  "gpui-base": ["Progress", "ProgressIndicator", "ProgressTrack", "h_flex", "v_flex"],
  herdr: ["checking", "settings", "setShared", "shared", "theme", "window"],
};
registerHooks({
  resolve: (spec, ctx, next) =>
    Object.hasOwn(HOST_IMPORTS, spec) ? { url: `fake:${spec}`, shortCircuit: true } : next(spec, ctx),
  load: (url, ctx, next) =>
    url.startsWith("fake:")
      ? {
          format: "module",
          source: HOST_IMPORTS[url.slice(5)].map((n) => `export const ${n} = globalThis.fake.${n};`).join("\n"),
          shortCircuit: true,
        }
      : next(url, ctx),
});
const { default: Buddy } = await import("../mods/herdr-buddy/main.js");

const KEY = "herdr-buddy.state.v1";
const T0 = 1_700_000_000_000;
const MIN = 60_000;
const POSE = (name) => `mods/herdr-buddy/assets/${name}.svg`;
const BADGE = (name) => `mods/herdr-buddy/assets/badge/${name}.svg`;

const reset = () => {
  host = { store: {}, writes: [], checking: false, visible: true };
};

beforeEach((t) => {
  reset();
  t.mock.timers.enable({ apis: ["Date"], now: T0 });
});

const stored = (buddy = {}, settings = {}) => {
  const fresh = createInitialState(T0);
  return { buddy: { ...fresh.buddy, ...buddy }, settings: { ...fresh.settings, ...settings } };
};

const makeCx = (timers = [], tasks = []) => {
  const cx = {
    notified: 0,
    notify: () => cx.notified++,
    timer: {
      every: (ms, fn) => timers.push({ ms, fn }),
      after: (ms, fn) => {
        const task = { ms, fn, cancelled: false, cancel: () => (task.cancelled = true) };
        tasks.push(task);
        return task;
      },
    },
  };
  return cx;
};

const nodes = (x) => (typeof x === "object" ? [x, ...x.kids.flatMap(nodes)] : []);
const texts = (x) => (typeof x === "object" ? x.kids.flatMap(texts) : x === "" ? [] : [String(x)]);
const byId = (tree, id) => nodes(tree).find((n) => n.calls.some(([m, v]) => m === "id" && v === id));
const arg = (node, method) => node.calls.find(([m]) => m === method)?.[1];
const calls = (tree, method) => nodes(tree).flatMap((n) => n.calls.filter(([m]) => m === method));

const stage = (tree) => {
  const pose = byId(tree, "pose");
  const all = texts(tree);
  return {
    pose: nodes(pose).find((n) => n.kind === "image").arg,
    badge: nodes(pose).find((n) => n.kind === "svg")?.arg ?? null,
    lines: all.slice(all.indexOf("⚙") + 1, all.indexOf("Fullness")),
  };
};

function open() {
  const timers = [];
  const tasks = [];
  const cx = makeCx(timers, tasks);
  const view = new Buddy();
  view.init(undefined, cx);
  return {
    view,
    timers,
    tasks,
    cx,
    tick: () => timers.forEach(({ fn }) => fn({})),
    render: () => view.render(cx),
    click: (id) => arg(byId(view.render(cx), id), "on_click")({}, cx),
  };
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
  host.store[KEY] = asJson(petted);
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

test("a fresh Buddy shows the panel top to bottom, its Pose as wide as the panel allows", () => {
  const p = open();
  const tree = p.render();
  assert.deepEqual(texts(tree), [
    "Herdr Buddy", "⚙",
    "Mochi", "Content", "Level 1",
    "Fullness", "80", "Happiness", "80", "Energy", "80", "Lv 1 · 0 XP",
    "Pet", "Feed", "Play", "Sleep",
  ]);
  assert.deepEqual(stage(tree), { pose: POSE("idle"), badge: null, lines: ["Mochi", "Content", "Level 1"] });
  arg(byId(tree, "root"), "on_size_change")({ width: 240, height: 600 }, p.cx);
  const image = nodes(byId(p.render(), "pose")).find((n) => n.kind === "image");
  assert.equal(arg(image, "size"), 240 - 2 * 16);
});

test("clicking the Buddy is Pet: same store, message, Pose and Badge as the Pet button", () => {
  const seen = ["pose", "pet"].map((id) => {
    reset();
    const p = open();
    host.writes = [];
    p.click(id);
    return { buddy: host.store[KEY].buddy, writes: host.writes.length, ...stage(p.render()) };
  });
  assert.deepEqual(seen[0], seen[1]);
  assert.equal(seen[0].writes, 1);
  assert.equal(seen[0].buddy.happiness, 85);
  assert.equal(seen[0].buddy.xp, 2);
  assert.deepEqual(seen[0].lines, ["Mochi", "Reacting", "Level 1", "Mochi purrs ♥"]);
  assert.equal(seen[0].pose, POSE("happy"));
  assert.equal(seen[0].badge, BADGE("pet"));
});

test("a rejected click shows its reason, writes nothing and shows no Reaction", () => {
  host.store[KEY] = stored({ sleeping: true });
  const p = open();
  host.writes = [];
  p.click("feed");
  assert.equal(host.writes.length, 0);
  assert.equal(p.cx.notified, 1);
  assert.deepEqual(stage(p.render()), {
    pose: POSE("sleep"),
    badge: BADGE("sleep"),
    lines: ["Mochi", "Asleep", "Level 1", "Mochi is asleep"],
  });
});

test("Pet on cooldown shows the seconds left and ends the Reaction", (t) => {
  const p = open();
  host.writes = [];
  p.click("pet");
  t.mock.timers.setTime(T0 + 1_000);
  p.click("pet");
  assert.equal(host.writes.length, 1);
  assert.deepEqual(stage(p.render()), {
    pose: POSE("idle"),
    badge: null,
    lines: ["Mochi", "Content", "Level 1", "Ready in 4s"],
  });
});

test("a new message cancels the last one's timer; the live timer clears the message and the Reaction", (t) => {
  const p = open();
  p.click("pet");
  t.mock.timers.setTime(T0 + 1_000);
  p.click("feed");
  assert.deepEqual(p.tasks.map(({ ms, cancelled }) => [ms, cancelled]), [[2000, true], [2000, false]]);
  assert.deepEqual(stage(p.render()), {
    pose: POSE("happy"),
    badge: BADGE("feed"),
    lines: ["Mochi", "Reacting", "Level 1", "Mochi is eating"],
  });
  const later = makeCx();
  p.tasks[1].fn(later);
  assert.equal(later.notified, 1);
  assert.deepEqual(stage(p.render()), { pose: POSE("idle"), badge: null, lines: ["Mochi", "Content", "Level 1"] });
});

test("crossing a level shows Level N! while the Pet Reaction still shows", () => {
  host.store[KEY] = stored({ xp: 98 });
  const p = open();
  p.click("pet");
  const tree = p.render();
  assert.deepEqual(stage(tree), {
    pose: POSE("happy"),
    badge: BADGE("pet"),
    lines: ["Mochi", "Reacting", "Level 2", "Level 2!"],
  });
  assert.ok(texts(tree).includes("Lv 2 · 100 XP"));
});

test("the bars show the Needs time has changed, rounded, before any write", (t) => {
  const p = open();
  host.writes = [];
  t.mock.timers.setTime(T0 + 120 * MIN);
  const tree = p.render();
  const all = texts(tree);
  assert.deepEqual(all.slice(all.indexOf("Fullness"), all.indexOf("Fullness") + 7), [
    "Fullness", "76", "Happiness", "77", "Energy", "78", "Lv 1 · 0 XP",
  ]);
  assert.deepEqual(
    nodes(tree).filter((n) => n.kind === "Progress").map((n) => [n.arg, arg(n, "value")]),
    [["fullness", 76], ["happiness", 77], ["energy", 78]],
  );
  assert.deepEqual(
    nodes(tree).filter((n) => n.kind === "ProgressIndicator").map((n) => arg(n, "w")),
    ["76%", "77%", "78%"],
  );
  assert.equal(host.writes.length, 0);
  assert.equal(host.store[KEY].buddy.fullness, 80);
});

test("the care toggle reads Sleep while awake and Wake while asleep, and Sleep clears a message", () => {
  const p = open();
  let tree = p.render();
  assert.deepEqual(texts(byId(tree, "sleep")), ["Sleep"]);
  assert.equal(byId(tree, "wake"), undefined);
  p.click("pet");
  p.click("sleep");
  tree = p.render();
  assert.deepEqual(texts(byId(tree, "wake")), ["Wake"]);
  assert.equal(byId(tree, "sleep"), undefined);
  assert.deepEqual(texts(tree).slice(-4), ["Pet", "Feed", "Play", "Wake"]);
  assert.deepEqual(p.tasks.map(({ cancelled }) => cancelled), [true]);
  assert.deepEqual(stage(tree), { pose: POSE("sleep"), badge: BADGE("sleep"), lines: ["Mochi", "Asleep", "Level 1"] });
  p.click("wake");
  tree = p.render();
  assert.deepEqual(texts(byId(tree, "sleep")), ["Sleep"]);
  assert.equal(byId(tree, "wake"), undefined);
});

test("the Pose bobs 2 px, slower asleep, and not at all with reduced motion", () => {
  const loops = (state) => {
    reset();
    host.store[KEY] = state;
    return calls(open().render(), "loop");
  };
  const awake = loops(stored());
  assert.equal(awake.length, 1);
  const [, property, { from, to, period }] = awake[0];
  assert.deepEqual([property, from, to], ["top", 0, -2]);
  const asleep = loops(stored({ sleeping: true }));
  assert.equal(asleep.length, 1);
  assert.ok(asleep[0][2].period > period);
  assert.deepEqual(loops(stored({}, { reducedMotion: true })), []);
  assert.deepEqual(loops(stored({ sleeping: true }, { reducedMotion: true })), []);
});
