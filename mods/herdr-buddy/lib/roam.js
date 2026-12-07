import { GROOM_CHANCE, GROOM_TICKS, LONGEST_RUN, LONGEST_SIT, ROAM_TICK_MS, SHORTEST_SIT, VISIT_CHANCE, VISITS } from "./constants.js";

// Where the Buddy is in the yard, in whole Pose widths from the left edge, and what it does there.
// { kind: "sit" | "run" | "groom" | "visit", at, from, steps, visit? }
//   at: the spot it is at, or is running to.   from: the spot a run started at.   steps: ticks left of this kind.
//   visit: the VISITS key of a Visit, and of the run that ends in it.
// The yard's spots are 0..cells, and a run takes one tick per spot.

const sit = (at, steps = 1) => ({ kind: "sit", at, from: at, steps });

export const ROAM_START = Object.freeze(sit(0));

// The room behind the Buddy, one thing per spot, each at its share of the way along the yard, most wanted first:
// the window over the bowls mid-yard, the litter box at the left, the cat tree at the right, the bed, then the rest between.
const ROOM = [
  ["window-bowls", 1 / 2], ["litter-box", 0], ["cat-tree", 1], ["bed", 1 / 4], ["scratcher", 3 / 4],
  ["boxes", 3 / 8], ["plant", 1 / 8], ["lamp", 5 / 8], ["bookcase", 7 / 8],
];
// Spot 0 stays free when it can: the Buddy sits there after a reload and would hide what stands there.
// A short yard leaves out the later of two things that land on one spot.
export const furnish = (cells) => {
  const first = cells > 2 ? 1 : 0;
  return ROOM.map(([name, share]) => [name, first + Math.round(share * (cells - first))]).filter(
    ([, spot], i, all) => all.findIndex(([, s]) => s === spot) === i,
  );
};

// It eats and sleeps only when a person feeds it or puts it to bed.
const OWN_VISITS = ["drink", "perch", "scratch", "litter"];

// The spot it stands on for a Visit, or null when the yard has no such thing or that spot is outside the yard.
export const spotOf = (visit, cells) => {
  const { thing, beside } = VISITS[visit];
  const placed = furnish(cells).find(([name]) => name === thing);
  const at = placed && placed[1] + beside;
  return placed && at >= 0 && at <= cells ? at : null;
};

const goTo = (from, visit, to) =>
  from === to
    ? { kind: "visit", at: to, from: to, steps: VISITS[visit].ticks, visit }
    : { kind: "run", at: to, from, steps: Math.abs(to - from), visit };

// The countdown changes nothing a person sees, so it runs in place and the same object comes back:
// the caller re-renders only for a new one.
export function stepRoam(roam, cells, random) {
  const { kind, at, visit } = roam;
  if (at > cells) return sit(cells);
  if (roam.steps > 1) {
    roam.steps -= 1;
    return roam;
  }
  if (kind === "run") {
    if (visit) return goTo(at, visit, at);
    return random() < GROOM_CHANCE
      ? { kind: "groom", at, from: at, steps: GROOM_TICKS }
      : sit(at, SHORTEST_SIT + Math.floor(random() * (LONGEST_SIT - SHORTEST_SIT + 1)));
  }
  if (cells === 0) return kind === "sit" ? roam : sit(at);
  // Instead of a run, now and then a trip of any length to a Visit it makes by itself somewhere else.
  const trips = OWN_VISITS.filter((v) => ![null, at].includes(spotOf(v, cells)));
  if (random() < VISIT_CHANCE && trips.length) {
    const trip = trips[Math.floor(random() * trips.length)];
    return goTo(at, trip, spotOf(trip, cells));
  }
  // Every other spot in reach is as likely.
  const low = Math.max(0, at - LONGEST_RUN);
  const pick = low + Math.floor(random() * (Math.min(cells, at + LONGEST_RUN) - low));
  const to = pick < at ? pick : pick + 1;
  return { kind: "run", at: to, from: at, steps: Math.abs(to - at) };
}

// A run stopped `ms` after it began sits at the spot nearest where it is drawn; nothing sits outside the yard.
export function settleRoam(roam, ms, cells) {
  const way = roam.at - roam.from;
  const gone = Math.min(Math.max(Math.round(ms / ROAM_TICK_MS), 0), Math.abs(way));
  const at = Math.min(roam.from + Math.sign(way) * gone, cells);
  return roam.kind === "sit" && at === roam.at ? roam : sit(at);
}

// It stops where it is drawn `ms` into its roam and sets off for a Visit; with no spot for that Visit it only stops.
export function sendRoam(roam, visit, ms, cells) {
  const stop = settleRoam(roam, ms, cells);
  const to = spotOf(visit, cells);
  return to === null ? stop : goTo(stop.at, visit, to);
}

// What the Buddy does on this render, from what the panel knows now, and whether the roam tick steps it:
//   asleep: the stored Buddy sleeps.   may: it may move (a wide panel shows it, Reduced motion is off, the window is active).
//   free: its Mood lets it roam by itself (Content or Busy).   ms: how long ago its roam began.
export function guideRoam(roam, { cells, ms, asleep, may, free }) {
  const bed = spotOf("sleep", cells);
  // A reload must not make a sleeping Buddy walk: once the yard has a bed, an unmoved one is on it at once.
  if (roam === ROAM_START && bed !== null) roam = asleep ? goTo(bed, "sleep", bed) : sit(0);
  const { kind, visit } = roam;
  // A Visit, or a run to one, is over once its thing no longer stands there.
  const kept = roam.at <= cells && (!visit || spotOf(visit, cells) === roam.at);
  // Lying on its bed, it stays there until Wake, whatever else changes.
  if (kept && asleep && kind === "visit" && visit === "sleep") return { roam, roams: false };
  // Going to bed or to its bowl goes on in any Mood; anything else only in a Mood that roams. Woken, it leaves its bed.
  if (kept && may && (asleep ? visit === "sleep" : visit === "eat" || (free && visit !== "sleep"))) return { roam, roams: true };
  if (asleep && may && bed !== null) {
    const next = sendRoam(roam, "sleep", ms, cells);
    return { roam: next, roams: next.kind === "run" };
  }
  return { roam: settleRoam(roam, ms, cells), roams: may && free };
}
