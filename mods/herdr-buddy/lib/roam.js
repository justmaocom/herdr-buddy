import { CARE_VISITS, GROOM_CHANCE, GROOM_TICKS, LONGEST_RUN, LONGEST_SIT, ROAM_TICK_MS, SHORTEST_SIT, VISIT_CHANCE, VISITS } from "./constants.js";

// Where the Buddy is in the yard, in spots from the left edge, and what it does there.
//   at: the spot it is at, or is running to.   from: the spot a run started at.   steps: ticks left of this kind.
// The yard's spots are 0..cells, and a run takes one tick per spot.

const sit = (at, steps = 1) => ({ kind: "sit", at, from: at, steps });
const groom = (at) => ({ kind: "groom", at, from: at, steps: GROOM_TICKS });
const run = (from, to) => ({ kind: "run", at: to, from, steps: Math.abs(to - from) });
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

const goTo = (from, visit, to) => (from === to ? visiting(to, visit) : { ...run(from, to), visit });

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
    return random() < GROOM_CHANCE ? groom(at) : sit(at, SHORTEST_SIT + Math.floor(random() * (LONGEST_SIT - SHORTEST_SIT + 1)));
  }
  if (cells === 0) return kind === "sit" ? roam : sit(at);
  const trips = OWN_VISITS.filter((v) => ![null, at].includes(spotOf(v, cells)));
  if (random() < VISIT_CHANCE && trips.length) {
    const trip = trips[Math.floor(random() * trips.length)];
    return goTo(at, trip, spotOf(trip, cells));
  }
  // Every other spot in reach is as likely.
  const low = Math.max(0, at - LONGEST_RUN);
  const pick = low + Math.floor(random() * (Math.min(cells, at + LONGEST_RUN) - low));
  const to = pick < at ? pick : pick + 1;
  return run(at, to);
}

// A run stopped `ms` after it began sits at the spot nearest where it is drawn; nothing sits outside the yard.
export function settleRoam(roam, ms, cells) {
  const way = roam.at - roam.from;
  const gone = Math.min(Math.max(Math.round(ms / ROAM_TICK_MS), 0), Math.abs(way));
  const at = Math.min(roam.from + Math.sign(way) * gone, cells);
  return roam.kind === "sit" && at === roam.at ? roam : sit(at);
}

export const dropRoam = (at, cells) => sit(Math.min(Math.max(at, 0), cells));

export function sendRoam(roam, visit, ms, cells) {
  const stop = settleRoam(roam, ms, cells);
  const to = spotOf(visit, cells);
  return to === null ? stop : goTo(stop.at, visit, to);
}

const placeAfterReload = (roam, asleep, bed) => {
  if (roam !== ROAM_START || bed === null) return roam;
  return asleep ? goTo(bed, "sleep", bed) : sit(0);
};

export function guideRoam(roam, { cells, ms, asleep, canMove, moodRoams }) {
  const bed = spotOf("sleep", cells);
  roam = placeAfterReload(roam, asleep, bed);
  const { kind, visit } = roam;
  const fitsYard = roam.at <= cells && (!visit || spotOf(visit, cells) === roam.at);
  const goesOn = asleep ? visit === "sleep" : visit !== "sleep" && (moodRoams || startedByPerson(visit));
  if (fitsYard && asleep && kind === "visit" && visit === "sleep") return { roam, roams: false };
  if (fitsYard && canMove && goesOn) return { roam, roams: true };
  if (asleep && bed !== null) {
    const next = sendRoam(roam, "sleep", ms, cells);
    if (canMove || next.kind === "visit") return { roam: next, roams: next.kind === "run" };
  }
  return { roam: settleRoam(roam, ms, cells), roams: canMove && moodRoams };
}
