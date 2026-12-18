import { test, afterEach, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { registerHooks } from "node:module";
import { NEEDS, applyAction } from "../mods/herdr-buddy/lib/engine.js";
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
// Never reset: one focus() call in any test fails it, since the mod must never take the keyboard.
let focusCalls = 0;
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
  InputState: {
    new: ({ value = "" } = {}) => {
      const field = {
        text: value,
        handlers: {},
        blurs: 0,
        value: () => field.text,
        set_value: (next) => {
          field.text = next;
        },
        on: (event, fn) => {
          field.handlers[event] = fn;
          return true;
        },
        focus: () => focusCalls++,
        blur: () => field.blurs++,
      };
      return field;
    },
  },
  Input: { new: (state) => recordingElement("Input", state) },
  shared: (k) => host.store[k],
  setShared: (k, v) => {
    host.writes.push(k);
    host.store[k] = asJson(v);
    return null;
  },
  checking: () => host.checking,
  window: () => (host.checking ? null : { visible: host.visible, active: host.active }),
  settings: () => ({ zoom: host.zoom }),
  theme: () => ({ surface: host.surface }),
  spaces: () => {
    host.spaceReads++;
    return host.spaces;
  },
  props: () => host.props,
  layout: () => host.layout,
  run: (name, args) => {
    host.runs.push([name, args]);
    return null;
  },
  closeOverlay: (id) => {
    host.closed.push(id);
    return null;
  },
};
const HOST_IMPORTS = {
  "gpui-kit": ["View", "div", "image", "svg"],
  "gpui-base": ["Input", "InputState", "Progress", "ProgressIndicator", "ProgressTrack", "h_flex", "v_flex"],
  herdr: ["checking", "closeOverlay", "layout", "props", "run", "settings", "setShared", "shared", "spaces", "theme", "window"],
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
const POSE = (name) => `mods/herdr-buddy/assets/${name}.gif`;
const STILL = (name) => `mods/herdr-buddy/assets/${name}.svg`;
const BADGE = (name) => `mods/herdr-buddy/assets/badge/${name}.svg`;

const reset = () => {
  host = { surface: "#1e1e2e", store: {}, writes: [], checking: false, visible: true, active: true, spaces: [], spaceReads: 0, zoom: 1, props: null, layout: null, runs: [], closed: [] };
};

beforeEach((t) => {
  reset();
  t.mock.timers.enable({ apis: ["Date"], now: T0 });
});

afterEach(() => {
  assert.equal(focusCalls, 0);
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
      every: (ms, fn) => {
        const task = { ms, fn, since: Date.now(), cancelled: false, cancel: () => (task.cancelled = true) };
        timers.push(task);
        return task;
      },
      after: (ms, fn) => {
        const task = { ms, fn, cancelled: false, cancel: () => (task.cancelled = true) };
        tasks.push(task);
        return task;
      },
    },
  };
  return cx;
};

const live = (timers) => timers.filter((x) => !x.cancelled);

const nodes = (x) => (typeof x === "object" ? [x, ...x.kids.flatMap(nodes)] : []);
const texts = (x) => (typeof x === "object" ? x.kids.flatMap(texts) : x === "" ? [] : [String(x)]);
const byId = (tree, id) => nodes(tree).find((n) => n.calls.some(([m, v]) => m === "id" && v === id));
const arg = (node, method) => node.calls.find(([m]) => m === method)?.[1];
const calls = (tree, method) => nodes(tree).flatMap((n) => n.calls.filter(([m]) => m === method));
const onButton = (node, method, button) => node.calls.find(([m, b]) => m === method && b === button)?.[2];

const YARD_IN_WINDOW = { x: 0, y: 600 };
const pointer = (x, y) => ({
  position: { x: (YARD_IN_WINDOW.x + x) * host.zoom, y: (YARD_IN_WINDOW.y + y) * host.zoom },
  local_position: { x: x * host.zoom, y: y * host.zoom },
});

// Pet: a press on the strip's Buddy let go where it was, or a click on a tall panel's.
const pet = (p) => {
  if (!byId(p.render(), "yard")) return p.click("pose");
  p.press(64, 80);
  p.release(64, 80);
};

// The texts in order without the title and ⚙, which move with the panel's shape.
const body = (tree) => texts(tree).filter((x) => !["Herdr Buddy", "Settings", "⚙"].includes(x));
const poseImage = (tree) => nodes(byId(tree, "pose")).find((n) => n.kind === "image");

const stage = (tree) => {
  const all = body(tree);
  return {
    pose: poseImage(tree).arg,
    badge: nodes(byId(tree, "pose")).find((n) => n.kind === "svg")?.arg ?? null,
    lines: all.slice(0, all.indexOf("Fullness")),
  };
};

// The line under the name field, or null while it is empty.
const nameNote = (tree) => {
  const all = texts(tree);
  const next = all[all.indexOf("✕") + 1];
  return next === "Agent sync" ? null : next;
};

// A size, in window px, is reported before the first look; without one the panel has not been measured yet.
// Then the strip's yard reports its width, in window px, if one is given.
function open(size, yardWidth) {
  const timers = [];
  const tasks = [];
  const cx = makeCx(timers, tasks);
  const view = new Buddy();
  view.init(undefined, cx);
  if (size) arg(byId(view.render(cx), "root"), "on_size_change")(size, makeCx());
  const yard = (width) => arg(byId(view.render(cx), "yard"), "on_size_change")({ width, height: 160 }, makeCx());
  if (yardWidth) yard(yardWidth);
  const field = () => nodes(view.render(cx)).find((n) => n.kind === "Input").arg;
  return {
    view,
    timers,
    tasks,
    cx,
    yard,
    tick: (ms = MIN) => {
      const at = makeCx();
      live(timers).filter((x) => x.ms === ms).forEach(({ fn }) => fn(at));
      return at;
    },
    render: () => view.render(cx),
    click: (id) => arg(byId(view.render(cx), id), "on_click")({}, cx),
    press: (x, y, at = makeCx(timers, tasks)) => {
      onButton(byId(view.render(cx), "pose"), "on_mouse_down", "left")({ button: "left", click_count: 1, ...pointer(x, y) }, at);
      return at;
    },
    move: (x, y, button = "left", at = makeCx(timers, tasks)) => {
      arg(byId(view.render(cx), "yard"), "on_window_mouse_move")({ ...pointer(x, y), ...(button && { pressed_button: button }) }, at);
      return at;
    },
    release: (x, y, at = makeCx(timers, tasks)) => {
      onButton(byId(view.render(cx), "yard"), "on_window_mouse_up", "left")({ button: "left", click_count: 1, ...pointer(x, y) }, at);
      return at;
    },
    field,
    // A keystroke: the text changes, then the field reports the change. Each returns the cx it handed over.
    type: (text, at = makeCx()) => {
      field().set_value(text);
      field().handlers.change({}, at);
      return at;
    },
    enter: (at = makeCx()) => {
      field().handlers.submit({}, at);
      return at;
    },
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

test("init starts the minute tick and the 1 s roam tick, and runs no command", () => {
  const { timers } = open();
  assert.deepEqual(live(timers).map((x) => x.ms), [MIN, 1000]);
  assert.deepEqual(host.runs, []);
});

test("opened as an overlay, a copy hides or shows every Buddy block, closes itself, writes nothing and starts no timer", () => {
  host.props = { overlay: "o1" };
  host.layout = {
    id: "r",
    type: "column",
    children: [
      { id: "root", type: "row", children: [{ id: "main", type: "block" }, { id: "side", type: "block", content: { mod: "herdr-buddy" } }] },
      { id: "files", type: "block", content: { mod: "files" } },
      { id: "strip", type: "block", content: { mod: "herdr-buddy" } },
    ],
  };
  const { timers } = open();
  assert.deepEqual(host.runs, [["layout.toggle", { id: "side" }], ["layout.toggle", { id: "strip" }]]);
  assert.deepEqual(host.closed, ["o1"]);
  assert.equal(host.writes.length, 0);
  assert.equal(timers.length, 0);
});

test("while checking, a copy with overlay props runs no command", () => {
  host.checking = true;
  host.props = { overlay: "o1" };
  host.layout = { id: "strip", type: "block", content: { mod: "herdr-buddy" } };
  open();
  assert.deepEqual([host.runs, host.closed], [[], []]);
});

test("two copies ticking together write once per shown change", (t) => {
  const a = open();
  const b = open();
  host.writes = [];
  t.mock.timers.setTime(T0 + 10 * MIN);
  a.tick();
  b.tick();
  assert.equal(host.writes.length, 0);
  t.mock.timers.setTime(T0 + 11 * MIN);
  a.tick();
  b.tick();
  assert.equal(host.writes.length, 1);
  assert.equal(host.store[KEY].buddy.lastUpdatedAt, T0 + 11 * MIN);
  assert.equal(host.store[KEY].buddy.hydration, 80 - 11 / 20);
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
  host.store[KEY] = stored({ sleeping: true, fullness: 100 });
  const a = open();
  host.writes = [];
  assert.equal(a.view.act("feed").accepted, false);
  assert.equal(host.writes.length, 0);
});

test("render writes nothing, even over a malformed value", () => {
  host.checking = true;
  host.store[KEY] = "junk";
  open().view.render();
  assert.equal(host.writes.length, 0);
  assert.equal(host.store[KEY], "junk");
});

const TALL = { width: 240, height: 600 };
// The strip's spots are 160 px before any size report; a yard six spots wide has spots 0 to 5.
const SIDE = 160;
const YARD = 6 * SIDE;
const BEDLESS_YARD = 4 * SIDE;
const PANEL = [
  "Mochi", "Content", "Lv 1 · 0 XP",
  "Fullness", "80", "Hydration", "80", "Happiness", "80", "Energy", "80", "Cleanliness", "80",
  "Feed", "Water", "Play", "Clean",
  "No coding agents here",
];

test("docked as a strip, before any size report too, the panel is one row with no title, ⚙ last and a 96 px Pose in a yard as tall as the strip", () => {
  for (const size of [undefined, { width: 1200, height: 160 }]) {
    const tree = open(size).render();
    assert.deepEqual(texts(tree), [...PANEL, "⚙"]);
    assert.equal(arg(poseImage(tree), "size"), 96);
    assert.equal(arg(byId(tree, "yard"), "h"), 160);
    assert.ok(nodes(byId(tree, "yard")).includes(byId(tree, "pose")));
  }
});

test("in a tall panel, a fresh Buddy shows the column top to bottom under its title, with a 192 px Pose", () => {
  const tree = open(TALL).render();
  assert.deepEqual(texts(tree), ["Herdr Buddy", "⚙", ...PANEL]);
  assert.deepEqual(stage(tree), { pose: POSE("idle"), badge: null, lines: ["Mochi", "Content", "Lv 1 · 0 XP"] });
  assert.equal(arg(poseImage(tree), "size"), 192);
  assert.equal(byId(tree, "yard"), undefined);
});

test("in the strip each bar is one line, a 92 px label, a track that fills the rest and a 24 px number, 4 px apart; a tall panel stacks each label over its track", () => {
  const up = (tree, node) => nodes(tree).find((n) => n.kids.includes(node));
  const width = (n) => (n.calls.some(([m]) => m === "flex_1") ? "rest" : arg(n, "w"));
  const want = [["Fullness", "80"], ["Hydration", "80"], ["Happiness", "80"], ["Energy", "80"], ["Cleanliness", "80"]];
  const wide = open().render();
  const lines = nodes(wide).filter((n) => n.kind === "Progress").map((n) => up(wide, up(wide, n)));
  assert.deepEqual(lines.map((line) => [texts(line), arg(line, "gap"), line.kids.map(width)]), want.map((text) => [text, 8, [92, "rest", 24]]));
  assert.deepEqual([arg(up(wide, lines[0]), "w"), arg(up(wide, lines[0]), "gap")], [240, 4]);
  const tall = open(TALL).render();
  const stacked = nodes(tall).filter((n) => n.kind === "Progress").map((n) => up(tall, n));
  assert.deepEqual(stacked.map((bar) => [texts(bar), bar.kind, arg(bar, "gap")]), want.map((text) => [text, "v_flex", 4]));
});

// The room's things in the yard, in drawing order, as [name, left in px].
const room = (tree) =>
  byId(tree, "yard").kids.filter((n) => n.kind === "image").map((n) => [n.arg.match(/^mods\/herdr-buddy\/assets\/scene\/(.+)\.svg$/)[1], arg(n, "left")]);

test("the strip's yard is a room: the window over the bowls mid-yard, the litter box left but off spot 0, the cat tree right, the bed, then more between as the yard widens, all but the litter box and cat tree a little off their spots, all behind the Buddy", () => {
  // [name, spot, art pixels right of the spot's middle], 5 px each.
  for (const [yardWidth, things] of [
    [null, [["window-bowls", 0, 1]]],
    [2 * SIDE, [["window-bowls", 1, 1], ["litter-box", 0]]],
    [3 * SIDE, [["window-bowls", 1, 1], ["litter-box", 0], ["cat-tree", 2]]],
    [4 * SIDE, [["window-bowls", 2, 1], ["litter-box", 1], ["cat-tree", 3]]],
    [5 * SIDE, [["window-bowls", 3, 1], ["litter-box", 1], ["cat-tree", 4], ["bed", 2, -2]]],
    [YARD, [["window-bowls", 3, 1], ["litter-box", 1], ["cat-tree", 5], ["bed", 2, -2], ["scratcher", 4, 2]]],
    [13 * SIDE + 50, [
      ["window-bowls", 7, 1], ["litter-box", 1], ["cat-tree", 12], ["bed", 4, -2], ["scratcher", 9, 2],
      ["boxes", 5, -4], ["plant", 2, -5], ["lamp", 8, 8], ["bookcase", 11, -2],
    ]],
  ]) {
    const tree = open(undefined, yardWidth).render();
    assert.deepEqual(room(tree), things.map(([name, spot, nudge = 0]) => [name, spot * SIDE + nudge * (SIDE / 32)]), `a yard ${yardWidth} px wide`);
    const kids = byId(tree, "yard").kids;
    assert.equal(kids.at(-1), byId(tree, "pose"), "the Buddy is drawn last, in front");
    for (const n of kids.filter((n) => n.kind === "image")) {
      assert.equal(arg(n, "size"), SIDE);
      // A missing file draws an empty box with no error.
      assert.ok(existsSync(new URL(`../${n.arg}`, import.meta.url)), n.arg);
    }
  }
  assert.deepEqual(nodes(open(TALL).render()).filter((n) => n.kind === "image").map((n) => n.arg), [POSE("idle")], "a tall panel has no room");
});

test("the litter box looks dirty while the shown cleanliness is 20 or below, asleep or Hungry too, and clean above it", (t) => {
  for (const [why, buddy, box, later = 0] of [
    ["at 20", { cleanliness: 20 }, "litter-box-dirty"],
    ["at 20.4", { cleanliness: 20.4 }, "litter-box"],
    ["at 21, 30 min on, shown as 19.75", { cleanliness: 21 }, "litter-box-dirty", 30 * MIN],
    ["asleep", { sleeping: true, cleanliness: 10 }, "litter-box-dirty"],
    ["Hungry", { fullness: 10, cleanliness: 10 }, "litter-box-dirty"],
    ["fresh", {}, "litter-box"],
  ]) {
    reset();
    t.mock.timers.setTime(T0);
    host.store[KEY] = stored(buddy);
    const p = open(undefined, YARD);
    t.mock.timers.setTime(T0 + later);
    assert.deepEqual(room(p.render()).filter(([name]) => name.startsWith("litter-box")), [[box, SIDE]], why);
  }
  assert.equal(host.store[KEY].buddy.cleanliness, 80, "nothing written");
});

test("the room's wall and floor are the theme's surface tinted warm: dark in a dark theme, light in a light one", () => {
  const lightness = (hex) => [1, 3, 5].reduce((sum, i) => sum + parseInt(hex.slice(i, i + 2), 16), 0) / 3 / 255;
  for (const [surface, dark] of [["#1e1e2e", true], ["#f7f5f2", false]]) {
    host.surface = surface;
    const yard = byId(open(undefined, YARD).render(), "yard");
    // As [first row, rows] of the room's grid, 5 px each in a 160 px yard, counted up from the yard's bottom: the baseboard, the floor, a board seam.
    const bands = yard.kids.filter((n) => n.kind === "div" && !arg(n, "id"));
    assert.deepEqual(bands.map((n) => [32 - (arg(n, "bottom") + arg(n, "h")) / 5, arg(n, "h") / 5]), [[25, 1], [26, 6], [28, 1]]);
    for (const color of [arg(yard, "bg"), ...bands.map((n) => arg(n, "bg"))]) {
      assert.match(color, /^#[0-9a-f]{6}$/);
      assert.notEqual(color, surface);
      assert.equal(lightness(color) < 0.5, dark, `${color} on ${surface}`);
    }
  }
});

test("the side is the largest multiple of 32 px in the strip's height or inside a tall panel's padding, never under 32; a tall panel draws the Pose at the side, and the yard, as tall as the strip, draws it at the multiple of 32 nearest 2/3 of the side", () => {
  for (const [width, height, zoom, side, pose, wide] of [
    [2560, 200, 1, 192, 128, true],
    [2560, 183, 1, 160, 96, true],
    [1200, 100, 1, 96, 64, true],
    [1200, 128, 1, 128, 96, true],
    [800, 40, 1, 32, 32, true],
    [2400, 320, 2, 160, 96, true],
    [360, 900, 1, 320, 320, false],
    [200, 800, 1, 160, 160, false],
    [300, 300, 1, 256, 256, false],
    [40, 600, 1, 32, 32, false],
  ]) {
    reset();
    host.zoom = zoom;
    const tree = open({ width, height }).render();
    assert.equal(arg(poseImage(tree), "size"), pose, `${width}×${height} at zoom ${zoom}`);
    if (wide) {
      const yard = byId(tree, "yard");
      // Flush with the strip's top, bottom and left edges, past the row's 16 px of padding, with the Buddy on its bottom and a 1 px divider on its right.
      assert.deepEqual(
        [arg(yard, "h"), arg(yard.kids.find((n) => n.kind === "image"), "size"), arg(byId(tree, "pose"), "top"), arg(yard, "ml"), arg(yard, "my"), arg(yard, "border_r")],
        [height / zoom, side, height / zoom - pose, -16, -16, 1],
        `${width}×${height} at zoom ${zoom}`,
      );
      assert.ok(yard.calls.some(([m]) => m === "border_color"));
    }
    assert.equal(texts(tree)[0] !== "Herdr Buddy", wide, `${width}×${height} at zoom ${zoom}`);
  }
});

test("the Badge hangs 18 px past the Pose, or only as far as a tall panel's edge", () => {
  for (const [size, out] of [[undefined, 18], [TALL, 18], [{ width: 224, height: 600 }, 16], [{ width: 352, height: 900 }, 16]]) {
    reset();
    const p = open(size);
    host.store[KEY] = stored({ sleeping: true });
    const badge = nodes(byId(p.render(), "pose")).find((n) => n.kind === "svg");
    assert.equal(arg(badge, "right"), -out, JSON.stringify(size));
  }
});

test("the Pose plays its .gif, and with Reduced motion shows the .svg still of the same Pose", () => {
  for (const [buddy, pose] of [[{}, "idle"], [{ sleeping: true }, "sleep"], [{ fullness: 10 }, "sad"]]) {
    for (const reducedMotion of [false, true]) {
      reset();
      host.store[KEY] = stored(buddy, { reducedMotion });
      assert.equal(stage(open().render()).pose, (reducedMotion ? STILL : POSE)(pose));
    }
  }
});

test("only the Pose moves, by a left and a top transition in the strip with Reduced motion off; nothing loops, cycles, spins or springs", () => {
  for (const size of [undefined, TALL]) {
    for (const reducedMotion of [false, true]) {
      reset();
      host.store[KEY] = stored({}, { reducedMotion });
      const p = open(size, size ? null : YARD);
      const moving = (tree) => nodes(tree).filter((n) => n.calls.some(([m]) => m === "transition"));
      const panels = [p.render()];
      pet(p);
      panels.push(p.render());
      for (const tree of panels) {
        const glides = size === undefined && !reducedMotion;
        assert.deepEqual(moving(tree), glides ? [byId(tree, "pose")] : []);
        assert.deepEqual(calls(tree, "transition").map(([, property]) => property), glides ? ["left", "top"] : []);
      }
      const trees = [...panels];
      for (const id of ["settings", "reset"]) {
        p.click(id);
        trees.push(p.render());
        assert.deepEqual(moving(trees.at(-1)), []);
      }
      for (const tree of trees) {
        assert.deepEqual(["loop", "frames", "spin", "spring"].flatMap((m) => calls(tree, m)), []);
      }
      assert.deepEqual(live(p.timers).map(({ ms }) => ms), [MIN, 1000]);
      assert.deepEqual(p.tasks.map(({ ms }) => ms), [2000]);
    }
  }
});

test("a press on the Buddy let go within 4 px is Pet, as a click on a tall panel's Buddy is: same store, message, Pose and Badge", () => {
  const ways = [
    ["a press let go where it was", undefined, (p) => {
      p.press(64, 80);
      p.release(64, 80);
    }],
    ["a press that moved 4 px before it was let go", undefined, (p) => {
      p.press(64, 80);
      p.move(68, 80);
      p.move(64, 76);
      p.release(64, 76);
    }],
    ["a click in a tall panel", TALL, (p) => p.click("pose")],
  ];
  const seen = ways.map(([, size, act]) => {
    reset();
    const p = open(size, size ? null : YARD);
    host.writes = [];
    act(p);
    return { buddy: host.store[KEY].buddy, writes: host.writes.length, ...stage(p.render()) };
  });
  ways.forEach(([why], i) => assert.deepEqual(seen[i], seen[0], why));
  assert.equal(seen[0].writes, 1);
  assert.equal(seen[0].buddy.happiness, 85);
  assert.equal(seen[0].buddy.xp, 2);
  assert.deepEqual(seen[0].lines, ["Mochi", "Reacting", "Lv 1 · 2 XP", "Mochi purrs ♥"]);
  assert.equal(seen[0].pose, POSE("happy"));
  assert.equal(seen[0].badge, BADGE("pet"));
});

test("a rejected click shows its reason, writes nothing and shows no Reaction, and a sleeping Buddy sleeps on", () => {
  host.store[KEY] = stored({ sleeping: true, fullness: 100 });
  const p = open();
  host.writes = [];
  p.click("feed");
  assert.equal(host.writes.length, 0);
  assert.equal(p.cx.notified, 1);
  assert.deepEqual(stage(p.render()), {
    pose: POSE("sleep"),
    badge: BADGE("sleep"),
    lines: ["Mochi", "Asleep", "Lv 1 · 0 XP", "Mochi is full"],
  });
});

test("Pet on cooldown shows the seconds left and ends the Reaction", (t) => {
  const p = open();
  host.writes = [];
  pet(p);
  t.mock.timers.setTime(T0 + 1_000);
  pet(p);
  assert.equal(host.writes.length, 1);
  assert.deepEqual(stage(p.render()), {
    pose: POSE("idle"),
    badge: null,
    lines: ["Mochi", "Content", "Lv 1 · 2 XP", "Ready in 4s"],
  });
});

test("a new message cancels the last one's timer; the live timer clears the message and the Reaction", (t) => {
  const p = open();
  pet(p);
  t.mock.timers.setTime(T0 + 1_000);
  p.click("feed");
  assert.deepEqual(p.tasks.map(({ ms, cancelled }) => [ms, cancelled]), [[2000, true], [2000, false]]);
  assert.deepEqual(stage(p.render()), {
    pose: POSE("happy"),
    badge: BADGE("feed"),
    lines: ["Mochi", "Reacting", "Lv 1 · 5 XP", "Mochi is eating"],
  });
  const later = makeCx();
  p.tasks[1].fn(later);
  assert.equal(later.notified, 1);
  assert.deepEqual(stage(p.render()), { pose: POSE("idle"), badge: null, lines: ["Mochi", "Content", "Lv 1 · 5 XP"] });
});

test("crossing a level shows Level N! while the Pet Reaction still shows", () => {
  host.store[KEY] = stored({ xp: 98 });
  const p = open();
  pet(p);
  assert.deepEqual(stage(p.render()), {
    pose: POSE("happy"),
    badge: BADGE("pet"),
    lines: ["Mochi", "Reacting", "Lv 2 · 100 XP", "Level 2!"],
  });
});

test("the bars show the Needs time has changed, rounded, before any write", (t) => {
  const p = open();
  host.writes = [];
  t.mock.timers.setTime(T0 + 120 * MIN);
  const tree = p.render();
  const all = texts(tree);
  assert.deepEqual(all.slice(all.indexOf("Fullness"), all.indexOf("Feed")), [
    "Fullness", "76", "Hydration", "74", "Happiness", "77", "Energy", "78", "Cleanliness", "75",
  ]);
  assert.deepEqual(
    nodes(tree).filter((n) => n.kind === "Progress").map((n) => [n.arg, arg(n, "value")]),
    [["fullness", 76], ["hydration", 74], ["happiness", 77], ["energy", 78], ["cleanliness", 75]],
  );
  assert.deepEqual(
    nodes(tree).filter((n) => n.kind === "ProgressIndicator").map((n) => arg(n, "w")),
    ["76%", "74%", "77%", "78%", "75%"],
  );
  assert.equal(host.writes.length, 0);
  assert.equal(host.store[KEY].buddy.fullness, 80);
});

test("the care buttons are Feed, Water, Play and Clean, awake or asleep, in the strip and a tall panel, and the Buddy itself carries the Pet label", () => {
  for (const size of [undefined, TALL]) {
    for (const sleeping of [false, true]) {
      reset();
      host.store[KEY] = stored({ sleeping });
      const tree = open(size).render();
      const why = `${size ? "tall" : "strip"}, ${sleeping ? "asleep" : "awake"}`;
      assert.deepEqual(["feed", "water", "play", "clean"].map((id) => texts(byId(tree, id))), [["Feed"], ["Water"], ["Play"], ["Clean"]], why);
      assert.deepEqual(body(tree).slice(-5, -1), ["Feed", "Water", "Play", "Clean"], why);
      assert.deepEqual(["pet", "sleep", "wake"].map((id) => byId(tree, id)), [undefined, undefined, undefined], why);
      const buddy = byId(tree, "pose");
      assert.deepEqual([arg(buddy, "tooltip"), arg(buddy, "accessibility_label")], ["Pet", "Pet"], why);
    }
  }
});

test("Clean empties a dirty litter box with its Reaction and sparkle, is refused once the box is clean, and works asleep", () => {
  host.store[KEY] = stored({ cleanliness: 10 });
  const p = open();
  assert.deepEqual(stage(p.render()), { pose: POSE("sad"), badge: BADGE("cleanliness"), lines: ["Mochi", "Dirty", "Lv 1 · 0 XP"] });
  host.writes = [];
  p.click("clean");
  assert.deepEqual([host.writes.length, host.store[KEY].buddy.cleanliness], [1, 100]);
  assert.deepEqual(stage(p.render()), {
    pose: POSE("happy"),
    badge: BADGE("clean"),
    lines: ["Mochi", "Reacting", "Lv 1 · 3 XP", "Mochi's litter box is clean"],
  });
  p.click("clean");
  assert.equal(host.writes.length, 1);
  assert.deepEqual(stage(p.render()).lines, ["Mochi", "Content", "Lv 1 · 3 XP", "Mochi's litter box is already clean"]);

  reset();
  host.store[KEY] = stored({ sleeping: true, cleanliness: 10 });
  const asleep = open();
  asleep.click("clean");
  assert.equal(host.store[KEY].buddy.cleanliness, 100);
  assert.deepEqual(stage(asleep.render()), {
    pose: POSE("sleep"),
    badge: BADGE("sleep"),
    lines: ["Mochi", "Asleep", "Lv 1 · 3 XP", "Mochi's litter box is clean"],
  });
});

const space = (status, active = true) => ({ active, status });

// What the panel shows of the Agent status: its line (null when absent), Mood, Pose and Badge.
const agentSeen = (tree) => {
  const { pose, badge, lines } = stage(tree);
  const line = byId(tree, "agent-status");
  return { line: line ? texts(line)[0] : null, mood: lines[1], pose, badge };
};

test("each Agent status of the shown space gives its line, Mood, Pose and Badge", () => {
  const none = { line: "No coding agents here", mood: "Content", pose: POSE("idle"), badge: null };
  for (const [spaces, want] of [
    [[space("working")], { line: "A coding agent is working", mood: "Busy", pose: POSE("idle"), badge: BADGE("working") }],
    [[space("blocked")], { line: "A coding agent needs you", mood: "Curious", pose: POSE("idle"), badge: BADGE("blocked") }],
    [[space("done")], { line: "A coding agent is done", mood: "Celebrating", pose: POSE("happy"), badge: BADGE("done") }],
    [[space("idle")], { line: "Coding agents are idle", mood: "Content", pose: POSE("idle"), badge: null }],
    [[], none],
    [[space(null)], none],
  ]) {
    reset();
    host.spaces = spaces;
    const tree = open().render();
    assert.deepEqual(agentSeen(tree), want);
    assert.equal(body(tree).at(-1), want.line);
  }
});

test("only the shown space counts, wherever it sits in the list", () => {
  host.spaces = [space("blocked", false), space("working"), space("done", false)];
  assert.deepEqual(agentSeen(open().render()), {
    line: "A coding agent is working",
    mood: "Busy",
    pose: POSE("idle"),
    badge: BADGE("working"),
  });
});

test("a new status shows on the next render with no other input: done turning idle ends Celebrating", () => {
  const p = open();
  host.writes = [];
  host.spaces = [space("done")];
  assert.equal(agentSeen(p.render()).mood, "Celebrating");
  host.spaces = [space("idle")];
  assert.deepEqual(agentSeen(p.render()), {
    line: "Coding agents are idle",
    mood: "Content",
    pose: POSE("idle"),
    badge: null,
  });
  assert.equal(host.writes.length, 0);
});

test("asleep, the Buddy still shows the Agent status line", () => {
  host.store[KEY] = stored({ sleeping: true });
  host.spaces = [space("blocked")];
  assert.deepEqual(agentSeen(open().render()), {
    line: "A coding agent needs you",
    mood: "Asleep",
    pose: POSE("sleep"),
    badge: BADGE("sleep"),
  });
});

test("with Agent sync off, agents are ignored: no line, no agent Mood, and spaces are never read", () => {
  host.store[KEY] = stored({}, { agentSync: false });
  host.spaces = [space("blocked")];
  const p = open();
  const tree = p.render();
  assert.deepEqual(agentSeen(tree), { line: null, mood: "Content", pose: POSE("idle"), badge: null });
  assert.equal(body(tree).at(-1), "Clean");
  p.click("settings");
  p.render();
  assert.equal(host.spaceReads, 0);
});

test("turning Agent sync off in settings hides the line and agent Mood, and turning it on brings them back", () => {
  const p = open();
  host.spaces = [space("blocked")];
  const curious = { line: "A coding agent needs you", mood: "Curious", pose: POSE("idle"), badge: BADGE("blocked") };
  const flip = () => ["settings", "agentSync", "settings"].forEach(p.click);
  assert.deepEqual(agentSeen(p.render()), curious);
  flip();
  assert.deepEqual(agentSeen(p.render()), { line: null, mood: "Content", pose: POSE("idle"), badge: null });
  flip();
  assert.deepEqual(agentSeen(p.render()), curious);
});

const SETTINGS_VIEW = [
  "Name", "✓", "✕",
  "Agent sync", "On", "Freeze time", "Off", "Reduced motion", "Off",
  "Reset", "Done",
];

for (const [where, size, view] of [
  ["in the strip", undefined, [...SETTINGS_VIEW, "⚙"]],
  ["in a tall panel", TALL, ["Settings", "⚙", ...SETTINGS_VIEW]],
]) {
  test(`${where}, ⚙ swaps the panel body for settings and back, Done goes back too, and leaving gives up the keyboard`, () => {
    const p = open(size);
    const panel = texts(p.render());
    host.writes = [];
    p.click("settings");
    assert.deepEqual(texts(p.render()), view);
    assert.equal(p.field().value(), "Mochi");
    const field = p.field();
    p.click("settings");
    assert.deepEqual(texts(p.render()), panel);
    assert.equal(field.blurs, 1);
    p.click("settings");
    p.click("done");
    assert.deepEqual(texts(p.render()), panel);
    assert.equal(field.blurs, 2);
    assert.equal(host.writes.length, 0);
  });
}

test("Enter saves the trimmed name without moving time, shows it was saved and gives up the keyboard", (t) => {
  const p = open();
  p.click("settings");
  host.writes = [];
  t.mock.timers.setTime(T0 + 5.5 * MIN);
  p.type("  Kuro  ");
  assert.equal(p.enter().notified, 1);
  assert.equal(host.writes.length, 1);
  assert.deepEqual(host.store[KEY], stored({ name: "Kuro" }));
  assert.equal(p.field().blurs, 1);
  assert.equal(nameNote(p.render()), "Name saved");
  p.click("settings");
  assert.equal(stage(p.render()).lines[0], "Kuro");
});

test("a rejected name shows why and writes nothing, and typing clears the reason", () => {
  const p = open();
  p.click("settings");
  host.writes = [];
  for (const [typed, reason] of [
    ["   ", "Enter a name"],
    ["a\u0007b", "No control characters"],
    ["x".repeat(25), "24 characters at most"],
  ]) {
    p.type(typed);
    assert.equal(p.enter().notified, 1);
    assert.equal(nameNote(p.render()), reason);
    assert.equal(p.type("Kuro").notified, 1);
    assert.equal(nameNote(p.render()), null);
  }
  assert.equal(host.writes.length, 0);
  assert.equal(p.field().blurs, 0);
});

test("clicking ✓ is Enter: same store, note and blur, for an accepted and a rejected name", () => {
  const outcome = (submit) => {
    reset();
    const p = open();
    p.click("settings");
    host.writes = [];
    const notes = [];
    for (const typed of ["   ", "  Kuro  "]) {
      p.type(typed);
      submit(p);
      notes.push(nameNote(p.render()));
    }
    return { writes: host.writes, store: host.store[KEY], notes, blurs: p.field().blurs };
  };
  const byEnter = outcome((p) => p.enter());
  assert.deepEqual(outcome((p) => p.click("save-name")), byEnter);
  assert.deepEqual(byEnter, {
    writes: [KEY],
    store: stored({ name: "Kuro" }),
    notes: ["Enter a name", "Name saved"],
    blurs: 1,
  });
});

test("clicking ✕ puts the stored name back, clears the note, gives up the keyboard and writes nothing", () => {
  const p = open();
  p.click("settings");
  host.writes = [];
  p.type("");
  p.enter();
  assert.equal(nameNote(p.render()), "Enter a name");
  p.type("Kuro");
  p.click("cancel-name");
  assert.equal(p.field().value(), "Mochi");
  assert.equal(nameNote(p.render()), null);
  assert.equal(p.field().blurs, 1);
  assert.equal(host.writes.length, 0);
  assert.deepEqual(host.store[KEY], stored());
});

test("opening settings shows the latest stored name and no old note", () => {
  const p = open();
  p.click("settings");
  p.type("");
  p.enter();
  p.click("settings");
  host.store[KEY] = stored({ name: "Kuro" });
  p.click("settings");
  assert.equal(p.field().value(), "Kuro");
  assert.equal(nameNote(p.render()), null);
});

test("Agent sync and Reduced motion flip their stored setting and label, and leave time alone", (t) => {
  const p = open();
  p.click("settings");
  t.mock.timers.setTime(T0 + 5.5 * MIN);
  const labels = () => ["agentSync", "reducedMotion"].map((id) => texts(byId(p.render(), id))[0]);
  p.click("agentSync");
  p.click("reducedMotion");
  assert.deepEqual(host.store[KEY], stored({}, { agentSync: false, reducedMotion: true }));
  assert.deepEqual(labels(), ["Off", "On"]);
  p.click("agentSync");
  p.click("reducedMotion");
  assert.deepEqual(host.store[KEY], stored());
  assert.deepEqual(labels(), ["On", "Off"]);
});

test("Reduced motion from settings shows the still Pose, and turning it off brings the animation back", () => {
  const p = open();
  const flip = () => ["settings", "reducedMotion", "settings"].forEach(p.click);
  flip();
  assert.equal(stage(p.render()).pose, STILL("idle"));
  flip();
  assert.equal(stage(p.render()).pose, POSE("idle"));
});

test("Freeze time holds the stored Needs, and time counts again only from when it is turned off", (t) => {
  const p = open();
  p.click("settings");
  t.mock.timers.setTime(T0 + 3 * MIN);
  p.click("freezeTime");
  const frozen = host.store[KEY];
  assert.equal(frozen.settings.freezeTime, true);
  assert.equal(texts(byId(p.render(), "freezeTime"))[0], "On");
  host.writes = [];
  t.mock.timers.setTime(T0 + 13 * MIN);
  p.tick();
  assert.equal(host.writes.length, 0);
  p.click("freezeTime");
  const thawed = host.store[KEY];
  assert.equal(thawed.settings.freezeTime, false);
  assert.equal(thawed.buddy.lastUpdatedAt, T0 + 13 * MIN);
  assert.deepEqual(NEEDS.map((n) => thawed.buddy[n]), NEEDS.map((n) => frozen.buddy[n]));
  t.mock.timers.setTime(T0 + 29 * MIN);
  p.tick();
  assert.equal(host.store[KEY].buddy.lastUpdatedAt, T0 + 29 * MIN);
  assert.equal(host.store[KEY].buddy.fullness, frozen.buddy.fullness - 16 / 30);
});

for (const [where, size] of [["in the strip", undefined], ["in a tall panel", TALL]]) {
  test(`${where}, Reset asks first: Cancel writes nothing, Confirm writes a fresh Buddy`, (t) => {
    host.store[KEY] = stored({ name: "Kuro", xp: 240 }, { reducedMotion: true });
    const p = open(size);
    p.click("settings");
    p.type("");
    p.enter();
    host.writes = [];
    p.click("reset");
    assert.deepEqual(body(p.render()).slice(-4), ["Reset Kuro? Everything starts over.", "Confirm reset", "Cancel", "Done"]);
    assert.equal(byId(p.render(), "reset"), undefined);
    p.click("cancel");
    assert.deepEqual(body(p.render()).slice(-2), ["Reset", "Done"]);
    assert.equal(host.writes.length, 0);
    t.mock.timers.setTime(T0 + 7 * MIN);
    p.click("reset");
    assert.equal(host.writes.length, 0);
    p.click("confirm-reset");
    assert.equal(host.writes.length, 1);
    assert.deepEqual(host.store[KEY], createInitialState(T0 + 7 * MIN));
    assert.equal(p.field().value(), "Mochi");
    assert.deepEqual(body(p.render()), SETTINGS_VIEW);
  });
}

test("leaving settings while Reset is armed disarms it", () => {
  const p = open();
  host.writes = [];
  for (const leave of ["settings", "done"]) {
    p.click("settings");
    p.click("reset");
    p.click(leave);
    p.click("settings");
    assert.ok(byId(p.render(), "reset"));
    assert.equal(byId(p.render(), "confirm-reset"), undefined);
    p.click("settings");
  }
  assert.equal(host.writes.length, 0);
});

const script = (...values) => () => (values.length > 1 ? values.shift() : values[0]);
const TRIP = 0;
const NO_TRIP = 0.5;
const WALK = (way) => POSE(`walk-${way}`);
// The same easing as RUN: the host makes the Buddy jump when a glide that cuts a run short changes it.
const GLIDE = ["left", { duration: 200, easing: "linear" }];
const RUN = (spots) => ["left", { duration: spots * 1000, easing: "linear" }];

// Where on its spot the 96 px Buddy stands, in px from the spot's left edge: centered, reaching into the bowl to eat or to drink,
// or lined up with the bed or the scratching board. Reaching to eat puts its middle over the next spot, so no one offset reads every spot.
const PLACES = [32, 64 + 55, -45, 32 - 10, 32 + 10];
// What a person sees of the Buddy: its file, and the spot it stands on, or the one under its middle while held (null with no yard).
const spot = (tree) => {
  const left = arg(byId(tree, "pose"), "left");
  const place = PLACES.find((x) => (((left - x) % SIDE) + SIDE) % SIDE === 0);
  return { pose: poseImage(tree).arg, at: left === undefined ? null : place === undefined ? Math.floor((left + 48) / SIDE) : (left - place) / SIDE };
};
const glide = (tree) => byId(tree, "pose").calls.find(([m]) => m === "transition")?.slice(1) ?? null;
const lift = (tree) => {
  const image = poseImage(tree);
  const top = arg(image, "top");
  if (top === undefined) return 0;
  assert.ok(image.calls.some(([m]) => m === "relative"));
  return -top / (SIDE / 32);
};
const see = (tree) => ({ ...spot(tree), lift: lift(tree), glide: glide(tree) });
const watch = (t, p, seconds, from = 0) => {
  const stretches = [];
  for (let i = 1; i <= seconds; i++) {
    t.mock.timers.setTime(T0 + from + i * 1000);
    if (p.tick(1000).notified) stretches.push({ ...see(p.render()), ticks: 0 });
    if (stretches.length) stretches.at(-1).ticks += 1;
  }
  return stretches;
};
const seeAt = (t, p, ms) => {
  t.mock.timers.setTime(T0 + ms);
  const due = live(p.timers).filter((x) => x.ms === 1000 && T0 + ms > x.since && (T0 + ms - x.since) % 1000 === 0);
  due.forEach(({ fn }) => fn(makeCx()));
  return see(p.render());
};

test("in the strip, a Content Buddy runs along the yard facing its way, then grooms or sits where it arrives", (t) => {
  t.mock.method(Math, "random", script(NO_TRIP, 0.5, 0.2, NO_TRIP, 0, 0.5, 0.9));
  const p = open(undefined, YARD);
  host.writes = [];
  const look = () => {
    const tree = p.render();
    return { ...spot(tree), glide: glide(tree) };
  };
  let last = look();
  assert.deepEqual(last, { pose: POSE("idle"), at: 0, glide: GLIDE });
  const seen = [];
  for (let i = 1; i <= 12; i++) {
    t.mock.timers.setTime(T0 + i * 1000);
    const { notified } = p.tick(1000);
    const drawn = look();
    // A re-render mid-run, whatever asked for it, hands the host the same target and duration.
    if (!notified) assert.deepEqual(drawn, last);
    seen.push(notified ? { ...drawn, notified } : "unchanged");
    last = drawn;
  }
  assert.deepEqual(seen, [
    { pose: WALK("right"), at: 3, glide: RUN(3), notified: 1 },
    "unchanged", "unchanged",
    { pose: POSE("groom"), at: 3, glide: GLIDE, notified: 1 },
    "unchanged", "unchanged", "unchanged",
    { pose: WALK("left"), at: 0, glide: RUN(3), notified: 1 },
    "unchanged", "unchanged",
    { pose: POSE("idle"), at: 0, glide: GLIDE, notified: 1 },
    "unchanged",
  ]);
  assert.equal(host.writes.length, 0);
});

test("a Busy Buddy roams like a Content one, under its Badge, and a run carries on when the agents go idle", (t) => {
  t.mock.method(Math, "random", script(NO_TRIP, 0.5));
  host.spaces = [space("working")];
  const p = open(undefined, YARD);
  t.mock.timers.setTime(T0 + 1000);
  assert.equal(p.tick(1000).notified, 1);
  let tree = p.render();
  assert.deepEqual({ ...spot(tree), glide: glide(tree) }, { pose: WALK("right"), at: 3, glide: RUN(3) });
  assert.equal(stage(tree).badge, BADGE("working"));
  host.spaces = [];
  t.mock.timers.setTime(T0 + 2000);
  tree = p.render();
  assert.deepEqual({ ...spot(tree), glide: glide(tree) }, { pose: WALK("right"), at: 3, glide: RUN(3) });
  assert.equal(stage(tree).badge, null);
});

test("a running Buddy pressed and let go is Pet: it stops at the nearest spot, reacts there, and roams on from there after", (t) => {
  t.mock.method(Math, "random", script(NO_TRIP, 0.999999, 0.5, 0));
  const p = open(undefined, YARD);
  t.mock.timers.setTime(T0 + 1000);
  p.tick(1000);
  assert.deepEqual(spot(p.render()), { pose: WALK("right"), at: 5 });
  // 2.6 s into a 5 s run from spot 0, it is drawn nearest spot 3.
  t.mock.timers.setTime(T0 + 3600);
  host.writes = [];
  p.press(397, 80);
  p.release(397, 80);
  let tree = p.render();
  assert.deepEqual({ ...spot(tree), glide: glide(tree) }, { pose: POSE("happy"), at: 3, glide: GLIDE });
  assert.deepEqual(stage(tree).lines, ["Mochi", "Reacting", "Lv 1 · 2 XP", "Mochi purrs ♥"]);
  assert.equal(stage(tree).badge, BADGE("pet"));
  assert.deepEqual(host.writes, [KEY]);
  assert.equal(host.store[KEY].buddy.happiness, 85);
  for (let i = 0; i < 3; i++) assert.equal(p.tick(1000).notified, 0);
  p.tasks[0].fn(makeCx());
  assert.deepEqual(spot(p.render()), { pose: POSE("idle"), at: 3 });
  t.mock.timers.setTime(T0 + 6000);
  assert.equal(p.tick(1000).notified, 1);
  tree = p.render();
  assert.deepEqual({ ...spot(tree), glide: glide(tree) }, { pose: WALK("left"), at: 0, glide: RUN(3) });
});

test("whatever stops a run, the Buddy stops at the nearest spot in its Mood's Pose, and carries on from there once it may", (t) => {
  let randoms = [];
  t.mock.method(Math, "random", () => randoms.shift());
  for (const [cause, stop, pose, resume] of [
    ["the window loses focus", () => (host.active = false), POSE("idle"), () => (host.active = true)],
    ["a Need drops", () => (host.store[KEY] = stored({ fullness: 10 })), POSE("sad"), () => (host.store[KEY] = stored())],
    ["an agent needs them", () => (host.spaces = [space("blocked")]), POSE("idle"), () => (host.spaces = [])],
    ["Reduced motion goes on", () => (host.store[KEY] = stored({}, { reducedMotion: true })), STILL("idle"), () => (host.store[KEY] = stored())],
    // Settings shows no Buddy, so it does not roam there.
    ["settings open", (p) => p.click("settings"), null, (p) => p.click("settings")],
  ]) {
    reset();
    randoms = [NO_TRIP, 0.999999, 0.5, 0];
    t.mock.timers.setTime(T0);
    const p = open(undefined, YARD);
    t.mock.timers.setTime(T0 + 1000);
    p.tick(1000);
    t.mock.timers.setTime(T0 + 3600);
    stop(p);
    let tree = p.render();
    if (pose) assert.deepEqual(spot(tree), { pose, at: 3 }, cause);
    assert.equal(p.tick(1000).notified, 0, cause);
    resume(p);
    assert.deepEqual(spot(p.render()), { pose: POSE("idle"), at: 3 }, cause);
    assert.equal(p.tick(1000).notified, 1, cause);
    tree = p.render();
    assert.deepEqual({ ...spot(tree), glide: glide(tree) }, { pose: WALK("left"), at: 0, glide: RUN(3) }, cause);
  }
});

test("a Buddy in any Mood but Content or Busy, with Reduced motion on, in a tall panel, an inactive window or a yard with no room stays put", (t) => {
  t.mock.method(Math, "random", () => 0.5);
  for (const [why, pose, setup = () => {}, size = undefined, yardWidth = YARD] of [
    ["Reduced motion", STILL("idle"), () => (host.store[KEY] = stored({}, { reducedMotion: true }))],
    ["a tall panel", POSE("idle"), undefined, TALL, null],
    ["an inactive window", POSE("idle"), () => (host.active = false)],
    ["no yard size yet", POSE("idle"), undefined, undefined, null],
    ["a yard with no room", POSE("idle"), undefined, undefined, 2 * SIDE - 1],
    ["Asleep", POSE("sleep"), () => (host.store[KEY] = stored({ sleeping: true })), undefined, BEDLESS_YARD],
    ["Reacting", POSE("happy"), pet],
    ["Hungry", POSE("sad"), () => (host.store[KEY] = stored({ fullness: 10 }))],
    ["Thirsty", POSE("sad"), () => (host.store[KEY] = stored({ hydration: 10 }))],
    // Only Freeze time keeps a Buddy this tired awake.
    ["Tired", POSE("sad"), () => (host.store[KEY] = stored({ energy: 10 }, { freezeTime: true }))],
    ["Sad", POSE("sad"), () => (host.store[KEY] = stored({ happiness: 10 }))],
    ["Dirty", POSE("sad"), () => (host.store[KEY] = stored({ cleanliness: 10 }))],
    ["Curious", POSE("idle"), () => (host.spaces = [space("blocked")])],
    ["Celebrating", POSE("happy"), () => (host.spaces = [space("done")])],
  ]) {
    reset();
    const p = open(size, yardWidth);
    setup(p);
    host.writes = [];
    p.render();
    for (let i = 1; i <= 10; i++) {
      t.mock.timers.setTime(T0 + i * 1000);
      assert.equal(p.tick(1000).notified, 0, why);
    }
    const tree = p.render();
    assert.deepEqual(spot(tree), { pose, at: size ? null : 0 }, why);
    assert.deepEqual(glide(tree), size || why === "Reduced motion" ? null : GLIDE, why);
    assert.equal(host.writes.length, 0, why);
  }
});

test("the Buddy runs only over whole spots of the yard, measured in logical px, and a narrowing yard pulls it back inside", (t) => {
  t.mock.method(Math, "random", () => 0.999999);
  for (const [zoom, width, far] of [[1, 4 * SIDE - 1, 2], [2, 2 * 4 * SIDE, 3], [1, 2 * SIDE, 1]]) {
    reset();
    host.zoom = zoom;
    const p = open(undefined, width);
    p.tick(1000);
    assert.deepEqual(spot(p.render()), { pose: WALK("right"), at: far }, `${width} px at zoom ${zoom}`);
  }
  reset();
  const p = open(undefined, YARD);
  p.tick(1000);
  assert.equal(spot(p.render()).at, 5);
  // Drawn at spot 3 when the yard narrows to spots 0 and 1.
  t.mock.timers.setTime(T0 + 3000);
  p.yard(380);
  assert.deepEqual(spot(p.render()), { pose: POSE("idle"), at: 1 });
});

test("now and then it runs by itself to a Visit, shows that Visit's Pose drawn up onto the thing for its ticks under a Badge that stays put, then roams on", (t) => {
  let randoms = [];
  t.mock.method(Math, "random", () => (randoms.length ? randoms.shift() : NO_TRIP));
  for (const [visit, pick, at, pose, up, ticks] of [
    ["perch", 0, 5, POSE("perch"), 18, 6],
    ["scratch", 0.4, 4, POSE("happy"), 3, 3],
    ["litter", 0.8, 1, POSE("idle"), 6, 4],
  ]) {
    reset();
    t.mock.timers.setTime(T0);
    randoms = [TRIP, pick, NO_TRIP, 0];
    host.spaces = [space("working")];
    const p = open(undefined, YARD);
    host.writes = [];
    // The Visit keeps the glide: the host jumps an element whose transition first comes with its new target, so the run back needs one already there.
    assert.deepEqual(watch(t, p, at + 1), [
      { pose: WALK("right"), at, lift: 0, glide: RUN(at), ticks: at },
      { pose, at, lift: up, glide: GLIDE, ticks: 1 },
    ], visit);
    const badge = nodes(byId(p.render(), "pose")).find((n) => n.kind === "svg");
    assert.deepEqual([badge.arg, arg(badge, "top")], [BADGE("working"), 0], visit);
    assert.deepEqual(watch(t, p, ticks, (at + 1) * 1000), [{ pose: WALK("left"), at: 0, lift: 0, glide: RUN(at), ticks: 1 }], visit);
    assert.equal(host.writes.length, 0, visit);
  }
});

test("Feed or Water sends the Buddy to its bowl's spot, left or right of the bowls, where it eats for 4 s or drinks for 3 s in any Mood, with the Reaction's Badge and message", (t) => {
  t.mock.method(Math, "random", () => 0.5);
  for (const [action, need, at, pose, ticks, message] of [
    ["feed", "fullness", 2, POSE("eat"), 4, "Mochi is eating"],
    ["water", "hydration", 4, POSE("drink"), 3, "Mochi is drinking"],
  ]) {
    reset();
    t.mock.timers.setTime(T0);
    host.store[KEY] = stored({ happiness: 10 });
    const p = open(undefined, YARD);
    host.writes = [];
    assert.deepEqual(see(p.render()), { pose: POSE("sad"), at: 0, lift: 0, glide: GLIDE }, action);
    p.click(action);
    assert.deepEqual(host.writes, [KEY], action);
    assert.equal(host.store[KEY].buddy[need], 100, `${action}: at once, not at the bowl`);
    const tree = p.render();
    assert.deepEqual(see(tree), { pose: WALK("right"), at, lift: 0, glide: RUN(at) }, action);
    assert.deepEqual(stage(tree).lines, ["Mochi", "Reacting", "Lv 1 · 3 XP", message], action);
    assert.equal(stage(tree).badge, BADGE(action), action);
    p.tasks[0].fn(makeCx());
    assert.deepEqual(watch(t, p, at + ticks + 1), [
      { pose, at, lift: 0, glide: GLIDE, ticks },
      { pose: POSE("sad"), at, lift: 0, glide: GLIDE, ticks: 2 },
    ], action);
    assert.deepEqual(host.writes, [KEY], action);
  }
});

test("in the yard the 96 px Buddy stands on its spot's floor: centered, or reaching 10 room art pixels past its spot's edge, over the bowl it eats or drinks from, and on a Visit as far off its spot's middle as its thing", (t) => {
  t.mock.method(Math, "random", () => 0.5);
  const place = (tree) => ({ top: arg(byId(tree, "pose"), "top"), left: arg(byId(tree, "pose"), "left") });
  // The window over the bowls stands 1 room art pixel (5 px) right of its spot's middle, the bed 2 (10 px) left.
  for (const [why, send, at, inset, ticks] of [
    ["fed", (p) => p.click("feed"), 2, 64 + 50 + 5, 4],
    ["watered", (p) => p.click("water"), 4, -50 + 5, 3],
    ["asleep", () => (host.store[KEY] = stored({ happiness: 10, sleeping: true })), 2, 32 - 10, 0],
  ]) {
    reset();
    t.mock.timers.setTime(T0);
    host.store[KEY] = stored({ happiness: 10 });
    const p = open(undefined, YARD);
    assert.deepEqual(place(p.render()), { top: 64, left: 32 }, `${why}: sitting on spot 0`);
    send(p);
    // It walks all the way there, so arriving changes its Pose and not where it stands: no slide into the bowl or onto the bed.
    assert.deepEqual(place(p.render()), { top: 64, left: at * SIDE + inset }, `${why}: walking there`);
    // Falling asleep shows no message to clear.
    p.tasks[0]?.fn(makeCx());
    watch(t, p, at);
    assert.deepEqual(place(p.render()), { top: 64, left: at * SIDE + inset }, why);
    if (!ticks) continue;
    // Sad, it does not roam: done eating or drinking, it sits on where it ate or drank, so nothing slides back.
    assert.deepEqual(watch(t, p, ticks + 2, at * 1000).map(({ pose }) => pose), [POSE("sad")], `${why}: done`);
    assert.deepEqual(place(p.render()), { top: 64, left: at * SIDE + inset }, `${why}: done, still by the bowl`);
  }
});

test("already on its bowl's spot, Feed or Water walks the Buddy the last bit into the bowl, facing it, in a second, then it eats or drinks there", (t) => {
  t.mock.method(Math, "random", () => 0.5);
  const place = (tree) => arg(byId(tree, "pose"), "left");
  // Dropped onto the food bowl's spot 2 or the water bowl's spot 4, or asleep on its bed, which shares spot 2 with the food bowl in YARD.
  for (const [why, put, action, way, from, to, pose] of [
    ["dropped by the food bowl", 400, "feed", "right", 2 * SIDE + 32, 2 * SIDE + 64 + 55, POSE("eat")],
    ["dropped by the water bowl", 720, "water", "left", 4 * SIDE + 32, 4 * SIDE - 45, POSE("drink")],
    ["asleep on the bed by the food bowl", null, "feed", "right", 2 * SIDE + 32 - 10, 2 * SIDE + 64 + 55, POSE("eat")],
  ]) {
    reset();
    t.mock.timers.setTime(T0);
    if (put === null) host.store[KEY] = stored({ sleeping: true });
    const p = open(undefined, YARD);
    if (put !== null) {
      p.press(64, 80);
      p.move(put, 20);
      p.release(put, 20);
    }
    assert.equal(place(p.render()), from, why);
    p.click(action);
    const tree = p.render();
    assert.deepEqual([poseImage(tree).arg, place(tree), glide(tree)], [WALK(way), to, RUN(1)], why);
    t.mock.timers.setTime(T0 + 1000);
    assert.equal(p.tick(1000).notified, 1, why);
    assert.deepEqual([poseImage(p.render()).arg, place(p.render())], [pose, to], why);
  }
});

test("where it cannot go, Feed's or Water's Reaction plays where the Buddy is: a tall panel, Reduced motion, an inactive window, or no spot beside the bowls", (t) => {
  t.mock.method(Math, "random", () => 0.5);
  for (const [action, need] of [["feed", "fullness"], ["water", "hydration"]]) {
    for (const [why, pose, at, setup, yardWidth = YARD] of [
      ["a tall panel", POSE("happy"), null, (p) => arg(byId(p.render(), "root"), "on_size_change")(TALL, makeCx())],
      ["Reduced motion", STILL("happy"), 0, () => (host.store[KEY] = stored({}, { reducedMotion: true }))],
      ["an inactive window", POSE("happy"), 0, () => (host.active = false)],
      ["a yard of one spot, the bowls' own", POSE("happy"), 0, () => {}, SIDE],
    ]) {
      reset();
      t.mock.timers.setTime(T0);
      const p = open(undefined, yardWidth);
      setup(p);
      p.render();
      host.writes = [];
      p.click(action);
      assert.equal(host.store[KEY].buddy[need], 100, `${action}, ${why}`);
      const tree = p.render();
      assert.deepEqual(spot(tree), { pose, at }, `${action}, ${why}`);
      assert.equal(stage(tree).badge, BADGE(action), `${action}, ${why}`);
      for (let i = 1; i <= 5; i++) {
        t.mock.timers.setTime(T0 + i * 1000);
        assert.equal(p.tick(1000).notified, 0, `${action}, ${why}`);
      }
    }
  }
});

test("worn down to 20 energy, the Buddy falls asleep by itself, written by the minute tick, and goes to its bed; back up to 100 it wakes there, sits and roams on", (t) => {
  t.mock.method(Math, "random", () => 0.5);
  host.store[KEY] = stored({ energy: 21 });
  const p = open(undefined, YARD);
  const minute = (m) => {
    t.mock.timers.setTime(T0 + m * MIN);
    host.writes = [];
    p.tick();
    return { writes: host.writes.length, sleeping: host.store[KEY].buddy.sleeping, energy: host.store[KEY].buddy.energy };
  };
  t.mock.timers.setTime(T0 + 59 * MIN);
  assert.deepEqual([see(p.render()), host.store[KEY].buddy.sleeping], [{ pose: POSE("idle"), at: 0, lift: 0, glide: GLIDE }, false]);
  assert.deepEqual(minute(60), { writes: 1, sleeping: true, energy: 20 });
  const tree = p.render();
  assert.deepEqual(see(tree), { pose: WALK("right"), at: 2, lift: 0, glide: RUN(2) });
  assert.deepEqual([stage(tree).lines, stage(tree).badge], [["Mochi", "Asleep", "Lv 1 · 0 XP"], BADGE("sleep")]);
  assert.deepEqual(watch(t, p, 12, 60 * MIN), [{ pose: POSE("sleep"), at: 2, lift: 4, glide: GLIDE, ticks: 11 }]);
  assert.deepEqual(minute(219), { writes: 1, sleeping: true, energy: 99.5 });
  assert.deepEqual(see(p.render()), { pose: POSE("sleep"), at: 2, lift: 4, glide: GLIDE });
  // No rounded Need changes this minute, so only waking writes.
  assert.deepEqual(minute(220), { writes: 1, sleeping: false, energy: 100 });
  assert.deepEqual(see(p.render()), { pose: POSE("idle"), at: 2, lift: 0, glide: GLIDE });
  assert.deepEqual(watch(t, p, 1, 220 * MIN), [{ pose: WALK("right"), at: 3, lift: 0, glide: RUN(1), ticks: 1 }]);
});

test("with no bed in the yard, a running Buddy that falls asleep stops at the nearest spot and sleeps there", (t) => {
  t.mock.method(Math, "random", () => 0.999999);
  const p = open(undefined, BEDLESS_YARD);
  t.mock.timers.setTime(T0 + 1000);
  p.tick(1000);
  assert.deepEqual(spot(p.render()), { pose: WALK("right"), at: 3 });
  t.mock.timers.setTime(T0 + 2600);
  host.store[KEY] = stored({ sleeping: true });
  assert.deepEqual(see(p.render()), { pose: POSE("sleep"), at: 2, lift: 0, glide: GLIDE });
  assert.deepEqual(watch(t, p, 5, 2600), []);
  host.store[KEY] = stored();
  assert.deepEqual(spot(p.render()), { pose: POSE("idle"), at: 2 });
});

const sitOneSpotAway = (t) => {
  t.mock.timers.setTime(T0);
  const p = open(undefined, YARD);
  watch(t, p, 4);
  assert.deepEqual(spot(p.render()), { pose: POSE("idle"), at: 3 });
  return p;
};

test("Feed pressed between two ticks starts the trip's ticks at the press, so the Visit's Pose shows when the Buddy arrives, not at the old tick", (t) => {
  t.mock.method(Math, "random", () => 0.5);
  const p = sitOneSpotAway(t);
  t.mock.timers.setTime(T0 + 4900);
  p.click("feed");
  const walking = { pose: WALK("left"), at: 2, lift: 0, glide: RUN(1) };
  assert.deepEqual(see(p.render()), walking);
  assert.deepEqual(seeAt(t, p, 5000), walking, "at the old tick");
  assert.deepEqual(seeAt(t, p, 5900), { pose: POSE("eat"), at: 2, lift: 0, glide: GLIDE });
  assert.deepEqual(live(p.timers).map(({ ms }) => ms), [MIN, 1000]);
});

test("a Buddy that falls asleep between two ticks counts its run to bed from then, so it lies down on the bed, not short of it at the old tick", (t) => {
  t.mock.method(Math, "random", () => 0.5);
  const p = sitOneSpotAway(t);
  host.store[KEY] = stored({ energy: 30 });
  t.mock.timers.setTime(T0 + 4900);
  p.click("play");
  assert.deepEqual(see(p.render()), { pose: POSE("happy"), at: 3, lift: 0, glide: GLIDE });
  t.mock.timers.setTime(T0 + MIN + 4900);
  const walking = { pose: WALK("left"), at: 2, lift: 0, glide: RUN(1) };
  assert.deepEqual(see(p.render()), walking);
  assert.deepEqual(seeAt(t, p, MIN + 5000), walking, "at the old tick");
  assert.deepEqual(seeAt(t, p, MIN + 5900), { pose: POSE("sleep"), at: 2, lift: 4, glide: GLIDE });
  assert.deepEqual(live(p.timers).map(({ ms }) => ms), [MIN, 1000]);
});

test("a press that sends the Buddy nowhere leaves the roam tick alone, so a trip under way still arrives a whole second after it began", (t) => {
  t.mock.method(Math, "random", () => 0.5);
  for (const press of ["pet", "feed", "clean"]) {
    reset();
    const p = sitOneSpotAway(t);
    t.mock.timers.setTime(T0 + 4900);
    p.click("feed");
    t.mock.timers.setTime(T0 + 5400);
    if (press === "pet") pet(p);
    else p.click(press);
    assert.deepEqual(seeAt(t, p, 5900), { pose: POSE("eat"), at: 2, lift: 0, glide: GLIDE }, `${press} on the way`);
  }
});

test("on its bed, a sleeping Buddy woken by a Pet reacts where it lies, woken by a Feed runs to its bowl to eat, and under a Clean sleeps on", (t) => {
  t.mock.method(Math, "random", () => 0.5);
  // In YARD the bed and the food bowl's spot are both spot 2, so the Feed would show only a step. One spot wider, the food bowl's spot is 3.
  const yard = 7 * SIDE;
  const ON_BED = { pose: POSE("sleep"), at: 2, lift: 4, glide: GLIDE };
  for (const [why, act, seen, badge, lines, sleeping, after] of [
    ["Pet", pet, { pose: POSE("happy"), at: 2, lift: 0, glide: GLIDE }, BADGE("pet"), ["Mochi", "Reacting", "Lv 1 · 2 XP", "Mochi purrs ♥"], false, []],
    ["Feed", (p) => p.click("feed"), { pose: WALK("right"), at: 3, lift: 0, glide: RUN(1) }, BADGE("feed"), ["Mochi", "Reacting", "Lv 1 · 3 XP", "Mochi is eating"], false, [{ pose: POSE("eat"), at: 3, lift: 0, glide: GLIDE, ticks: 1 }]],
    ["Clean", (p) => p.click("clean"), ON_BED, BADGE("sleep"), ["Mochi", "Asleep", "Lv 1 · 3 XP", "Mochi's litter box is clean"], true, []],
  ]) {
    reset();
    t.mock.timers.setTime(T0);
    host.store[KEY] = stored({ sleeping: true, cleanliness: 50 });
    const p = open(undefined, yard);
    assert.deepEqual(see(p.render()), ON_BED, why);
    act(p);
    const tree = p.render();
    assert.deepEqual({ ...see(tree), badge: stage(tree).badge, lines: stage(tree).lines }, { ...seen, badge, lines }, why);
    assert.equal(host.store[KEY].buddy.sleeping, sleeping, why);
    assert.deepEqual(watch(t, p, 1), after, why);
  }
});

test("after a reload a sleeping Buddy goes onto its bed as soon as the yard is measured, with no run, whatever the panel's state", (t) => {
  t.mock.method(Math, "random", () => 0.5);
  for (const [why, pose, active, reducedMotion] of [
    ["active", POSE("sleep"), true, false],
    ["in an inactive window", POSE("sleep"), false, false],
    ["with Reduced motion on", STILL("sleep"), true, true],
  ]) {
    reset();
    host.active = active;
    host.store[KEY] = stored({ sleeping: true }, { reducedMotion });
    const p = open();
    host.writes = [];
    assert.deepEqual(spot(p.render()), { pose, at: 0 }, why);
    p.yard(YARD);
    assert.deepEqual(see(p.render()), { pose, at: 2, lift: 4, glide: reducedMotion ? null : GLIDE }, why);
    assert.deepEqual(watch(t, p, 10), [], why);
    assert.equal(host.writes.length, 0, why);
  }
});

test("on the bed's spot with Reduced motion on, a Buddy that falls asleep lies on the bed at once", (t) => {
  const randoms = [NO_TRIP, 0.3];
  t.mock.method(Math, "random", () => (randoms.length ? randoms.shift() : NO_TRIP));
  const p = open(undefined, YARD);
  watch(t, p, 3);
  assert.deepEqual(spot(p.render()), { pose: POSE("idle"), at: 2 });
  host.store[KEY] = stored({ sleeping: true }, { reducedMotion: true });
  assert.deepEqual(see(p.render()), { pose: STILL("sleep"), at: 2, lift: 4, glide: null });
  assert.deepEqual(watch(t, p, 5, 3000), []);
});

test("lying on its bed, the Buddy stays there while the window is inactive, settings is open or Reduced motion is on", (t) => {
  t.mock.method(Math, "random", () => 0.5);
  const ON_BED = { pose: POSE("sleep"), at: 2, lift: 4, glide: GLIDE };
  for (const [cause, stop, seen, resume] of [
    ["the window loses focus", () => (host.active = false), ON_BED, () => (host.active = true)],
    ["settings open", (p) => p.click("settings"), null, (p) => p.click("settings")],
    ["Reduced motion goes on", () => (host.store[KEY] = stored({ sleeping: true }, { reducedMotion: true })), { ...ON_BED, pose: STILL("sleep"), glide: null }, () => (host.store[KEY] = stored({ sleeping: true }))],
  ]) {
    reset();
    host.store[KEY] = stored({ sleeping: true });
    const p = open(undefined, YARD);
    stop(p);
    const tree = p.render();
    if (seen) assert.deepEqual(see(tree), seen, cause);
    assert.deepEqual(watch(t, p, 5), [], cause);
    resume(p);
    assert.deepEqual(see(p.render()), ON_BED, cause);
  }
});

test("a Visit whose thing no longer stands there after a resize ends as a sit inside the yard", (t) => {
  let randoms = [TRIP, 0.25];
  t.mock.method(Math, "random", () => (randoms.length ? randoms.shift() : NO_TRIP));
  const p = open(undefined, YARD);
  watch(t, p, 6);
  assert.deepEqual(see(p.render()), { pose: POSE("perch"), at: 5, lift: 18, glide: GLIDE });
  p.yard(8 * SIDE);
  assert.deepEqual(see(p.render()), { pose: POSE("idle"), at: 5, lift: 0, glide: GLIDE });
  reset();
  host.store[KEY] = stored({ sleeping: true });
  host.active = false;
  const q = open(undefined, YARD);
  q.yard(8 * SIDE);
  assert.deepEqual(see(q.render()), { pose: POSE("sleep"), at: 2, lift: 0, glide: GLIDE });
  host.active = true;
  assert.deepEqual(see(q.render()), { pose: WALK("right"), at: 3, lift: 0, glide: RUN(1) });
});

const hold = (tree) => {
  const pose = byId(tree, "pose");
  return {
    pose: poseImage(tree).arg,
    top: arg(pose, "top"),
    left: arg(pose, "left"),
    lift: lift(tree),
    cursor: pose.calls.find(([m]) => m.startsWith("cursor_"))[0],
    motion: pose.calls.filter(([m]) => m === "transition").map(([, ...policy]) => policy),
  };
};
const FOLLOW = ["left", { duration: 50, easing: "linear" }];
const FALL = ["top", { duration: 140, easing: "ease-in" }];
const HELD = { pose: POSE("held"), top: 0, lift: 0, cursor: "cursor_grabbing", motion: [FOLLOW, FALL] };

test("dragging the Buddy over 4 px picks it up by the scruff: it hangs at the yard's top in the held Pose, its center under the pointer and inside the yard's spots, and does not roam", (t) => {
  t.mock.method(Math, "random", () => 0.5);
  const p = open(undefined, YARD);
  host.writes = [];
  assert.deepEqual(hold(p.render()), { pose: POSE("idle"), top: 64, left: 32, lift: 0, cursor: "cursor_grab", motion: [GLIDE, FALL] });
  assert.equal(p.press(64, 80).notified, 0);
  assert.equal(p.move(69, 80).notified, 1, "5 px from the press");
  assert.deepEqual(hold(p.render()), { ...HELD, left: 21 });
  assert.ok(existsSync(new URL(`../${POSE("held")}`, import.meta.url)));
  for (const [x, left] of [[300, 252], [700, 652], [920, YARD - 96], [2000, YARD - 96], [48, 0], [-200, 0]]) {
    p.move(x, 20);
    assert.deepEqual(hold(p.render()), { ...HELD, left }, `pointer at ${x} px`);
  }
  assert.equal(p.move(10, 90).notified, 0, "still against the yard's left end");
  for (let i = 1; i <= 5; i++) {
    t.mock.timers.setTime(T0 + i * 1000);
    assert.equal(p.tick(1000).notified, 0, `tick ${i}`);
  }
  assert.deepEqual(hold(p.render()), { ...HELD, left: 0 });
  assert.equal(host.writes.length, 0);
});

test("let go, a held Buddy drops onto the spot nearest where it hangs, inside the yard, with no Pet and nothing written, and roams on a second later", (t) => {
  t.mock.method(Math, "random", () => 0.5);
  for (const [x, at] of [[400, 2], [319, 1], [321, 2], [48, 0], [-200, 0], [2000, 5]]) {
    reset();
    t.mock.timers.setTime(T0);
    const p = open(undefined, YARD);
    host.writes = [];
    p.press(64, 80);
    p.move(x, 20);
    t.mock.timers.setTime(T0 + 400);
    assert.equal(p.release(x, 20).notified, 1, `let go at ${x} px`);
    const tree = p.render();
    assert.deepEqual(hold(tree), { pose: POSE("idle"), top: 64, left: at * SIDE + 32, lift: 0, cursor: "cursor_grab", motion: [GLIDE, FALL] }, `let go at ${x} px`);
    assert.deepEqual(stage(tree).lines, ["Mochi", "Content", "Lv 1 · 0 XP"], `let go at ${x} px`);
    assert.deepEqual([host.writes, p.tasks], [[], []], `let go at ${x} px`);
    if (at !== 2) continue;
    assert.deepEqual(seeAt(t, p, 1000), { pose: POSE("idle"), at: 2, lift: 0, glide: GLIDE }, `let go at ${x} px`);
    assert.deepEqual(seeAt(t, p, 1400), { pose: WALK("right"), at: 3, lift: 0, glide: RUN(1) }, `let go at ${x} px`);
  }
});

test("a move with no left button ends the press, as a release outside the window does: a held Buddy drops, and one only pressed is let go with no Pet", () => {
  const p = open(undefined, YARD);
  host.writes = [];
  p.press(64, 80);
  p.move(400, 20);
  assert.equal(p.move(400, 20, null).notified, 1);
  assert.deepEqual(see(p.render()), { pose: POSE("idle"), at: 2, lift: 0, glide: GLIDE });
  assert.equal(p.release(400, 20).notified, 0, "a later release finds nothing held");
  p.press(320, 80);
  assert.equal(p.move(321, 80, null).notified, 0);
  assert.equal(p.release(321, 80).notified, 0);
  assert.equal(p.move(400, 80).notified, 0, "a later drag finds nothing pressed");
  const tree = p.render();
  assert.deepEqual(see(tree), { pose: POSE("idle"), at: 2, lift: 0, glide: GLIDE });
  assert.deepEqual(stage(tree).lines, ["Mochi", "Content", "Lv 1 · 0 XP"]);
  assert.deepEqual([host.writes, p.tasks], [[], []]);
});

test("with nothing pressed on the Buddy, a pointer move or a release anywhere in the window changes nothing and redraws nothing", () => {
  const p = open(undefined, YARD);
  host.writes = [];
  const before = see(p.render());
  for (const button of ["left", "right", null]) assert.equal(p.move(300, 20, button).notified, 0, `${button} button`);
  assert.equal(p.release(300, 20).notified, 0);
  assert.deepEqual(see(p.render()), before);
  assert.deepEqual([host.writes, p.tasks], [[], []]);
});

test("with Reduced motion on, the Buddy is still picked up and dropped, as the held still and with no transition", () => {
  host.store[KEY] = stored({}, { reducedMotion: true });
  const p = open(undefined, YARD);
  p.press(64, 80);
  p.move(400, 20);
  assert.deepEqual(hold(p.render()), { ...HELD, pose: STILL("held"), left: 352, motion: [] });
  assert.ok(existsSync(new URL(`../${STILL("held")}`, import.meta.url)));
  p.release(400, 20);
  assert.deepEqual(hold(p.render()), { pose: STILL("idle"), top: 64, left: 2 * SIDE + 32, lift: 0, cursor: "cursor_grab", motion: [] });
});

test("at zoom 2 the 4 px and the Buddy's place are read in logical px", () => {
  host.zoom = 2;
  const p = open(undefined, 2 * YARD);
  p.press(64, 80);
  assert.equal(p.move(68, 80).notified, 0, "4 logical px, 8 window px");
  assert.equal(p.move(69, 80).notified, 1);
  p.move(400, 20);
  assert.equal(hold(p.render()).left, 352);
  p.release(400, 20);
  assert.equal(spot(p.render()).at, 2);
});

test("only the strip's Buddy is picked up: a tall panel's Buddy is clicked, under the pointer cursor, and the strip's has no click to Pet twice", () => {
  const tall = byId(open(TALL).render(), "pose").calls.map(([m]) => m);
  assert.ok(tall.includes("on_click") && tall.includes("cursor_pointer"));
  assert.deepEqual(tall.filter((m) => /^on_(mouse|window)|^cursor_grab/.test(m)), []);
  assert.equal(arg(byId(open().render(), "pose"), "on_click"), undefined);
});
