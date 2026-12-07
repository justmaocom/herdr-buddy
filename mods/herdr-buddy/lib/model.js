import {
  ACTIONS,
  DEFAULT_NAME,
  DEFAULT_NEED,
  NAME_MAX_CODE_POINTS,
  NEED_MAX,
  NEED_MIN,
  XP_PER_LEVEL,
} from "./constants.js";

// Fresh nested objects on every call: the host shares module state across
// panel copies, so a returned object must never alias another Buddy.
export function createInitialState(now) {
  return {
    buddy: {
      name: DEFAULT_NAME,
      fullness: DEFAULT_NEED,
      hydration: DEFAULT_NEED,
      happiness: DEFAULT_NEED,
      energy: DEFAULT_NEED,
      cleanliness: DEFAULT_NEED,
      xp: 0,
      sleeping: false,
      lastUpdatedAt: now,
      lastActionAt: {},
    },
    settings: { agentSync: true, freezeTime: false, reducedMotion: false },
  };
}

const asObject = (v) => (typeof v === "object" && v !== null && !Array.isArray(v) ? v : {});
const isFiniteNumber = (v) => typeof v === "number" && Number.isFinite(v);
const orBool = (v, fallback) => (typeof v === "boolean" ? v : fallback);
const need = (v, fallback) =>
  isFiniteNumber(v) ? Math.min(NEED_MAX, Math.max(NEED_MIN, v)) : fallback;

export function normalizeState(raw, now) {
  const fresh = createInitialState(now);
  const root = asObject(raw);
  const buddy = asObject(root.buddy);
  const settings = asObject(root.settings);
  const actionTimes = asObject(buddy.lastActionAt);

  const lastActionAt = {};
  for (const action of Object.keys(ACTIONS)) {
    if (isFiniteNumber(actionTimes[action])) lastActionAt[action] = actionTimes[action];
  }
  const name = validateName(buddy.name);

  return {
    buddy: {
      name: name.ok ? name.name : fresh.buddy.name,
      fullness: need(buddy.fullness, fresh.buddy.fullness),
      hydration: need(buddy.hydration, fresh.buddy.hydration),
      happiness: need(buddy.happiness, fresh.buddy.happiness),
      energy: need(buddy.energy, fresh.buddy.energy),
      cleanliness: need(buddy.cleanliness, fresh.buddy.cleanliness),
      xp: isFiniteNumber(buddy.xp) ? Math.max(0, Math.floor(buddy.xp)) : fresh.buddy.xp,
      sleeping: orBool(buddy.sleeping, fresh.buddy.sleeping),
      lastUpdatedAt: isFiniteNumber(buddy.lastUpdatedAt) ? buddy.lastUpdatedAt : fresh.buddy.lastUpdatedAt,
      lastActionAt,
    },
    settings: {
      agentSync: orBool(settings.agentSync, fresh.settings.agentSync),
      freezeTime: orBool(settings.freezeTime, fresh.settings.freezeTime),
      reducedMotion: orBool(settings.reducedMotion, fresh.settings.reducedMotion),
    },
  };
}

export function validateName(input) {
  const name = typeof input === "string" ? input.trim() : "";
  if (name === "") return { ok: false, reason: "empty" };
  if (/\p{Cc}/u.test(name)) return { ok: false, reason: "control" };
  // Code points, not UTF-16 units: an astral emoji counts once.
  if ([...name].length > NAME_MAX_CODE_POINTS) return { ok: false, reason: "tooLong" };
  return { ok: true, name };
}

export function levelOf(xp) {
  return 1 + Math.floor(xp / XP_PER_LEVEL);
}
