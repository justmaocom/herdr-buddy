#!/usr/bin/env node
// Read-only: is the running Herdr window worth driving for herdr-buddy?
// Prints the facts as JSON (keep them: Cleanup restores `panel`) and exits 1 when any check fails.
import { readFileSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { homedir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const home = process.env.HERDR_APP_HOME || join(homedir(), ".config/herdr-app");
const repo = join(dirname(fileURLToPath(import.meta.url)), "../../..");
const run = (cmd, args) => execFileSync(cmd, args, { encoding: "utf8" }).trim();
const fail = [];

const version = run("herdr-app", ["--version"]);
let status = null;
try { status = JSON.parse(run("herdr-app", ["status"])); } catch { fail.push("herdr-app status does not answer: no window to drive"); }

let panel = null;
if (status) {
  if (status.layout !== "buddy-dev") fail.push(`shown layout is ${status.layout}, not buddy-dev`);
  if (status.zoom !== 1) fail.push(`zoom is ${status.zoom}; panel.mjs assumes 1 (run app.zoom_reset, then restore)`);
  if (status.errors?.length) fail.push(`window errors: ${JSON.stringify(status.errors)}`);
  if (status.overlays?.length) fail.push(`an overlay is open: ${JSON.stringify(status.overlays)}`);
  // The dock's block id is generated on first dock; the file holds it, .state holds later resize/hide.
  const file = JSON.parse(readFileSync(join(home, "layouts/buddy-dev.json"), "utf8"));
  const find = (n) => n?.content?.mod === "herdr-buddy" ? n : (n?.children ?? []).map(find).find(Boolean);
  const block = find(file);
  if (!block) fail.push("no herdr-buddy block in layouts/buddy-dev.json");
  else {
    // panel.mjs crops the window's bottom strip, so the Buddy must be that strip or the crop holds terminals.
    if (file.type !== "column" || file.children.at(-1) !== block) fail.push("the Buddy block is not the bottom strip: the last child of a root column");
    const statePath = join(home, "layouts/.state/buddy-dev.json");
    const node = existsSync(statePath) ? JSON.parse(readFileSync(statePath, "utf8")).nodes?.[block.id] ?? {} : {};
    panel = { id: block.id, px: node.size?.px ?? block.size?.px, hidden: node.hidden ?? block.hidden ?? false };
    if (panel.hidden) fail.push("the Buddy panel is hidden");
  }
}

// The installed copy must be this checkout, or every proof is about other code.
// Compare content only: lines starting "." are attribute-only (times), not drift.
const drift = run("rsync", ["-rlnic", "--delete", "--exclude", "jsconfig.json", "--exclude", "*.d.ts",
  join(repo, "mods/herdr-buddy/"), join(home, "mods/herdr-buddy/")]).split("\n").filter((l) => l && !l.startsWith(".")).join("\n");
if (drift) fail.push(`installed mod differs from this checkout (run the Launch rsync):\n${drift}`);

console.log(JSON.stringify({ version, layout: status?.layout, zoom: status?.zoom, panel, ok: !fail.length, fail }, null, 2));
process.exit(fail.length ? 1 : 0);
