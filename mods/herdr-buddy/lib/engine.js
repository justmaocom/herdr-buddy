import { ACTIONS, AWAY_CAP_MS, DIRTY_HAPPINESS_PER_MINUTE, LOW_NEED, MINUTE_MS, NEED_MAX, NEED_MIN, RATES_PER_MINUTE } from "./constants.js";
import { levelOf } from "./model.js";

export const NEEDS = ["fullness", "hydration", "happiness", "energy", "cleanliness"];
const clamp = (v) => Math.min(NEED_MAX, Math.max(NEED_MIN, v));

const dirtyMinutes = (cleanliness, rate, minutes) => {
  if (cleanliness <= LOW_NEED) return minutes;
  if (rate >= 0) return 0;
  return Math.max(0, minutes - (cleanliness - LOW_NEED) / -rate);
};

const ratesOf = (buddy) => RATES_PER_MINUTE[buddy.sleeping ? "asleep" : "awake"];

const drift = (buddy, minutes) => {
  const rates = ratesOf(buddy);
  const drag = { happiness: dirtyMinutes(buddy.cleanliness, rates.cleanliness, minutes) * DIRTY_HAPPINESS_PER_MINUTE };
  const next = { ...buddy };
  for (const n of NEEDS) next[n] = clamp(buddy[n] + minutes * rates[n] + (drag[n] ?? 0));
  return next;
};

// Minutes until an awake Buddy's energy is down to LOW_NEED and it falls asleep, or a sleeping one's is up to NEED_MAX and it wakes.
const toTurn = (buddy) => ((buddy.sleeping ? NEED_MAX : LOW_NEED) - buddy.energy) / ratesOf(buddy).energy;

export function advanceTime(state, now) {
  const { buddy } = state;
  const elapsed = now - buddy.lastUpdatedAt;
  if (elapsed < 0) return { ...state, buddy: { ...buddy, lastUpdatedAt: now } };
  if (state.settings.freezeTime) return state;
  const minutes = Math.floor(Math.min(elapsed, AWAY_CAP_MS) / MINUTE_MS);
  let next = { ...buddy, lastUpdatedAt: elapsed > AWAY_CAP_MS ? now : buddy.lastUpdatedAt + minutes * MINUTE_MS };
  for (let left = minutes; ; ) {
    const turn = Math.max(0, toTurn(next));
    const step = Math.min(turn, left);
    next = drift(next, step);
    left -= step;
    // A turn a float's hair past the last minute happens now too, so advancing again to the same now changes nothing.
    if (step < turn && toTurn(next) > 0) return { ...state, buddy: next };
    next = { ...next, sleeping: !next.sleeping };
  }
}

export function needsChanged(a, b) {
  return NEEDS.some((n) => Math.round(a.buddy[n]) !== Math.round(b.buddy[n]));
}

export function tick(state, now) {
  const next = advanceTime(state, now);
  return needsChanged(state, next) || next.buddy.sleeping !== state.buddy.sleeping || now < state.buddy.lastUpdatedAt ? next : null;
}

export function setFreezeTime(state, on, now) {
  const next = advanceTime(state, now);
  return { ...next, buddy: { ...next.buddy, lastUpdatedAt: now }, settings: { ...next.settings, freezeTime: on } };
}

export function applyAction(state, action, now) {
  const advanced = advanceTime(state, now);
  const { buddy } = advanced;
  const reject = (code, extra) => ({ state, accepted: false, reason: { code, ...extra }, reaction: null, leveledUp: false });
  const accept = (next, reaction, leveledUp) => ({
    state: { ...advanced, buddy: { ...next, lastUpdatedAt: now } },
    accepted: true,
    reason: null,
    reaction,
    leveledUp,
  });

  const { cooldownMs, effect, xp, maxFullness = NEED_MAX, maxHydration = NEED_MAX, minEnergy = NEED_MIN, maxCleanliness = NEED_MAX, whileAsleep = false } = ACTIONS[action];
  if (buddy.sleeping && !whileAsleep) return reject("asleep");
  if (buddy.fullness > maxFullness) return reject("full");
  if (buddy.hydration > maxHydration) return reject("quenched");
  if (buddy.energy < minEnergy) return reject("tooTired");
  if (buddy.cleanliness > maxCleanliness) return reject("clean");
  const elapsed = now - (buddy.lastActionAt[action] ?? -Infinity);
  if (elapsed >= 0 && elapsed < cooldownMs) return reject("cooldown", { secondsLeft: Math.ceil((cooldownMs - elapsed) / 1000) });

  const earned = action === "pet" && Math.round(buddy.happiness) >= NEED_MAX ? 0 : xp;
  const next = { ...buddy, xp: buddy.xp + earned, lastActionAt: { ...buddy.lastActionAt, [action]: now } };
  for (const [need, delta] of Object.entries(effect)) next[need] = clamp(buddy[need] + delta);
  return accept(next, action, levelOf(next.xp) > levelOf(buddy.xp));
}

export function deriveMood(state, reaction, agentStatus) {
  const { buddy } = state;
  const sync = state.settings.agentSync;
  if (buddy.sleeping) return { mood: "asleep", pose: "sleep", badge: "sleep" };
  if (reaction) return { mood: "reacting", pose: "happy", badge: reaction };
  if (buddy.fullness <= LOW_NEED) return { mood: "hungry", pose: "sad", badge: "fullness" };
  if (buddy.hydration <= LOW_NEED) return { mood: "thirsty", pose: "sad", badge: "hydration" };
  if (buddy.energy <= LOW_NEED) return { mood: "tired", pose: "sad", badge: "energy" };
  if (buddy.cleanliness <= LOW_NEED) return { mood: "dirty", pose: "sad", badge: "cleanliness" };
  if (buddy.happiness <= LOW_NEED) return { mood: "sad", pose: "sad", badge: "happiness" };
  if (sync && agentStatus === "blocked") return { mood: "curious", pose: "idle", badge: "blocked" };
  if (sync && agentStatus === "done") return { mood: "celebrating", pose: "happy", badge: "done" };
  if (sync && agentStatus === "working") return { mood: "busy", pose: "idle", badge: "working" };
  return { mood: "content", pose: "idle", badge: null };
}
