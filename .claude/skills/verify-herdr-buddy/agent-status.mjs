#!/usr/bin/env node
// Drives every Agent status through a throwaway space and crops the panel at each step.
// Usage: agent-status.mjs <run dir> <tmp shot dir> <panel id>
// It shows the throwaway space for about half a minute, then shows the person's space again and closes it.
import { execFileSync } from "node:child_process";
import { appendFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const [run, tmp, panelId] = process.argv.slice(2);
if (!run || !tmp || !panelId) {
  console.error("usage: agent-status.mjs <run dir> <tmp shot dir> <panel id>");
  process.exit(2);
}
const here = dirname(fileURLToPath(import.meta.url));
const sh = (cmd, ...args) => execFileSync(cmd, args, { encoding: "utf8" });
const json = (cmd, ...args) => JSON.parse(sh(cmd, ...args));
const app = (command, args) => {
  const out = json("herdr-app", "do", command, JSON.stringify(args));
  if (out.error) throw new Error(`${command}: ${JSON.stringify(out.error)}`);
  return out;
};
const wait = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const shownSpace = () => {
  const s = json("herdr-app", "ls").spaces.find((x) => x.active);
  return { name: s.name, terminals: s.tabs.flatMap((t) => t.terminals.map((x) => [t.name, x.terminal, x.status])) };
};
const log = [];
const shoot = (step, px = 240) => {
  app("layout.resize", { id: panelId, px });
  wait(800);
  const before = shownSpace();
  sh("herdr-app", "shot", join(tmp, `${step}.png`));
  const crop = JSON.parse(sh(join(here, "panel.mjs"), join(tmp, `${step}.png`), join(run, `agent-${step}.png`), String(px)));
  const after = shownSpace();
  // The person can switch spaces mid-run; a step shot elsewhere proves nothing.
  const valid = step === "back" || (before.name === "buddy-verify" && after.name === "buddy-verify");
  const entry = { step, px, valid, shown: before, after, pose: crop.pose };
  log.push(entry);
  console.log(JSON.stringify(entry));
};

const start = json("herdr-app", "status");
const startPx = json(join(here, "doctor.mjs")).panel.px;
const fifo = join(tmp, "agent-status.fifo");
rmSync(fifo, { force: true });
sh("mkfifo", fifo);
const report = (state) => {
  appendFileSync(fifo, `${state}\n`);
  wait(500);
};
const { space } = app("space.new", { name: "buddy-verify", folder: tmp, focus: false });
try {
  // The reporter sits in a tab nobody shows, so a done stays done until someone looks.
  const { tab: reporterTab } = app("tab.new", {
    space,
    name: "reporter",
    folder: tmp,
    // Statuses come through a FIFO: hc send waits while the reporter says it is working.
    argv: ["sh", "-c", `while :; do read s < '${fifo}' && printf '\\033]7501;state=%s\\007' "$s"; done`],
    focus: false,
  });
  app("space.select", { id: space });
  shoot("none");
  // While nobody shows the reporter, Herdr reads its idle after blocked as done. Only a look gives idle.
  for (const state of ["working", "blocked", "idle", "done"]) {
    report(state);
    shoot(state);
  }
  // Showing the reporter's tab is a look: the done turns idle and Celebrating ends.
  const firstTab = json("herdr-app", "ls").spaces.find((x) => x.id === space).tabs[0].id;
  app("tab.select", { id: reporterTab });
  wait(1500);
  app("tab.select", { id: firstTab });
  shoot("looked");
  report("working");
  shoot("working-200", 200);
  shoot("working-360", 360);
} finally {
  app("space.select", { id: start.space });
  app("tab.select", { id: start.tab });
  shoot("back", startPx);
  app("space.close", { id: space, confirmed: true });
  writeFileSync(join(run, "agent-status.json"), JSON.stringify(log, null, 2));
}
