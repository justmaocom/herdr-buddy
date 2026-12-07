import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { render, TIMELINES } from "../scripts/art.mjs";
import { deriveMood } from "../mods/herdr-buddy/lib/engine.js";
import { createInitialState } from "../mods/herdr-buddy/lib/model.js";
import { ACTIONS, GROOM_TICKS, LOW_NEED, POSE_GRID, ROAM_TICK_MS, VISITS } from "../mods/herdr-buddy/lib/constants.js";

const ASSETS = new URL("../mods/herdr-buddy/assets/", import.meta.url);
const read = (path) => readFileSync(new URL(path, ASSETS));
const POSES = Object.keys(TIMELINES);
// The Poses with a still; the ones the Buddy roams in have none.
const STILLS = POSES.filter((pose) => `${pose}.svg` in render());
const loopMs = (pose) => TIMELINES[pose].reduce((sum, ms) => sum + ms);

const fresh = createInitialState(0);
const stateWith = (buddy) => ({ buddy: { ...fresh.buddy, ...buddy }, settings: { ...fresh.settings, agentSync: true } });
const MOODS = [
  deriveMood(stateWith({ sleeping: true }), null, "none"),
  ...Object.keys(ACTIONS).map((reaction) => deriveMood(stateWith({}), reaction, "none")),
  ...["fullness", "hydration", "energy", "happiness", "cleanliness"].map((need) => deriveMood(stateWith({ [need]: LOW_NEED }), null, "none")),
  ...["blocked", "done", "working", "none"].map((status) => deriveMood(stateWith({}), null, status)),
];

// A GIF reader kept apart from the encoder in scripts/art.mjs: a block walk plus an LZW decode.
function lzwDecode(min, data, count) {
  const clear = 1 << min, out = new Uint8Array(count);
  let size, table, prev, n = 0, bit = 0;
  const reset = () => {
    table = Array.from({ length: clear + 2 }, (_, i) => [i]);
    size = min + 1;
    prev = null;
  };
  reset();
  while (bit + size <= data.length * 8) {
    let code = 0;
    for (let i = 0; i < size; i++, bit++) code |= ((data[bit >> 3] >> (bit & 7)) & 1) << i;
    if (code === clear) { reset(); continue; }
    if (code === clear + 1) break;
    assert.ok(code < table.length || (prev && code === table.length), `LZW code ${code} is not in the table`);
    const entry = code < table.length ? table[code] : [...prev, prev[0]];
    if (prev && table.length < 4096) table.push([...prev, entry[0]]);
    if (table.length === 1 << size && size < 12) size++;
    out.set(entry, n);
    n += entry.length;
    prev = entry;
  }
  assert.equal(n, count, "LZW pixel count");
  return out;
}

function readGif(buf) {
  assert.equal(buf.toString("latin1", 0, 6), "GIF89a");
  const gif = { width: buf.readUInt16LE(6), height: buf.readUInt16LE(8), palette: [], loop: null, frames: [] };
  let p = 13, control = null;
  if (buf[10] & 0x80) for (let i = 0; i < 2 << (buf[10] & 7); i++, p += 3) gif.palette.push(`#${buf.toString("hex", p, p + 3)}`);
  const subBlocks = () => {
    const out = [];
    for (let n = buf[p++]; n; n = buf[p++]) {
      out.push(buf.subarray(p, p + n));
      p += n;
    }
    return out;
  };
  for (;;) {
    const kind = buf[p++];
    if (kind === 0x3b) return gif;
    if (kind === 0x21) {
      const label = buf[p++], [head, ...rest] = subBlocks();
      if (label === 0xf9) control = { delay: head.readUInt16LE(1) * 10, disposal: (head[0] >> 2) & 7, transparent: head[0] & 1 ? head[3] : null };
      if (label === 0xff && head.toString("latin1") === "NETSCAPE2.0") gif.loop = rest[0].readUInt16LE(1);
    } else if (kind === 0x2c) {
      const [x, y, w, h] = [0, 2, 4, 6].map((o) => buf.readUInt16LE(p + o));
      assert.equal(buf[p + 8] & 0xc0, 0, "a frame has its own palette or is interlaced");
      p += 9;
      const min = buf[p++];
      gif.frames.push({ ...control, x, y, w, h, pixels: lzwDecode(min, Buffer.concat(subBlocks()), w * h) });
      control = null;
    } else throw new Error(`unknown GIF block 0x${kind?.toString(16)} at byte ${p - 1}`);
  }
}

const gifs = {};
const gif = (pose) => (gifs[pose] ??= readGif(read(`${pose}.gif`)));

// The colour of each art pixel the still draws, or null where no rect covers it.
function stillPixels(svg) {
  const grid = Array.from({ length: POSE_GRID }, () => Array(POSE_GRID).fill(null));
  for (const [, fill, rects] of svg.matchAll(/<g fill="(#[0-9a-f]{6})">(.*?)<\/g>/g))
    for (const [, x, y, w, h] of rects.matchAll(/<rect x="(\d+)" y="(\d+)" width="(\d+)" height="(\d+)"\/>/g))
      for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) grid[+y + dy][+x + dx] = fill;
  return grid;
}

test("the committed art is exactly what scripts/art.mjs renders, with no stale files", () => {
  const files = render();
  const art = readdirSync(ASSETS, { recursive: true }).filter((f) => /\.(svg|gif)$/.test(f));
  assert.deepEqual(art.sort(), Object.keys(files).sort(), "run `node scripts/art.mjs`");
  for (const [path, data] of Object.entries(files)) assert.ok(read(path).equals(Buffer.from(data)), `${path}: run \`node scripts/art.mjs\``);
});

test("every Pose and Badge deriveMood returns has its files", () => {
  for (const { mood, pose, badge } of MOODS) {
    for (const ext of ["gif", "svg"]) assert.ok(existsSync(new URL(`${pose}.${ext}`, ASSETS)), `${mood}: no ${pose}.${ext}`);
    if (badge) assert.ok(existsSync(new URL(`badge/${badge}.svg`, ASSETS)), `${mood}: no badge/${badge}.svg`);
  }
});

test("every still has the same frame and stands on the bottom row", () => {
  for (const pose of STILLS) {
    const svg = read(`${pose}.svg`).toString();
    assert.ok(svg.includes(`viewBox="0 0 ${POSE_GRID} ${POSE_GRID}" width="320" height="320" shape-rendering="crispEdges"`), pose);
    assert.match(svg, new RegExp(`<rect [^>]*y="${POSE_GRID - 1}"`), `${pose}: nothing on the bottom row`);
  }
});

test("the room stands on the bottom row and shares no colour with the Buddy, so panel.mjs finds the Buddy in front of it", () => {
  const svgs = (dir) => readdirSync(new URL(dir, ASSETS)).filter((f) => f.endsWith(".svg")).map((f) => read(`${dir}${f}`).toString());
  const fills = (dir) => new Set(svgs(dir).flatMap((svg) => Array.from(svg.matchAll(/fill="(#[0-9a-f]{6})"/g), (m) => m[1])));
  const room = svgs("scene/");
  assert.ok(room.length);
  for (const svg of room) assert.match(svg, new RegExp(`viewBox="0 0 ${POSE_GRID} ${POSE_GRID}" width="320" height="320"[\\s\\S]*<rect [^>]*y="${POSE_GRID - 1}"`));
  const buddy = fills("");
  assert.deepEqual([...fills("scene/")].filter((c) => buddy.has(c)), []);
});

test("the dirty litter box keeps the clean one's outline and footprint, so the litter Visit still lands in it", () => {
  const clean = stillPixels(read("scene/litter-box.svg").toString());
  const dirty = stillPixels(read("scene/litter-box-dirty.svg").toString());
  const outline = "#3b2a26";
  clean.forEach((row, y) =>
    row.forEach((color, x) => {
      if (color === outline || dirty[y][x] === outline) assert.equal(dirty[y][x], color, `outline at (${x}, ${y})`);
      if (color) assert.notEqual(dirty[y][x], null, `footprint at (${x}, ${y})`);
    }),
  );
  assert.notDeepEqual(dirty, clean);
});

test("every GIF loops forever through its timeline, and a still is its GIF's first frame", () => {
  for (const pose of POSES) {
    const { width, height, loop, frames, palette } = gif(pose);
    assert.deepEqual([width, height, loop], [320, 320, 0], `${pose}: size and loop`);
    assert.ok(frames.length <= 24, `${pose}: ${frames.length} frames, the host decodes each into a bitmap`);
    assert.deepEqual(frames.map((f) => f.delay), TIMELINES[pose], `${pose}: delays`);
    for (const f of frames) {
      assert.deepEqual([f.x, f.y, f.w, f.h, f.disposal], [0, 0, width, height, 2], `${pose}: every frame is whole and cleared after`);
      assert.ok(f.delay >= 60 && f.transparent !== null, `${pose}: a frame shorter than 60 ms or without transparency`);
    }
    if (!STILLS.includes(pose)) continue;
    const [{ pixels, transparent }] = frames, still = stillPixels(read(`${pose}.svg`).toString()), scale = width / POSE_GRID;
    const at = pixels.findIndex((c, i) => (c === transparent ? null : palette[c]) !== still[Math.floor(i / width / scale)][Math.floor((i % width) / scale)]);
    assert.equal(at, -1, `${pose}: frame 0 differs from ${pose}.svg at pixel (${at % width}, ${Math.floor(at / width)})`);
  }
});

test("every GIF colour is a fill of a still, its own when it has one, or the transparent entry", () => {
  const fills = (poses) => new Set(poses.flatMap((pose) => Array.from(read(`${pose}.svg`).toString().matchAll(/fill="(#[0-9a-f]{6})"/g), (m) => m[1])));
  for (const pose of POSES) {
    const { palette, frames } = gif(pose), allowed = fills(STILLS.includes(pose) ? [pose] : STILLS);
    palette.forEach((color, i) => {
      if (i !== frames[0].transparent) assert.ok(allowed.has(color), `${pose}.gif: palette entry ${i} ${color} is not a fill of a still`);
    });
  }
});

test("a run covers a spot in whole loops, a groom is two loops, and a Visit in a Pose of its own is whole loops", () => {
  assert.equal(ROAM_TICK_MS % loopMs("walk-right"), 0, "walk-right");
  assert.equal(2 * loopMs("groom"), GROOM_TICKS * ROAM_TICK_MS, "groom");
  const own = Object.entries(VISITS).filter(([, { pose }]) => !STILLS.includes(pose));
  assert.deepEqual(own.map(([visit]) => visit), ["eat", "drink", "perch"]);
  for (const [visit, { pose, ticks }] of own) assert.equal((ticks * ROAM_TICK_MS) % loopMs(pose), 0, visit);
});

test("every Visit's Pose has its GIF", () => {
  for (const [visit, { pose }] of Object.entries(VISITS)) assert.ok(POSES.includes(pose), `${visit}: no ${pose}.gif`);
});

test("walk-left is walk-right seen in a mirror, and drink is eat", () => {
  for (const [a, b] of [["walk-right", "walk-left"], ["eat", "drink"]]) {
    const right = gif(a), left = gif(b), { width } = right;
    const color = ({ palette }, { pixels, transparent }, i) => (pixels[i] === transparent ? null : palette[pixels[i]]);
    assert.deepEqual(left.frames.map((f) => f.delay), right.frames.map((f) => f.delay));
    right.frames.forEach((frame, n) => {
      const at = frame.pixels.findIndex((_, i) => color(right, frame, i) !== color(left, left.frames[n], i - (i % width) + width - 1 - (i % width)));
      assert.equal(at, -1, `${b} frame ${n} is not mirrored at pixel (${at % width}, ${Math.floor(at / width)})`);
    });
    assert.notDeepEqual(left.frames[0].pixels, right.frames[0].pixels, `${a} has a side`);
  }
});
