const deepFreeze = (o) => {
  for (const v of Object.values(o)) if (typeof v === "object" && v !== null) deepFreeze(v);
  return Object.freeze(o);
};

export const DEFAULT_NAME = "Mochi";
export const NAME_MAX_CODE_POINTS = 24;

// A Pose is drawn on a POSE_GRID × POSE_GRID grid of art pixels; the panel draws it at a multiple of this.
export const POSE_GRID = 32;

export const DEFAULT_NEED = 80;
export const NEED_MIN = 0;
export const NEED_MAX = 100;
// A Need at or below this drives the Hungry, Tired or Sad Mood.
export const LOW_NEED = 20;

export const XP_PER_LEVEL = 100;

export const MINUTE_MS = 60_000;
export const AWAY_CAP_MS = 8 * 60 * MINUTE_MS;

export const RATES_PER_MINUTE = deepFreeze({
  awake: { fullness: -1 / 30, happiness: -1 / 45, energy: -1 / 60 },
  asleep: { fullness: -1 / 30, happiness: -1 / 45, energy: 1 / 2 },
});

// Keys match `buddy.lastActionAt`.
export const ACTIONS = deepFreeze({
  pet: { cooldownMs: 5_000, effect: { happiness: 5 }, xp: 2 },
  feed: { cooldownMs: 30_000, effect: { fullness: 20 }, xp: 3, maxFullness: 95 },
  play: { cooldownMs: 60_000, effect: { happiness: 15, energy: -10 }, xp: 5, minEnergy: 10 },
});
