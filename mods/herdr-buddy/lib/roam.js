import { CARE_VISITS, GROOM_CHANCE, GROOM_TICKS, LONGEST_RUN, LONGEST_SIT, ROAM_TICK_MS, SHORTEST_SIT, VISIT_CHANCE, VISITS } from "./constants.js";

// Where the Buddy is in the yard, in spots from the left edge, and what it does there.
//   at: the spot it is at, or is running to.   from: the spot a run started at.   steps: ticks left of this kind.
//   visit: the Visit it is on, or running to.   by: the Visit whose place a sit stays at, or a run set out from.
// The yard's spots are 0..cells, and a run takes one tick per spot.

const sit = (at, steps = 1, by) => ({ kind: "sit", at, from: at, steps, ...(by && { by }) });
const groom = (at) => ({ kind: "groom", at, from: at, steps: GROOM_TICKS });
const run = (from, to, by) => ({ kind: "run", at: to, from, steps: Math.abs(to - from), ...(by && { by }) });
const visiting = (at, visit) => ({ kind: "visit", at, from: at, steps: VISITS[visit].ticks, visit });

export const ROAM_START = Object.freeze(sit(0));

// The room behind the Buddy, one thing per spot, most wanted first, as [name, share of the way along the yard,
// room art pixels right of its spot's middle]. Most stand off-middle so the row is not evenly spaced, and the Buddy
// moves with its thing on a Visit. The litter box and cat tree can stand on the yard's end spots, so they stay
// centered, and a Buddy visiting one there stays inside the yard.
const ROOM = [
  ["window-bowls", 1 / 2, 1], ["litter-box", 0, 0], ["cat-tree", 1, 0], ["bed", 1 / 4, -2], ["scratcher", 3 / 4, 2],
  ["boxes", 3 / 8, -4], ["plant", 1 / 8, -5], ["lamp", 5 / 8, 8], ["bookcase", 7 / 8, -2],
];
// Spot 0 stays free when it can: the Buddy sits there after a reload and would hide what stands there.
// A short yard leaves out the later of two things that land on one spot.
export const furnish = (cells) => {
  const first = cells > 2 ? 1 : 0;
  return ROOM.map(([name, share, nudge]) => [name, first + Math.round(share * (cells - first)), nudge]).filter(
    ([, spot], i, all) => all.findIndex(([, s]) => s === spot) === i,
  );
};

const startedByPerson = (visit) => Object.values(CARE_VISITS).includes(visit);
// Only falling asleep sends the Buddy to its bed.
const OWN_VISITS = Object.keys(VISITS).filter((visit) => visit !== "sleep" && !startedByPerson(visit));

export const spotOf = (visit, cells) => {
  const { thing, spotOffset } = VISITS[visit];
  const placed = furnish(cells).find(([name]) => name === thing);
  const at = placed && placed[1] + spotOffset;
  return placed && at >= 0 && at <= cells ? at : null;
};

const goTo = (from, visit, to, by) => (from === to ? visiting(to, visit) : { ...run(from, to, by), visit });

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
    if (visit) return visiting(at, visit);
    return random() < GROOM_CHANCE ? groom(at) : sit(at, SHORTEST_SIT + Math.floor(random() * (LONGEST_SIT - SHORTEST_SIT + 1)));
  }
  if (cells === 0) return kind === "sit" ? roam : sit(at);
  const by = kind === "visit" ? visit : roam.by;
  const trips = OWN_VISITS.filter((v) => ![null, at].includes(spotOf(v, cells)));
  if (random() < VISIT_CHANCE && trips.length) {
    const trip = trips[Math.floor(random() * trips.length)];
    return goTo(at, trip, spotOf(trip, cells), by);
  }
  // Every other spot in reach is as likely.
  const low = Math.max(0, at - LONGEST_RUN);
  const pick = low + Math.floor(random() * (Math.min(cells, at + LONGEST_RUN) - low));
  const to = pick < at ? pick : pick + 1;
  return run(at, to, by);
}

// A run stopped `ms` after it began sits at the spot nearest where it is drawn; nothing sits outside the yard.
// Stopped beside a Visit's thing, on the Visit, at either end of a run or where it sat, it stays beside it unless a resize moved the thing.
export function settleRoam(roam, ms, cells) {
  const way = roam.at - roam.from;
  const ticks = Math.round(ms / ROAM_TICK_MS);
  const gone = Math.min(Math.max(ticks, 0), Math.abs(way));
  const at = Math.min(roam.from + Math.sign(way) * gone, cells);
  // A step on one spot still takes a tick.
  const arrived = roam.kind !== "run" || ticks >= Math.max(1, Math.abs(way));
  const near = roam.kind === "sit" ? roam.by : arrived ? roam.visit : gone === 0 ? roam.by : undefined;
  const by = near && spotOf(near, cells) === at ? near : undefined;
  return roam.kind === "sit" && at === roam.at && by === roam.by ? roam : sit(at, 1, by);
}

export const dropRoam = (at, cells) => sit(Math.min(Math.max(at, 0), cells));

const reaches = (visit) => visit !== undefined && VISITS[visit].spotOffset !== 0;

export function sendRoam(roam, visit, ms, cells) {
  const stop = settleRoam(roam, ms, cells);
  const to = spotOf(visit, cells);
  if (to === null) return stop;
  // Into a bowl or out of one is a step even on the same spot; onto a bed beside it is not.
  if (stop.at === to && stop.by !== visit && (reaches(visit) || reaches(stop.by))) return { ...run(to, to, stop.by), visit };
  return goTo(stop.at, visit, to, stop.by);
}

const placeAfterReload = (roam, asleep, bed) => {
  if (roam !== ROAM_START || bed === null) return roam;
  return asleep ? goTo(bed, "sleep", bed) : sit(0);
};

export function guideRoam(roam, { cells, ms, asleep, canMove, moodRoams }) {
  const bed = spotOf("sleep", cells);
  roam = placeAfterReload(roam, asleep, bed);
  const { kind, visit } = roam;
  const place = kind === "sit" ? roam.by : visit;
  const fitsYard = roam.at <= cells && (!place || spotOf(place, cells) === roam.at);
  const goesOn = asleep ? visit === "sleep" : visit !== "sleep" && (moodRoams || startedByPerson(visit));
  if (fitsYard && asleep && kind === "visit" && visit === "sleep") return { roam, roams: false };
  if (fitsYard && canMove && goesOn) return { roam, roams: true };
  if (asleep && bed !== null) {
    const next = sendRoam(roam, "sleep", ms, cells);
    if (canMove || next.kind === "visit") return { roam: next, roams: next.kind === "run" };
  }
  return { roam: settleRoam(roam, ms, cells), roams: canMove && moodRoams };
}
