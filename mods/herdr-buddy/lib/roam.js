import { GROOM_CHANCE, GROOM_TICKS, LONGEST_RUN, LONGEST_SIT, ROAM_TICK_MS, SHORTEST_SIT } from "./constants.js";

// Where the Buddy is in the yard, in whole Pose widths from the left edge, and what it does there.
// { kind: "sit" | "run" | "groom", at, from, steps }
//   at: the spot it is at, or is running to.   from: the spot a run started at.   steps: ticks left of this kind.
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

// The countdown changes nothing a person sees, so it runs in place and the same object comes back:
// the caller re-renders only for a new one.
export function stepRoam(roam, cells, random) {
  const { kind, at } = roam;
  if (at > cells) return sit(cells);
  if (roam.steps > 1) {
    roam.steps -= 1;
    return roam;
  }
  if (kind === "run") {
    return random() < GROOM_CHANCE
      ? { kind: "groom", at, from: at, steps: GROOM_TICKS }
      : sit(at, SHORTEST_SIT + Math.floor(random() * (LONGEST_SIT - SHORTEST_SIT + 1)));
  }
  if (cells === 0) return kind === "sit" ? roam : sit(at);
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
