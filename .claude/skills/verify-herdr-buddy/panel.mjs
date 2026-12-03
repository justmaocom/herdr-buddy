#!/usr/bin/env node
// Crop the Buddy panel out of a `herdr-app shot` and report where the Pose is.
// Usage: panel.mjs <shot.png> <panel-out.png> [panel-px=160]
// Prints JSON: scale (physical px per logical px), the panel strip and the Pose's
// bounding box, both in logical px, and `frame`, a hash of the Pose's pixels: a burst
// of shots with more than one `frame` value caught the Pose moving. The full shot
// holds the person's terminals; keep only the crop as evidence.
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { inflateSync, deflateSync, crc32 } from "node:zlib";
import { createHash } from "node:crypto";
import { homedir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const [shot, out, pxArg = "160"] = process.argv.slice(2);
if (!shot || !out) {
  console.error("usage: panel.mjs <shot.png> <panel-out.png> [panel-px=160]");
  process.exit(2);
}
const panelPx = Number(pxArg);
const home = process.env.HERDR_APP_HOME || join(homedir(), ".config/herdr-app");
const repo = join(dirname(fileURLToPath(import.meta.url)), "../../..");

function decode(buf) {
  if (buf.readUInt32BE(0) !== 0x89504e47) throw new Error("not a PNG");
  let p = 8, w, h, idat = [];
  while (p < buf.length) {
    const len = buf.readUInt32BE(p), type = buf.toString("latin1", p + 4, p + 8);
    const data = buf.subarray(p + 8, p + 8 + len);
    if (type === "IHDR") {
      w = data.readUInt32BE(0); h = data.readUInt32BE(4);
      if (data[8] !== 8 || data[9] !== 6 || data[12] !== 0)
        throw new Error("expected 8-bit RGBA, non-interlaced (what herdr-app shot writes)");
    } else if (type === "IDAT") idat.push(data);
    p += 12 + len;
  }
  const raw = inflateSync(Buffer.concat(idat)), stride = w * 4, px = Buffer.alloc(h * stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], src = y * (stride + 1) + 1, row = y * stride;
    for (let x = 0; x < stride; x++) {
      const a = x >= 4 ? px[row + x - 4] : 0, b = y ? px[row - stride + x] : 0;
      const c = x >= 4 && y ? px[row - stride + x - 4] : 0;
      const pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - 2 * c);
      const pred = [0, a, b, (a + b) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? b : c][f];
      px[row + x] = (raw[src + x] + pred) & 255;
    }
  }
  return { w, h, px };
}

function crop({ w, px }, y0, h) {
  const stride = w * 4, raw = Buffer.alloc(h * (stride + 1));
  for (let y = 0; y < h; y++) px.copy(raw, y * (stride + 1) + 1, (y0 + y) * stride, (y0 + y + 1) * stride);
  const chunk = (type, data) => {
    const t = Buffer.from(type, "latin1"), len = Buffer.alloc(4), crc = Buffer.alloc(4);
    len.writeUInt32BE(data.length); crc.writeUInt32BE(crc32(Buffer.concat([t, data])));
    return Buffer.concat([len, t, data, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([0x89, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}

const img = decode(readFileSync(shot));
// window.json bounds are logical [x, y, w, h]; the shot is the window at physical size.
const [, , bw, bh] = JSON.parse(readFileSync(join(home, "window.json"), "utf8")).bounds;
const scale = img.w / bw;
if (Math.abs(img.h / bh - scale) > 0.01) throw new Error(`window.json ${bw}x${bh} does not match shot ${img.w}x${img.h}`);
// shortcut: assumes the panel is the full-width strip at the window's bottom (the buddy-dev dock) and zoom 1; Doctor checks both.
const ph = Math.round(panelPx * scale), y0 = img.h - ph;

// The Pose palette: every fill used by the repo's Pose art.
const assets = join(repo, "mods/herdr-buddy/assets");
const palette = new Set();
for (const f of readdirSync(assets).filter((f) => f.endsWith(".svg")))
  for (const m of readFileSync(join(assets, f), "utf8").matchAll(/fill="#([0-9a-fA-F]{6})"/g)) palette.add(m[1].toLowerCase());

let l = Infinity, t = Infinity, r = -1, b = -1;
for (let y = y0; y < img.h; y++)
  for (let x = 0; x < img.w; x++) {
    const i = (y * img.w + x) * 4;
    const hex = ((img.px[i] << 16) | (img.px[i + 1] << 8) | img.px[i + 2]).toString(16).padStart(6, "0");
    if (palette.has(hex)) { l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y); }
  }

const frame = createHash("sha1");
for (let y = t; y <= b; y++) frame.update(img.px.subarray((y * img.w + l) * 4, (y * img.w + r + 1) * 4));

writeFileSync(out, crop(img, y0, ph));
const lg = (v) => Math.round((v / scale) * 10) / 10;
console.log(JSON.stringify({
  scale,
  panel: { top: lg(y0), height: panelPx },
  pose: r < 0 ? null : { left: lg(l), top: lg(t - y0), width: lg(r - l + 1), height: lg(b - t + 1) },
  frame: r < 0 ? null : frame.digest("hex").slice(0, 12),
  crop: out,
}));
