import { mkdirSync, writeFileSync } from "node:fs";
import { POSE_GRID } from "../mods/herdr-buddy/lib/constants.js";

const PALETTE = {
  o: "#2b2130", w: "#fbf1e1", s: "#ecd6bb", t: "#e9c9a0", d: "#c98f5e",
  p: "#f4a7b9", n: "#e5788f", h: "#ffffff", y: "#e8a317", c: "#5b9bd5",
};
// The host rasterizes an image near its intrinsic size, so a Pose is 320 px to stay crisp when drawn large (spec §3).
const POSE_PX = 320;
const BADGE_SCALE = 16;
// In a part, this character leaves the pixel under it as the frame had it.
const KEEP = "_";

const BREATH = { rows: [0, 21], dy: 1 };
const DOZE = { rows: [15, 21], dy: 1 };
const SIGH = { rows: [0, 22], dy: 1 };
const HOP = (dy) => ({ rows: [0, POSE_GRID - 1], dy });
const Z_SMALL = `
cc_
_c_
_cc
`;
const Z_BIG = `
cccc
__c_
_c__
cccc
`;
const TAIL = {
  tailUp: { x: 26, y: 17, rows: `
_.....
...oo.
..oddo
..otto
..otto
` },
  tailDip: { x: 26, y: 17, rows: `
_.....
......
...oo.
..oddo
..otto
` },
  tailIn: { x: 26, y: 17, rows: `
_oo...
oddo..
otto..
.otto.
..otto
` },
};

// The Buddy sitting, facing the viewer: idle, and groom from the same spot.
const SITTING = `
................................
................................
................................
....oo..................oo......
...owwo................owwo.....
...owpwo..............owpwo.....
...owppwo..oooooooo..owppwo.....
..owpppwwootdtddtdtoowwpppwo....
..owppwwwwwtdtddtdtwwwwwppwo....
..owwwwwwwwwwtddtwwwwwwwwwwo....
..owwwwwwwwwwwttwwwwwwwwwwwo....
..owwwwwwoowwwwwwwwoowwwwwwo....
..owwwwwohoowwwwwwohoowwwwwo....
..owwwwwoooowwwwwwoooowwwwwo....
..owwwwwoohowwwwwwoohowwwwwo....
.owwwwwwwoowwwnnwwwoowwwwwwwo...
..owwppwwwwwowoowowwwwwppwwo....
...owwwwwwwwwowwowwwwwwwwwo.....
....oowwwwwwwwwwwwwwwwwwoo..oo..
......ooowwwwwwwwwwwwooo...oddo.
......oswwwwwwwwwwwwwwso...otto.
.....osswwwwwwwwwwwwwwsso...otto
.....osswwwwwwwwwwwwwwsso...otto
.....otswwwwwwwwwwwwwwsso...odto
....ottswwwwwwwwwwwwwwssso..otto
....ottsowwwwwwwwwwwwossso..odto
....ottsowwwwwwwwwwwwossso.otto.
....ottsowwwwwwwwwwwwossso.odo..
....ottsowwwwwsswwwwwossso.oto..
....ottsowwwwwsswwwwwosssootto..
....otssowwswwoowwswwosssotto...
.....oooooooooooooooooooooo.....
`;

// A Pose: a base grid, parts that redraw one rectangle of it, and the frames to show in order.
// A frame is the base with its parts drawn in order, then its rows [from, to] moved by dy (vacated rows go transparent).
// still: false gives the Pose no .svg (the panel shows it only in motion); mirror also writes the frames flipped, under that name.
const POSES = {
  idle: {
    base: SITTING,
    parts: {
      ...TAIL,
      blink: { x: 8, y: 11, rows: `
wwww______wwww
wwww______wwww
wwww______wwww
oooo______oooo
wwww______wwww
` },
      // Looks left, toward the work beside the panel.
      look: { x: 7, y: 11, rows: `
wooww_____wooww
ohoow_____ohoow
oooow_____oooow
oohow_____oohow
wooww_____wooww
` },
      ear: { x: 21, y: 3, rows: `
.......
....oo.
...owwo
..owpwo
oowppwo
` },
    },
    timeline: [
      { ms: 500 },
      { parts: ["tailUp"], ms: 200 },
      { parts: ["tailDip"], ms: 400 },
      { parts: ["tailUp"], ms: 300 },
      { shift: BREATH, ms: 800 },
      { parts: ["blink"], shift: BREATH, ms: 90 },
      { shift: BREATH, ms: 510 },
      { ms: 600 },
      { parts: ["look"], ms: 800 },
      { parts: ["look"], shift: BREATH, ms: 400 },
      { parts: ["blink"], shift: BREATH, ms: 90 },
      { shift: BREATH, ms: 310 },
      { parts: ["ear"], shift: BREATH, ms: 120 },
      { shift: BREATH, ms: 480 },
      { parts: ["tailIn"], ms: 300 },
      { ms: 200 },
      { parts: ["tailUp"], ms: 300 },
      { ms: 600 },
      { shift: BREATH, ms: 400 },
      { parts: ["blink"], shift: BREATH, ms: 80 },
      { shift: BREATH, ms: 120 },
      { parts: ["blink"], shift: BREATH, ms: 80 },
      { shift: BREATH, ms: 720 },
    ],
  },
  happy: {
    base: `
................................
................................
.y..............................
yhy.oo..................oo......
.y.owwo................owwo.....
...owpwo..............owpwo.....
...owppwo..oooooooo..owppwo.....
..owpppwwootdtddtdtoowwpppwo....
..owppwwwwwtdtddtdtwwwwwppwo....
..owwwwwwwwwwtddtwwwwwwwwwwo..y.
..owwwwwwwwwwwttwwwwwwwwwwwo....
..owwwwwwwwwwwwwwwwwwwwwwwwo....
..owwwwwwoowwwwwwwwoowwwwwwo....
..owwwwwowwowwwwwwowwowwwwwo....
..owwwwwwwwwwwwwwwwwwwwwwwwo....
.owwwwwwwwwwwwnnwwwwwwwwwwwwo...
..owpppwwwwwowoowowwwwwpppwo....
...owwwwwwwwwonnowwwwwwwwwo.....
....oowwwwwwwwoowwwwwwwwoo..oo..
......ooowwwwwwwwwwwwooo...oddo.
......oswwwwwwwwwwwwwwso...otto.
.....osswwwwwwwwwwwwwwsso...otto
.....osswwwwwwwwwwwwwwsso...otto
.....otswwwwwwwwwwwwwwsso...odto
....ottswwwwwwwwwwwwwwssso..otto
....ottsowwwwwwwwwwwwossso..odto
....ottsowwwwwwwwwwwwossso.otto.
....ottsowwwwwwwwwwwwossso.odo..
....ottsowwwwwsswwwwwossso.oto..
....ottsowwwwwsswwwwwosssootto..
....otssowwswwoowwswwosssotto...
.....oooooooooooooooooooooo.....
`,
    parts: {
      ...TAIL,
      sparkDot: { x: 0, y: 2, rows: `
...
.y.
...
` },
      sparkOff: { x: 0, y: 2, rows: `
...
...
...
` },
      sparkRight: { x: 29, y: 8, rows: `
.y.
yhy
.y.
` },
      sparkTop: { x: 13, y: 2, rows: `
.y.
yhy
.y.
` },
    },
    timeline: [
      { ms: 80 },
      { shift: BREATH, ms: 80 },
      { parts: ["tailUp"], shift: HOP(-1), ms: 60 },
      { parts: ["tailIn", "sparkDot", "sparkRight"], shift: HOP(-2), ms: 160 },
      { parts: ["tailUp", "sparkDot", "sparkRight"], shift: HOP(-1), ms: 60 },
      { parts: ["sparkDot", "sparkRight"], shift: BREATH, ms: 100 },
      { parts: ["tailIn", "sparkOff", "sparkRight", "sparkTop"], ms: 120 },
      { parts: ["tailUp", "sparkOff", "sparkTop"], ms: 120 },
      { parts: ["tailIn", "sparkDot"], ms: 120 },
      { parts: ["tailUp", "sparkDot", "sparkRight"], ms: 120 },
      { parts: ["tailIn", "sparkOff", "sparkRight"], ms: 120 },
      { parts: ["tailUp", "sparkTop"], ms: 120 },
      { parts: ["tailIn"], ms: 140 },
    ],
  },
  sleep: {
    base: `
................................
................................
................................
................................
................................
................................
................................
................................
................................
................................
................................
................................
................................
................................
................................
....oo..........oo..............
...owwo........owwo.............
...owpwo......owpwo..ooooo......
..owppwoooooooowppwooottdtoo....
..owpwwtdtddtdtwwpwotdttdttwwo..
..owwwwwwtddtwwwwwwottdttdtwwwo.
..owwwwwwwwwwwwwwwwowwtdttwwwwso
..owwwwwwwwwwwwwwwwowwtdttwwwwso
..owowwowwwwwwowwowowwwttwwwwwso
..owwoowwwwwwwwoowwowwwwwwwwwwso
.owppwwwwwnnwwwwwppowwwwwwwwwsso
..owwwwwowoowowwwwwowwwwwwwwwsso
...owwwwwowwowwwwwowwwwwwwwwssso
....oowwwwwwwwwwooooooooooooosso
...owwwwoowwwwoodttdttdttdttttso
...owswsoowswsootdttdttdttdttoo.
....oooooooooooooooooooooooooo..
`,
    parts: {
      zA1: { x: 19, y: 11, rows: Z_SMALL },
      zA2: { x: 21, y: 7, rows: Z_SMALL },
      zA3: { x: 24, y: 2, rows: Z_BIG },
      zB1: { x: 17, y: 11, rows: Z_SMALL },
      zB2: { x: 19, y: 7, rows: Z_SMALL },
      zB3: { x: 22, y: 2, rows: Z_BIG },
      ear: { x: 2, y: 15, rows: `
......
.oo...
owwo..
owpwoo
` },
    },
    timeline: [
      { parts: ["zA1", "zB3"], ms: 310 },
      { parts: ["zA1", "zB3"], shift: DOZE, ms: 320 },
      { parts: ["zA2"], shift: DOZE, ms: 620 },
      { parts: ["zB1", "zA3"], shift: DOZE, ms: 310 },
      { parts: ["zB1", "zA3"], ms: 320 },
      { parts: ["zB2"], ms: 620 },
      { parts: ["zA1", "zB3"], ms: 310 },
      { parts: ["zA1", "zB3"], shift: DOZE, ms: 320 },
      { parts: ["zA2"], shift: DOZE, ms: 170 },
      { parts: ["zA2", "ear"], shift: DOZE, ms: 120 },
      { parts: ["zA2"], shift: DOZE, ms: 330 },
      { parts: ["zB1", "zA3"], shift: DOZE, ms: 310 },
      { parts: ["zB1", "zA3"], ms: 320 },
      { parts: ["zB2"], ms: 620 },
    ],
  },
  sad: {
    base: `
................................
................................
................................
................................
................................
................................
.oo........................oo...
.owoo....................oowo...
.oppwoo....oooooooo....oowppo...
.opppwwooootdtddtdtoooowwpppo...
..owpwwwwwwtdtddtdtwwwwwwpwo....
..owwwwwwwoowtddtwoowwwwwwwo....
..owwwwwwowwwwttwwwwowwwwwwo....
..owwwwwwwwwwwwwwwwwwwwwwwwo....
..owwwwwwoowwwwwwwwoowwwwwwo....
..owwwwwohoowwwwwwohoowwwwwo....
..owwwwwoooowwwwwwoooowwwwwo....
.owwwwwwooohwwnnwwhooowwwwwwo...
..owwppcwoowwwwwwwwoowwppwwo....
...owwwwwwwwwwoowwwwwwwwwwo.....
....oowwwwwwwowwowwwwwwwoo......
......ooowwwwwwwwwwwwooo........
.....osswwwwwwwwwwwwwwsso.......
.....osswwwwwwwwwwwwwwsso.......
....ottwwwwwwwwwwwwwwwwsso......
....ottsowwwwwwwwwwwwossso......
....ottsowwwwwwwwwwwwossso......
....ottsowwwwwwwwwwwwossso......
....ottsowwwwwsswwwwwosssooo....
....ottsowwwwwsswwwwwosssttdoooo
....osssowwswwoowwswwossottdttdo
.....oooooooooooooooooooooooooo.
`,
    parts: {
      tearWell: { x: 7, y: 18, rows: `
c
c
w
` },
      tearFall: { x: 7, y: 18, rows: `
w
c
c
` },
      tearLow: { x: 7, y: 18, rows: `
w
w
c
` },
      dry: { x: 7, y: 18, rows: `
w
` },
      halfLid: { x: 8, y: 14, rows: `
wwww______wwww
oooo______oooo
` },
      shut: { x: 8, y: 14, rows: `
wwww______wwww
wwww______wwww
wwww______wwww
oooo______oooo
wwww______wwww
` },
    },
    timeline: [
      { ms: 1000 },
      { parts: ["tearWell"], ms: 700 },
      { parts: ["tearFall"], ms: 120 },
      { parts: ["tearLow"], ms: 120 },
      { parts: ["dry"], ms: 460 },
      { parts: ["dry"], shift: SIGH, ms: 1400 },
      { parts: ["dry"], ms: 700 },
      { parts: ["dry", "halfLid"], ms: 160 },
      { parts: ["dry", "shut"], ms: 360 },
      { parts: ["dry", "halfLid"], ms: 160 },
      { parts: ["dry"], ms: 820 },
    ],
  },
  // A gallop seen from the side. The panel slides the square 32 px a second; a planted paw steps 3 px back a frame to match.
  "walk-right": {
    still: false,
    mirror: "walk-left",
    base: `
................................
................................
................................
................................
................................
................................
................................
.............oo..........oo.....
............owwo........owwo....
............owpwo......owpwo....
...........owppwoooooooowppwo...
...oo......owpwwtdtddtdtwwpwo...
..oddo.....owwwwwwtddtwwwwwwo...
.otto......owwwwoowttwwwoowwo...
.odto......owwwohoowwwwohoowo...
.otto......owwwoooowwwwoooowo...
..otto.....owwwoohowwwwoohowo...
..odto....owwwwwoowwnnwwoowwwo..
...ottooooowppwwwowoowowwppo....
...ottdttdttowwwwwwowwowwwwo....
...owtdttdtwwwwwwwwwwwwwoo......
...owwtdttdtwwwwwwwwwwooo.......
...owwwwtdtwwwwwwwwwwwo.........
...oswwwwwwwwwwwwwwwwwo.........
...oswwwwwwwwwwwwwwwwwo.........
....osswwwwwwwwwwwwwwo..........
.....oooooooooooooooo...........
................................
................................
................................
................................
................................
`,
    parts: {
      // The legs, one part per phase: front paws land, then hind paws, then all four leave the ground.
      contact: { x: 0, y: 24, rows: `
...oswwwwwwwwwwwwwwwwwo.........
..oswwwwwwwwwwwwwwwwwo..........
.owwwoooooooooooowwwo...........
.owwo.........ossowwwo..........
..oo...........ossowwwo.........
................ossowwwo........
................ossowwwwo.......
.................ooooooo........
` },
      stance: { x: 0, y: 24, rows: `
...oswwwwwwwwwwwwwwwwwo.........
....osswwwwwwwwwwwwwwo..........
..ossowwwoooooooowwwo...........
..ossowwwo...ossowwwo...........
..ossowwwwo..ossowwwo...........
...ooooooo...ossowwwo...........
.............ossowwwwo..........
..............ooooooo...........
` },
      gather: { x: 0, y: 24, rows: `
...oswwwwwwwwwwwwwwwwwo.........
....osswwwwwwwwwwwwwwo..........
..ossowwwoooooooowwwo...........
...ossowwwo.ossowwwo............
....ossowwwossowwwo.............
.....ossowwwoowwwo..............
.....ossowwwwowwwwo.............
......oooooooooooo..............
` },
      push: { x: 0, y: 24, rows: `
...oswwwwwwwwwwwwwwwwwo.........
....osswwwwwwwwwwwwwwo..........
..ossowwwoooooooowwwo...........
..ossowwwo......owwwo...........
..ossowwwo.....owwwo............
..ossowwwo......ooo.............
..ossowwwwo.....................
...ooooooo......................
` },
      // The back flexes as the hind paws land under the belly.
      arch: { x: 6, y: 17, rows: `
_ooo
otdt
` },
      drive: { x: 0, y: 24, rows: `
...oswwwwwwwwwwwwwwwwwo.........
....osswwwwwwwwwwwwwwwoo........
...osowwwoooooooooooowwwo.......
...osowwwo..........owwwwo......
..osowwwo............oooo.......
.osowwwo........................
.osowwwwo.......................
..oooooo........................
` },
      flight: { x: 0, y: 24, rows: `
...oswwwwwwwwwwwwwwwwwo.........
..oosswwwwwwwwwwwwwwwwooo.......
.owwsoooooooooooooooowwwwo......
.owwo...............owwwwwo.....
..oo.................ooooo......
................................
................................
................................
` },
      // Ears and tail follow the body a frame late: up as it lands, back as it lifts.
      earsUp: { x: 12, y: 6, rows: `
.oo..........oo.
owwo........owwo
` },
      earsBack: { x: 12, y: 7, rows: `
oo..........oo..
` },
      tailHigh: { x: 1, y: 10, rows: `
..oo..
.oddo.
otto..
odto..
otto..
odto..
.otto.
.odto.
` },
      tailLow: { x: 1, y: 10, rows: `
......
......
..oo..
.oddo.
otto..
odto..
.otto.
.odto.
` },
      tailFwd: { x: 1, y: 10, rows: `
......
...oo.
..oddo
.otto.
odto..
otto..
.otto.
.odto.
` },
      tailBack: { x: 1, y: 10, rows: `
......
.oo...
oddo..
otto..
odto..
otto..
.otto.
.odto.
` },
    },
    timeline: [
      { parts: ["contact", "earsUp", "tailHigh"], ms: 90 },
      { parts: ["stance"], ms: 90 },
      { parts: ["gather", "arch", "tailFwd"], ms: 80 },
      { parts: ["push", "arch"], ms: 80 },
      { parts: ["drive", "earsBack", "tailLow"], shift: HOP(-1), ms: 80 },
      { parts: ["flight", "tailBack"], shift: HOP(-1), ms: 80 },
    ],
  },
  // Sits where idle sits, lifts a front paw to just under its nose, laps it with the head bobbing,
  // then wipes the curled paw down over an eye twice, and puts it back. The panel shows two loops.
  groom: {
    still: false,
    base: SITTING,
    parts: {
      lift: { x: 9, y: 28, rows: `
wwsww
ooooo
sssss
` },
      // Where the lifted leg stood: the white belly down to the floor, with no leg edge,
      // and the standing leg outlined on its own.
      belly: { x: 8, y: 25, rows: `
swwwwwws
swwwwwwo
swwwwwwo
sswwwwso
sswwwsso
ssssssso
` },
      pawChest: { x: 8, y: 19, rows: `
____ooooo_
___owswswo
___owwwwwo
__owwwsoo_
_owwwso___
_soooos___
` },
      // The paw covers the mouth, toes up, right under the nose.
      pawMouth: { x: 8, y: 16, rows: `
____ooooo_
___owswswo
___owwwwwo
___owwwwwo
__owwwsoo_
__owwwso__
_owwwso___
_soooos___
` },
      tongue: { x: 14, y: 17, rows: `
nn
nn
n_
` },
      // The back of the curled paw over the eye, then down the cheek; the elbow comes up to the chin.
      wipeHigh: { x: 6, y: 10, rows: `
_ooooo___
owwwwwo__
owwwwwo__
owswswo__
_owwwo___
_owwwso__
__owwwso_
__owwwso_
___owwwso
___owwwso
___owwwso
___soooos
` },
      wipeLow: { x: 7, y: 13, rows: `
_ooooo__
owwwwwo_
owwwwwo_
owswswo_
_owwwo__
__owwwso
__owwwso
__owwwso
__soooos
` },
      content: { x: 8, y: 11, rows: `
wwww______wwww
wwww______wwww
owwo______owwo
woow______woow
wwww______wwww
` },
    },
    // Starts and ends on the plain sit: the next run starts 4.0 to 4.26 s into the groom (seen in the app), so a sit covers 3.94 to 4.3 s.
    timeline: [
      { ms: 300 },
      { parts: ["lift"], ms: 100 },
      { parts: ["belly", "pawChest"], ms: 100 },
      { parts: ["belly", "pawMouth", "content"], ms: 100 },
      { parts: ["belly", "pawMouth", "content", "tongue"], shift: BREATH, ms: 120 },
      { parts: ["belly", "pawMouth", "content"], ms: 100 },
      { parts: ["belly", "pawMouth", "content", "tongue"], shift: BREATH, ms: 120 },
      { parts: ["belly", "pawMouth", "content"], ms: 100 },
      { parts: ["belly", "pawMouth", "content", "tongue"], shift: BREATH, ms: 120 },
      { parts: ["belly", "pawMouth", "content"], ms: 120 },
      { parts: ["belly", "content", "wipeHigh"], ms: 130 },
      { parts: ["belly", "content", "wipeLow"], shift: BREATH, ms: 110 },
      { parts: ["belly", "content", "wipeHigh"], ms: 110 },
      { parts: ["belly", "content", "wipeLow"], shift: BREATH, ms: 130 },
      { parts: ["belly", "pawChest"], ms: 100 },
      { parts: ["lift"], ms: 80 },
      { ms: 60 },
    ],
  },
};

const BADGES = {
  pet: `
.##...##.
####.####
#########
#########
.#######.
..#####..
...###...
....#....
.........
`,
  feed: `
.........
..###...#
.#####.##
#.#######
#########
.#####.##
..###...#
.........
.........
`,
  play: `
..###....
.##.##...
#.##.##..
##.##.#..
###.##.#.
.###.#...
..###....
.......#.
........#
`,
  sleep: `
#####....
...#.....
..#......
.#.......
#####....
.....####
.......#.
......#..
.....####
`,
  fullness: `
.........
..#.#.#..
.##.#.#.#
#.#####.#
#########
.##.#.#.#
..#.#.#..
.........
.........
`,
  energy: `
.........
.........
########.
#.#....##
#.#....##
#.#....##
########.
.........
.........
`,
  happiness: `
.##...##.
####.####
###.#####
####.####
.##.####.
..##.##..
...#.#...
....#....
.........
`,
  blocked: `
...####..
..##..##.
......##.
.....##..
....##...
....##...
.........
....##...
.........
`,
  done: `
.........
........#
.......##
......##.
#....##..
##..##...
.####....
..##.....
.........
`,
  working: `
....#....
.#.###.#.
..#####..
.##...##.
###...###
.##...##.
..#####..
.#.###.#.
....#....
`,
};

function parse(name, grid, chars, size) {
  const rows = grid.trim().split("\n").map((r) => r.trim());
  if (size && rows.length !== size) throw new Error(`${name}: ${rows.length} rows, want ${size}`);
  rows.forEach((row, y) => {
    if (row.length !== (size ?? rows[0].length)) throw new Error(`${name}: row ${y} is ${row.length} wide`);
    for (const c of row) if (!chars.includes(c)) throw new Error(`${name}: unknown character "${c}" in row ${y}`);
  });
  return rows;
}

function frames(name, { base, parts, timeline }) {
  const colors = `.${Object.keys(PALETTE).join("")}`;
  const grid = parse(name, base, colors, POSE_GRID);
  if (timeline.length > 24) throw new Error(`${name}: ${timeline.length} frames, the host decodes each one into a bitmap`);
  return timeline.map(({ ms, parts: names = [], shift }, i) => {
    if (ms < 60 || ms % 10) throw new Error(`${name} frame ${i}: ${ms} ms, want a multiple of 10 from 60`);
    const g = grid.map((row) => [...row]);
    for (const part of names) {
      if (!parts[part]) throw new Error(`${name} frame ${i}: no part "${part}"`);
      const { x, y, rows } = parts[part];
      parse(`${name}.${part}`, rows, colors + KEEP).forEach((row, dy) =>
        [...row].forEach((c, dx) => {
          if (x + dx >= POSE_GRID || y + dy >= POSE_GRID) throw new Error(`${name}.${part}: off the grid`);
          if (c !== KEEP) g[y + dy][x + dx] = c;
        }),
      );
    }
    if (shift) {
      const { rows: [from, to], dy } = shift;
      const moved = g.slice(from, to + 1);
      for (let y = from; y <= to; y++) g[y] = [...".".repeat(POSE_GRID)];
      moved.forEach((row, j) => {
        const y = from + j + dy;
        if (y >= 0 && y < POSE_GRID) g[y] = row;
        else if (row.some((c) => c !== ".")) throw new Error(`${name} frame ${i}: the shift pushes row ${from + j} off the grid`);
      });
    }
    return g.map((row) => row.join(""));
  });
}

function runsOf(rows, ch) {
  let out = "";
  rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      if (row[x] !== ch) { x++; continue; }
      let e = x;
      while (row[e] === ch) e++;
      out += `<rect x="${x}" y="${y}" width="${e - x}" height="1"/>`;
      x = e;
    }
  });
  return out;
}

const svg = (size, px, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${px}" height="${px}" shape-rendering="crispEdges">\n${body}</svg>\n`;

function still(rows) {
  let body = "";
  for (const [ch, fill] of Object.entries(PALETTE)) {
    const r = runsOf(rows, ch);
    if (r) body += `<g fill="${fill}">${r}</g>\n`;
  }
  return svg(POSE_GRID, POSE_PX, body);
}

// GIF variable-width LZW with a table reset when the 12-bit table fills.
function lzw(min, pixels) {
  const clear = 1 << min, out = [];
  let size = min + 1, next = clear + 2, table = new Map(), acc = 0, bits = 0;
  const emit = (code) => {
    acc |= code << bits;
    bits += size;
    for (; bits >= 8; bits -= 8, acc >>= 8) out.push(acc & 255);
  };
  emit(clear);
  let prefix = pixels[0];
  for (let i = 1; i < pixels.length; i++) {
    const key = (prefix << 8) | pixels[i], code = table.get(key);
    if (code !== undefined) { prefix = code; continue; }
    emit(prefix);
    if (next === 4096) {
      emit(clear);
      table = new Map();
      size = min + 1;
      next = clear + 2;
    } else {
      if (next === 1 << size) size++;
      table.set(key, next++);
    }
    prefix = pixels[i];
  }
  emit(prefix);
  emit(clear + 1);
  if (bits) out.push(acc & 255);
  return out;
}

const u16 = (n) => [n & 255, n >> 8];
const ascii = (s) => [...s].map((c) => c.charCodeAt(0));

// One global palette: index 0 transparent, then the Pose's colours, padded with repeats so no other colour appears.
// Every frame is whole and is cleared before the next (disposal 2).
function gif(grids, delays) {
  const used = Object.keys(PALETTE).filter((c) => grids.some((g) => g.some((row) => row.includes(c))));
  const bits = Math.max(2, Math.ceil(Math.log2(used.length + 1)));
  const index = Object.fromEntries(used.map((c, i) => [c, i + 1]));
  const table = Array.from({ length: 1 << bits }, (_, i) => (i ? PALETTE[used[Math.min(i, used.length) - 1]] : "#000000"));
  const out = [...ascii("GIF89a"), ...u16(POSE_PX), ...u16(POSE_PX), 0x80 | ((bits - 1) << 4) | (bits - 1), 0, 0];
  for (const hex of table) out.push(...[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)));
  out.push(0x21, 0xff, 11, ...ascii("NETSCAPE2.0"), 3, 1, 0, 0, 0);
  const scale = POSE_PX / POSE_GRID;
  grids.forEach((g, f) => {
    out.push(0x21, 0xf9, 4, (2 << 2) | 1, ...u16(delays[f] / 10), 0, 0);
    out.push(0x2c, 0, 0, 0, 0, ...u16(POSE_PX), ...u16(POSE_PX), 0, bits);
    const pixels = new Uint8Array(POSE_PX * POSE_PX);
    for (let i = 0; i < pixels.length; i++) {
      const c = g[Math.floor(i / POSE_PX / scale)][Math.floor((i % POSE_PX) / scale)];
      pixels[i] = c === "." ? 0 : index[c];
    }
    const data = lzw(bits, pixels);
    for (let p = 0; p < data.length; p += 255) out.push(Math.min(255, data.length - p), ...data.slice(p, p + 255));
    out.push(0);
  });
  out.push(0x3b);
  return Buffer.from(out);
}

// One entry per .gif file: a Pose, and its mirror image when it has one.
const ANIMATIONS = Object.entries(POSES).flatMap(([name, pose]) => {
  const own = { name, grids: frames(name, pose), delays: pose.timeline.map((f) => f.ms), still: pose.still ?? true };
  const flipped = { ...own, name: pose.mirror, grids: own.grids.map((g) => g.map((row) => [...row].reverse().join(""))) };
  return pose.mirror ? [own, flipped] : [own];
});

// Frame delays per .gif file in ms, for tests that decode the GIFs.
export const TIMELINES = Object.fromEntries(ANIMATIONS.map(({ name, delays }) => [name, delays]));

// The host's svg() tints a Badge only when the SVG sets no fill of its own.
const badge = (name, grid) => svg(9, 9 * BADGE_SCALE, `${runsOf(parse(name, grid, ".#", 9), "#")}\n`);

export function render() {
  const files = {};
  for (const { name, grids, delays, still: hasStill } of ANIMATIONS) {
    if (hasStill) files[`${name}.svg`] = still(grids[0]);
    files[`${name}.gif`] = gif(grids, delays);
  }
  for (const [name, grid] of Object.entries(BADGES)) files[`badge/${name}.svg`] = badge(name, grid);
  return files;
}

if (import.meta.main) {
  const assets = new URL("../mods/herdr-buddy/assets/", import.meta.url);
  mkdirSync(new URL("badge/", assets), { recursive: true });
  for (const [path, data] of Object.entries(render())) writeFileSync(new URL(path, assets), data);
}
