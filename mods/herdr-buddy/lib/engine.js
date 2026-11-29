import { AWAY_CAP_MS, MINUTE_MS, NEED_MAX, NEED_MIN, RATES_PER_MINUTE } from "./constants.js";

const NEEDS = ["fullness", "happiness", "energy"];
const clamp = (v) => Math.min(NEED_MAX, Math.max(NEED_MIN, v));

export function advanceTime(state, now) {
  const { buddy } = state;
  const elapsed = now - buddy.lastUpdatedAt;
  if (elapsed < 0) return { ...state, buddy: { ...buddy, lastUpdatedAt: now } };
  if (state.settings.freezeTime) return state;
  const minutes = Math.floor(Math.min(elapsed, AWAY_CAP_MS) / MINUTE_MS);
  const rates = RATES_PER_MINUTE[buddy.sleeping ? "asleep" : "awake"];
  const next = { ...buddy, lastUpdatedAt: elapsed > AWAY_CAP_MS ? now : buddy.lastUpdatedAt + minutes * MINUTE_MS };
  for (const n of NEEDS) next[n] = clamp(buddy[n] + minutes * rates[n]);
  return { ...state, buddy: next };
}

export function needsChanged(a, b) {
  return NEEDS.some((n) => Math.round(a.buddy[n]) !== Math.round(b.buddy[n]));
}

export function tick(state, now) {
  const next = advanceTime(state, now);
  return needsChanged(state, next) || now < state.buddy.lastUpdatedAt ? next : null;
}

export function setFreezeTime(state, on, now) {
  const next = advanceTime(state, now);
  return { ...next, buddy: { ...next.buddy, lastUpdatedAt: now }, settings: { ...next.settings, freezeTime: on } };
}
