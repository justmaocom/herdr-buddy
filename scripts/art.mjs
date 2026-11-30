import { mkdirSync, writeFileSync } from "node:fs";

const PALETTE = { "#": "#2b2130", w: "#fbf1e1", t: "#e9c9a0", p: "#f4a7b9", n: "#e5788f", b: "#f7c4c8" };
// The host rasterizes an SVG near its intrinsic size, so a 20×20 Pose is 320 px (spec §3).
const SCALE = 16;

const POSES = {
  idle: `
....................
...##..........##...
...#w#........#w#...
...#wp#......#pw#...
...#wpp######ppw#...
..#wwwwtwttwtwwww#..
..#wwwwwwttwwwwww#..
..#ww##wwwwww##ww#..
..#ww##wwwwww##ww#..
..#wbbwwwnnwwwbbw#..
..#wwwwww##wwwwww#..
...#wwww#ww#wwww#...
....###wwwwww###....
.....#wwwwwwww#.....
....#wwwwwwwwww#..#.
...#twwwwwwwwwwt##t#
...#ttw#wwww#wtt#t#.
...#ttw#wttw#wtt#w#.
...#ttw#w##w#wttww#.
....##############..
`,
  happy: `
....................
...##..........##...
...#w#........#w#...
...#wp#......#pw#...
...#wpp######ppw#...
..#wwwwtwttwtwwww#..
..#wwwwwwttwwwwww#..
..#ww##wwwwww##ww#..
..#w#ww#wwww#ww#w#..
..#wbbwwwnnwwwbbw#..
..#wwwww####wwwww#..
...#wwww#nn#wwww#...
....###ww##ww###....
.....#wwwwwwww#.....
....#wwwwwwwwww#..#.
...#twwwwwwwwwwt##t#
...#ttw#wwww#wtt#t#.
...#ttw#wttw#wtt#w#.
...#ttw#w##w#wttww#.
....##############..
`,
  sleep: `
....................
...##..........##...
...#w#........#w#...
...#wp#......#pw#...
...#wpp######ppw#...
..#wwwwtwttwtwwww#..
..#wwwwwwttwwwwww#..
..#wwwwwwwwwwwwww#..
..#w###wwwwww###w#..
..#wbbwwwnnwwwbbw#..
..#wwwwww##wwwwww#..
...#wwww#ww#wwww#...
....###wwwwww###....
.....#wwwwwwww#.....
....#wwwwwwwwww#..#.
...#twwwwwwwwwwt##t#
...#ttw#wwww#wtt#t#.
...#ttw#wttw#wtt#w#.
...#ttw#w##w#wttww#.
....##############..
`,
  sad: `
....................
....................
...##..........##...
...#w#........#w#...
...#wp#......#pw#...
...#wpp######ppw#...
..#wwwwtwttwtwwww#..
..#wwwwwwttwwwwww#..
..#wwww#wwww#wwww#..
..#ww##wwwwww##ww#..
..#ww##wwnnww##ww#..
..#wwwwwwwwwwwwww#..
...#wwww####wwww#...
....###w#ww#w###....
....#wwwwwwwwww#....
...#twwwwwwwwwwt#...
...#ttw#wwww#wtt#...
...#ttw#wttw#wtt###.
...#ttw#w##w#wtt#tt#
....###############.
`,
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

function parse(name, grid, size, chars) {
  const rows = grid.trim().split("\n").map((r) => r.trim());
  if (rows.length !== size) throw new Error(`${name}: ${rows.length} rows, want ${size}`);
  rows.forEach((row, y) => {
    if (row.length !== size) throw new Error(`${name}: row ${y} is ${row.length} wide, want ${size}`);
    for (const c of row) if (!chars.includes(c)) throw new Error(`${name}: unknown character "${c}" in row ${y}`);
  });
  return rows;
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

const svg = (size, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size * SCALE}" height="${size * SCALE}" shape-rendering="crispEdges">\n${body}</svg>\n`;

function pose(name, grid) {
  const rows = parse(name, grid, 20, `.${Object.keys(PALETTE).join("")}`);
  let body = "";
  for (const [ch, fill] of Object.entries(PALETTE)) {
    const r = runsOf(rows, ch);
    if (r) body += `<g fill="${fill}">${r}</g>\n`;
  }
  return svg(20, body);
}

// The host's svg() tints a Badge only when the SVG sets no fill of its own.
const badge = (name, grid) => svg(9, `${runsOf(parse(name, grid, 9, ".#"), "#")}\n`);

export function render() {
  const files = {};
  for (const [name, grid] of Object.entries(POSES)) files[`${name}.svg`] = pose(name, grid);
  for (const [name, grid] of Object.entries(BADGES)) files[`badge/${name}.svg`] = badge(name, grid);
  return files;
}

if (import.meta.main) {
  const assets = new URL("../mods/herdr-buddy/assets/", import.meta.url);
  mkdirSync(new URL("badge/", assets), { recursive: true });
  for (const [path, text] of Object.entries(render())) writeFileSync(new URL(path, assets), text);
}
