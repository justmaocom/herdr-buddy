#!/usr/bin/env node
// Generated-input check of normalizeState (mods/herdr-buddy/lib/model.js) against
// docs/herdr-buddy-SPEC.md §7. Not a proof: it covers the generated cases only.
// Usage: check.mjs [--seed N] [--cases N]   (defaults: seed 20261129, 20000 cases per property)
import { normalizeState } from "../../../mods/herdr-buddy/lib/model.js";

const arg = (name, dflt) => {
  const i = process.argv.indexOf(`--${name}`);
  return i < 0 ? dflt : Number(process.argv[i + 1]);
};
const SEED = arg("seed", 20261129), CASES = arg("cases", 20000);

// mulberry32: small, seeded, reproducible across Node versions.
const rng = (seed) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
const r = rng(SEED);
const pick = (xs) => xs[(r() * xs.length) | 0];
const times = (max, f) => Array.from({ length: (r() * (max + 1)) | 0 }, f);
const shuffle = (xs) => xs.map((x) => [r(), x]).sort((a, b) => a[0] - b[0]).map((p) => p[1]);

// ---- Oracle: spec §7, written without model.js so the two can disagree ----
const NEEDS = ["fullness", "hydration", "happiness", "energy", "cleanliness"];
const ACTION_KEYS = ["pet", "feed", "water", "play", "clean"];
const BUDDY_KEYS = ["name", ...NEEDS, "xp", "sleeping", "lastUpdatedAt", "lastActionAt"];
const SETTING_KEYS = ["agentSync", "freezeTime", "reducedMotion"];
const isPlain = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
const finite = (v) => typeof v === "number" && Number.isFinite(v);
const exactKeys = (o, keys) => Object.keys(o).sort().join() === [...keys].sort().join();
const codePoints = (s) => {
  const out = [];
  for (let i = 0; i < s.length; i++) {
    const c = s.codePointAt(i);
    out.push(c);
    if (c > 0xffff) i++;
  }
  return out;
};
// Name: trimmed, 1–24 code points, no control characters (Unicode Cc: U+0000–001F, U+007F–009F).
const validName = (s) => {
  if (typeof s !== "string" || s !== s.trim()) return false;
  const cps = codePoints(s);
  return cps.length >= 1 && cps.length <= 24 && !cps.some((c) => c <= 0x1f || (c >= 0x7f && c <= 0x9f));
};
// The first broken clause of the BuddyState schema, or null when well-formed.
function problem(s) {
  if (!isPlain(s) || !exactKeys(s, ["buddy", "settings"])) return "top level is not exactly {buddy, settings}";
  const b = s.buddy, st = s.settings;
  if (!isPlain(b) || !exactKeys(b, BUDDY_KEYS)) return `buddy keys are ${isPlain(b) ? Object.keys(b) : typeof b}`;
  if (!validName(b.name)) return `buddy.name ${JSON.stringify(b.name)} is not a valid name`;
  for (const n of NEEDS) if (!finite(b[n]) || b[n] < 0 || b[n] > 100) return `buddy.${n} ${b[n]} is not in 0–100`;
  if (!Number.isInteger(b.xp) || b.xp < 0) return `buddy.xp ${b.xp} is not a nonnegative integer`;
  if (typeof b.sleeping !== "boolean") return `buddy.sleeping ${b.sleeping} is not a boolean`;
  if (!finite(b.lastUpdatedAt)) return `buddy.lastUpdatedAt ${b.lastUpdatedAt} is not finite`;
  if (!isPlain(b.lastActionAt)) return "buddy.lastActionAt is not an object";
  for (const [k, v] of Object.entries(b.lastActionAt))
    if (!ACTION_KEYS.includes(k) || !finite(v)) return `buddy.lastActionAt.${k} = ${v}`;
  if (!isPlain(st) || !exactKeys(st, SETTING_KEYS)) return "settings keys";
  for (const k of SETTING_KEYS) if (typeof st[k] !== "boolean") return `settings.${k} ${st[k]} is not a boolean`;
  return null;
}
// Equal as stored JSON, ignoring key order (storage is JSON; -0 and 0 store the same).
const canon = (v) =>
  JSON.stringify(v, (_k, x) => (isPlain(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));
function firstDiff(a, b, path = "state") {
  if (canon(a) === canon(b)) return null;
  if (isPlain(a) && isPlain(b))
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
      const d = firstDiff(a[k], b[k], `${path}.${k}`);
      if (d) return d;
    }
  return `${path}: stored ${JSON.stringify(a)}, loaded ${JSON.stringify(b)}`;
}

// ---- Property A input: any JSON text storage can hold, biased toward the schema ----
const NUMS = ["0", "-0", "80", "100", "101", "-1", "-5.5", "0.5", "99.99999999", "100.00000001", "1e-320",
  "1e308", "1e999", "-1e999", "9007199254740993", "1.5e3", "2", "-0.0"];
const STRS = ['""', '"   "', '"Mochi"', '" Mochi "', '"\\u00a0Mo\\u00a0"', '"\\ufeffMochi"', '"Mo\\u0007chi"',
  '"Mo\\u0085"', '"\\u007f"', '"\\ud800"', '"\\udc00x"', '"\\ud83d\\ude3a"', '"a\\u2028b"', '"80"', '"true"',
  '"NaN"', '"Infinity"', `"${"x".repeat(24)}"`, `"${"x".repeat(25)}"`, `"${"🐱".repeat(24)}"`,
  `"${"🐱".repeat(25)}"`, `" ${"y".repeat(24)} "`];
const ODD_KEYS = ['"__proto__"', '"constructor"', '"toString"', '"hasOwnProperty"', '"x"', '""'];
const obj = (pairs) => `{${pairs.map(([k, v]) => `${k}:${v}`).join(",")}}`;
function any(d) {
  switch ((r() * (d <= 0 ? 4 : 6)) | 0) {
    case 0: return pick(NUMS);
    case 1: return pick(STRS);
    case 2: return pick(["true", "false"]);
    case 3: return "null";
    case 4: return `[${times(3, () => any(d - 1)).join(",")}]`;
    default: return obj(times(3, () => [pick(ODD_KEYS), any(d - 1)]));
  }
}
const or = (pool) => () => (r() < 0.7 ? pick(pool) : any(1));
function shaped(fields) {
  const pairs = [];
  for (const [key, gen] of Object.entries(fields)) if (r() < 0.85) pairs.push([JSON.stringify(key), gen()]);
  if (r() < 0.3) pairs.push([pick(ODD_KEYS), any(1)]);
  if (r() < 0.1 && pairs.length) pairs.push([pairs[0][0], any(1)]); // duplicate key: JSON.parse keeps the last
  return obj(shuffle(pairs));
}
const BOOLS = ["true", "false"];
const storedText = () =>
  r() < 0.15 ? any(2) : shaped({
    buddy: () => r() < 0.9 ? shaped({
      name: or(STRS), fullness: or(NUMS), hydration: or(NUMS), happiness: or(NUMS), energy: or(NUMS), cleanliness: or(NUMS), xp: or(NUMS),
      sleeping: or(BOOLS), lastUpdatedAt: or(NUMS),
      lastActionAt: () => r() < 0.85 ? shaped({ pet: or(NUMS), feed: or(NUMS), water: or(NUMS), play: or(NUMS), clean: or(NUMS) }) : any(1),
    }) : any(1),
    settings: () => r() < 0.9 ? shaped({ agentSync: or(BOOLS), freezeTime: or(BOOLS), reducedMotion: or(BOOLS) }) : any(1),
  });

// ---- Property B input: a well-formed state, as storage would hand it back ----
const NAMES = ["Mochi", "M", "Sir Mochi III", "貓咪", "Mo chi", "a b", "\ud800", "x".repeat(24), "🐱".repeat(24)];
const needValue = () => pick([0, 100, 80, -0, 1e-300, 100 - 1e-12, r() * 100]);
const wellFormed = () => {
  const lastActionAt = {};
  for (const k of shuffle(ACTION_KEYS)) if (r() < 0.6) lastActionAt[k] = pick([0, -1, 0.5, 1e300, 1.7e12 + r() * 1e10]);
  return JSON.parse(JSON.stringify({
    buddy: {
      name: pick(NAMES), fullness: needValue(), hydration: needValue(), happiness: needValue(), energy: needValue(), cleanliness: needValue(),
      xp: pick([0, 1, (r() * 1e6) | 0, 2 ** 53, 1e300]), sleeping: r() < 0.5,
      lastUpdatedAt: pick([0, -1e12, 0.5, 1e300, 1.7e12 + r() * 1e10]), lastActionAt,
    },
    settings: { agentSync: r() < 0.5, freezeTime: r() < 0.5, reducedMotion: r() < 0.5 },
  }));
};

// ---- Property C input: a well-formed state with some fields damaged, and the §7 result ----
// Defaults from spec §5/§7, as literals: Mochi, Needs 80, xp 0, awake, no cooldowns, lastUpdatedAt = now.
const DEFAULT_BUDDY = (now) => ({ name: "Mochi", fullness: 80, hydration: 80, happiness: 80, energy: 80, cleanliness: 80, xp: 0, sleeping: false, lastUpdatedAt: now, lastActionAt: {} });
const DEFAULT_SETTINGS = { agentSync: true, freezeTime: false, reducedMotion: false };
const WRONG = ["50", null, true, [], {}, "", 1e999]; // 1e999 stores as null
// Each damage names the path it breaks and edits raw and expected together; f returns the bad value.
const dmg = (path, f) => ({ path, f });
const DAMAGES = [
  ...NEEDS.flatMap((n) => [
    dmg(`buddy.${n}`, (raw, exp) => { delete raw.buddy[n]; exp.buddy[n] = 80; return "missing"; }),
    dmg(`buddy.${n}`, (raw, exp) => { const v = pick(WRONG); raw.buddy[n] = v; exp.buddy[n] = 80; return v; }),
    dmg(`buddy.${n}`, (raw, exp) => { const v = pick([-5, -0.001, -1e300]); raw.buddy[n] = v; exp.buddy[n] = 0; return v; }),
    dmg(`buddy.${n}`, (raw, exp) => { const v = pick([100.5, 150, 1e300]); raw.buddy[n] = v; exp.buddy[n] = 100; return v; }),
  ]),
  dmg("buddy.xp", (raw, exp) => { delete raw.buddy.xp; exp.buddy.xp = 0; return "missing"; }),
  dmg("buddy.xp", (raw, exp) => { const v = pick(WRONG); raw.buddy.xp = v; exp.buddy.xp = 0; return v; }),
  dmg("buddy.xp", (raw, exp) => { const v = pick([-7, -0.5, -1e300]); raw.buddy.xp = v; exp.buddy.xp = 0; return v; }),
  dmg("buddy.xp", (raw, exp) => { const v = pick([12.7, 0.999, 199.5]); raw.buddy.xp = v; exp.buddy.xp = Math.floor(v); return v; }),
  dmg("buddy.name", (raw, exp) => { delete raw.buddy.name; exp.buddy.name = "Mochi"; return "missing"; }),
  dmg("buddy.name", (raw, exp) => {
    const v = pick([null, true, [], {}, 7, "", "   ", "a\u0007", "\u0085", "x".repeat(25), "🐱".repeat(25)]);
    raw.buddy.name = v; exp.buddy.name = "Mochi"; return v;
  }),
  dmg("buddy.name", (raw, exp) => { const v = pick(["Bob", "🐱", "y".repeat(24)]); raw.buddy.name = ` ${v}\u00a0`; exp.buddy.name = v; return raw.buddy.name; }),
  dmg("buddy.sleeping", (raw, exp) => { delete raw.buddy.sleeping; exp.buddy.sleeping = false; return "missing"; }),
  dmg("buddy.sleeping", (raw, exp) => { const v = pick(["true", 1, 0, null, []]); raw.buddy.sleeping = v; exp.buddy.sleeping = false; return v; }),
  dmg("buddy.lastUpdatedAt", (raw, exp, now) => {
    const v = pick(["missing", "1700000000000", null, 1e999, {}]);
    if (v === "missing") delete raw.buddy.lastUpdatedAt; else raw.buddy.lastUpdatedAt = v;
    exp.buddy.lastUpdatedAt = now; return v;
  }),
  dmg("buddy.lastActionAt", (raw, exp) => { const v = pick(["x", null, [1, 2], 5]); raw.buddy.lastActionAt = v; exp.buddy.lastActionAt = {}; return v; }),
  ...ACTION_KEYS.map((k) => dmg(`buddy.lastActionAt.${k}`, (raw, exp) => {
    const v = pick(["5", null, true, {}, 1e999]); raw.buddy.lastActionAt[k] = v; delete exp.buddy.lastActionAt[k]; return v;
  })),
  dmg("buddy.lastActionAt.nap", (raw) => (raw.buddy.lastActionAt.nap = 5)),
  ...SETTING_KEYS.map((k) => dmg(`settings.${k}`, (raw, exp) => {
    const v = pick(["missing", "true", 1, null]);
    if (v === "missing") delete raw.settings[k]; else raw.settings[k] = v;
    exp.settings[k] = DEFAULT_SETTINGS[k]; return v;
  })),
  dmg("settings", (raw, exp) => { const v = pick([null, "x", [], 3]); raw.settings = v; exp.settings = { ...DEFAULT_SETTINGS }; return v; }),
  dmg("buddy", (raw, exp, now) => { const v = pick([null, "x", [], 3]); raw.buddy = v; exp.buddy = DEFAULT_BUDDY(now); return v; }),
  dmg("version", (raw) => (raw.version = 1)),
  // An own "__proto__" key, as JSON.parse makes one; plain assignment would set the prototype instead.
  dmg("__proto__", (raw) => Object.defineProperty(raw, "__proto__", { value: { buddy: { xp: 999 } }, enumerable: true }).__proto__),
  dmg("buddy.mood", (raw) => (raw.buddy.mood = "Content")),
];
// 1–4 damages on unrelated paths: a damage inside an object another damage replaced would mean nothing.
function damaged(now) {
  const exp = wellFormed(), raw = structuredClone(exp), done = [], k = 1 + ((r() * 4) | 0);
  const overlaps = (a, b) => a === b || a.startsWith(`${b}.`) || b.startsWith(`${a}.`);
  for (const { path, f } of shuffle(DAMAGES)) {
    if (done.length === k) break;
    if (done.some((d) => overlaps(d.path, path))) continue;
    done.push({ path, value: f(raw, exp, now) });
  }
  return { text: JSON.stringify(raw), exp, labels: done.map((d) => `${d.path} = ${JSON.stringify(d.value)}`) };
}

// ---- Run ----
const now = () => 1.7e12 + r() * 1e10;
const fail = (msg) => {
  console.log(`FAIL (seed ${SEED})\n${msg}`);
  process.exit(1);
};

for (let i = 0; i <= CASES; i++) {
  const text = i === 0 ? undefined : storedText(); // case 0: the key was never written
  const raw = text === undefined ? undefined : JSON.parse(text);
  const before = canon(raw);
  let out;
  try {
    out = normalizeState(raw, now());
  } catch (e) {
    fail(`A: loading this stored value throws ${e}\n  stored: ${text}`);
  }
  const p = problem(out);
  if (p) fail(`A: loading this stored value gives a malformed state: ${p}\n  stored: ${text}\n  loaded: ${JSON.stringify(out)}`);
  if (canon(raw) !== before) fail(`A: loading mutated the stored value\n  stored: ${text}`);
}

for (let i = 0; i < CASES; i++) {
  const s = wellFormed();
  const p = problem(s);
  if (p) fail(`MODEL ERROR, not a code bug: the generator built a malformed state (${p})\n  ${JSON.stringify(s)}`);
  const d = firstDiff(s, normalizeState(s, now()));
  if (d) fail(`B: loading changed a well-formed stored Buddy\n  ${d}\n  stored: ${JSON.stringify(s)}`);
}

for (let i = 0; i < CASES; i++) {
  const t = now(), { text, exp, labels } = damaged(t);
  const d = firstDiff(exp, normalizeState(JSON.parse(text), t));
  if (d) fail(`C: with only ${labels.join(", ")} bad, loading did not repair just those fields as spec §7 says\n  ${d.replace(/stored (.*), loaded/, "expected $1, loaded")}\n  stored: ${text}`);
}

console.log(`PASS (seed ${SEED}): A ${CASES + 1} stored values load to a well-formed state without throwing or mutating them; B ${CASES} well-formed states load unchanged; C ${CASES} partly damaged states repair only the damaged fields.`);
