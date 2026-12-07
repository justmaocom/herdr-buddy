const deepFreeze = (o) => {
  for (const v of Object.values(o)) if (typeof v === "object" && v !== null) deepFreeze(v);
  return Object.freeze(o);
};

export const DEFAULT_NAME = "Mochi";
export const NAME_MAX_CODE_POINTS = 24;

// A Pose is drawn on a POSE_GRID × POSE_GRID grid of art pixels; the panel draws it at a multiple of this.
export const POSE_GRID = 32;

// Roaming: in the wide strip a Content or Busy Buddy runs one Pose width per tick, then sits or grooms.
export const ROAM_TICK_MS = 1000;
export const LONGEST_RUN = 5;
export const SHORTEST_SIT = 1;
export const LONGEST_SIT = 3;
// Two 2000 ms loops of groom.gif.
export const GROOM_TICKS = 4;
export const GROOM_CHANCE = 1 / 3;

// Visits: trips to a thing in the yard. The food bowl is on the left of the window-bowls spot and the water bowl on its right.
// beside: where it stands from the thing's spot. lift: art pixels its Pose is drawn up, so the thing shows under it. ticks: how long it stays.
export const VISITS = deepFreeze({
  sleep: { thing: "bed", beside: 0, lift: 4, pose: "sleep", ticks: Infinity },
  eat: { thing: "window-bowls", beside: -1, lift: 0, pose: "eat", ticks: 4 },
  drink: { thing: "window-bowls", beside: 1, lift: 0, pose: "drink", ticks: 3 },
  perch: { thing: "cat-tree", beside: 0, lift: 18, pose: "perch", ticks: 6 },
  scratch: { thing: "scratcher", beside: 0, lift: 3, pose: "happy", ticks: 3 },
  litter: { thing: "litter-box", beside: 0, lift: 6, pose: "idle", ticks: 4 },
});
// One new run in four is a trip to a Visit the Buddy makes by itself.
export const VISIT_CHANCE = 1 / 4;

export const DEFAULT_NEED = 80;
export const NEED_MIN = 0;
export const NEED_MAX = 100;
export const LOW_NEED = 20;

export const XP_PER_LEVEL = 100;

export const MINUTE_MS = 60_000;
export const AWAY_CAP_MS = 8 * 60 * MINUTE_MS;

export const RATES_PER_MINUTE = deepFreeze({
  awake: { fullness: -1 / 30, happiness: -1 / 45, energy: -1 / 60, cleanliness: -1 / 24 },
  asleep: { fullness: -1 / 30, happiness: -1 / 45, energy: 1 / 2, cleanliness: 0 },
});

// Keys match `buddy.lastActionAt`.
export const ACTIONS = deepFreeze({
  pet: { cooldownMs: 5_000, effect: { happiness: 5 }, xp: 2 },
  feed: { cooldownMs: 30_000, effect: { fullness: 20 }, xp: 3, maxFullness: 95 },
  play: { cooldownMs: 60_000, effect: { happiness: 15, energy: -10 }, xp: 5, minEnergy: 10 },
  clean: { cooldownMs: 0, effect: { cleanliness: 100 }, xp: 3, maxCleanliness: 95, whileAsleep: true },
});
