import { View, div, image, svg } from "gpui-kit";
import { Input, InputState, Progress, ProgressIndicator, ProgressTrack, h_flex, v_flex } from "gpui-base";
import { checking, closeOverlay, layout, props, run, settings, setShared, shared, spaces, theme, window } from "herdr";
import { MINUTE_MS, POSE_GRID, ROAM_TICK_MS } from "./lib/constants.js";
import { NEEDS, advanceTime, applyAction, deriveMood, setFreezeTime, tick } from "./lib/engine.js";
import { createInitialState, levelOf, normalizeState, validateName } from "./lib/model.js";
import { ROAM_START, settleRoam, stepRoam } from "./lib/roam.js";
import {
  ACTION_LABELS,
  AGENT_STATUS_LINES,
  CANCEL,
  CONFIRM_RESET,
  DISCARD_NAME,
  DISCARD_NAME_GLYPH,
  DONE,
  MOOD_LABELS,
  NAME_LABEL,
  NAME_REJECTIONS,
  NAME_SAVED,
  NEED_LABELS,
  REACTIONS,
  REJECTIONS,
  RESET,
  SAVE_NAME,
  SAVE_NAME_GLYPH,
  SETTINGS_GLYPH,
  SETTINGS_TITLE,
  SETTING_LABELS,
  TITLE,
  levelText,
  levelUpText,
  onOffText,
  resetPrompt,
  xpText,
} from "./lib/strings.js";

const PAD = 16;
const KEY = "herdr-buddy.state.v1";
const ASSETS = "mods/herdr-buddy/assets";
// svg() rasterizes at the drawn size, so a 9×9 Badge stays crisp only at multiples of 9.
const BADGE = 27;
// The ears fill the Pose's top corners, so the Badge hangs this far past its right edge, or as far as a tall panel's edge lets it.
const BADGE_OUT = 18;
// One line of 13 px text: the wide strip pins it so its blocks fit, and an empty message line keeps it.
const LINE = "20px";
const MESSAGE_MS = 2000;
// A Buddy stopped mid-run glides to its spot this fast instead of jumping.
const GLIDE_MS = 200;

// Equal as stored, whatever the key order: applyAction appends lastActionAt keys in click order.
const same = (a, b) =>
  a === b ||
  (typeof a === "object" && typeof b === "object" && a !== null && b !== null &&
    Object.keys(a).length === Object.keys(b).length &&
    Object.keys(a).every((k) => same(a[k], b[k])));

const load = (now) => normalizeState(shared(KEY), now);

// setShared re-renders every mod in the window, so skip a write that changes nothing.
const save = (state) => {
  if (!same(state, shared(KEY))) setShared(KEY, state);
};

// Every Buddy block in the shown layout.
const docks = (node) => (node?.content?.mod === "herdr-buddy" ? [node] : (node?.children ?? []).flatMap(docks));

const messageFor = ({ accepted, reason, reaction, leveledUp, state }) => {
  const { name, xp } = state.buddy;
  if (!accepted) return { text: REJECTIONS[reason.code](name, reason), reaction: null };
  if (!reaction) return null;
  return { text: leveledUp ? levelUpText(levelOf(xp)) : REACTIONS[reaction](name), reaction };
};

const button = (t, id, label, onClick) =>
  div()
    .id(id)
    .px(12)
    .py(6)
    .rounded(6)
    .bg(t.raised)
    .text_size(13)
    .text_color(t.foreground)
    .cursor_pointer()
    .hover((s) => s.bg(t.hover))
    .on_click(onClick)
    .child(label);

const iconButton = (t, id, glyph, text, onClick) =>
  button(t, id, glyph, onClick).px(8).tooltip(text).accessibility_label(text);

const bar = (t, key, value, wide) =>
  v_flex()
    .w_full()
    .gap(wide ? 2 : 4)
    .child(h_flex().w_full().justify_between().child(NEED_LABELS[key]).child(value))
    .child(
      Progress.new(key)
        .value(value)
        .w_full()
        .child(
          ProgressTrack.new()
            .w_full()
            .h(6)
            .rounded(3)
            .bg(t.raised)
            .child(ProgressIndicator.new().w(`${value}%`).h_full().rounded(3).bg(t.accent)),
        ),
    );

// The room behind the Buddy, one thing per spot, each at its share of the way along the yard, most wanted first:
// the window over the bowls mid-yard, the litter box at the left, the cat tree at the right, then the rest between.
const ROOM = [
  ["window-bowls", 1 / 2], ["litter-box", 0], ["cat-tree", 1], ["scratcher", 1 / 4], ["boxes", 3 / 4],
  ["plant", 1 / 8], ["bed", 3 / 8], ["lamp", 5 / 8], ["bookcase", 7 / 8],
];
// Spot 0 stays free when it can: the Buddy sits there after a reload and would hide what stands there.
// A short yard leaves out the later of two things that land on one spot.
const furnish = (cells) => {
  const first = cells > 2 ? 1 : 0;
  return ROOM.map(([name, share]) => [name, first + Math.round(share * (cells - first))]).filter(
    ([, spot], i, all) => all.findIndex(([, s]) => s === spot) === i,
  );
};

// The room's wall and floor are the theme's surface tinted warm, so they follow a light or a dark theme.
const WARM = "#f0b27a";
const WOOD = "#b0703c";
const tint = (base, color, share) =>
  `#${[1, 3, 5].map((i) => Math.round(parseInt(base.slice(i, i + 2), 16) * (1 - share) + parseInt(color.slice(i, i + 2), 16) * share).toString(16).padStart(2, "0")).join("")}`;
// Rows of the Pose's grid: the floor from row 26 to the bottom, under a baseboard on row 25, with a board seam on row 28.
const band = (px, row, rows, color) => div().absolute().left(0).w_full().top(row * px).h(rows * px).bg(color);

// A block fills the tall column; in the wide row it keeps a fixed width.
const block = (wide, width) => (wide ? v_flex().w(width).flex_none() : v_flex().w_full());

export default class Buddy extends View {
  init(_props, cx) {
    // Until the first size report, assume the shipped dock: a strip as tall as mod.json's size.
    this.size = { width: Infinity, height: 160 };
    this.message = null;
    this.messageTask = null;
    this.screen = "panel";
    this.nameNote = null;
    // Roaming is view-local: render decides whether it may, and settles it when not.
    this.roam = ROAM_START;
    this.roams = false;
    this.roamSince = 0;
    this.cells = 0;
    if (checking()) return;
    // The key runs mod.open, which starts a copy as an overlay even while the panel is hidden, where a mod command reaches no copy.
    // That copy hides or shows the panel and closes itself.
    const overlay = props()?.overlay;
    if (overlay) {
      for (const { id } of docks(layout())) run("layout.toggle", { id });
      closeOverlay(overlay);
      return;
    }
    this.nameInput = InputState.new();
    this.nameInput.on("submit", (_e, cx) => this.rename(cx));
    this.nameInput.on("change", (_e, cx) => {
      this.nameNote = null;
      cx.notify();
    });
    save(load(Date.now()));
    cx.timer.every(MINUTE_MS, () => {
      if (!window()?.visible) return;
      const now = Date.now();
      const next = tick(load(now), now);
      if (next) save(next);
    });
    cx.timer.every(ROAM_TICK_MS, (cx) => {
      if (!this.roams) return;
      const next = stepRoam(this.roam, this.cells, Math.random);
      if (next === this.roam) return;
      this.roam = next;
      this.roamSince = Date.now();
      cx.notify();
    });
  }

  act(action) {
    const now = Date.now();
    const result = applyAction(load(now), action, now);
    if (result.accepted) save(result.state);
    return result;
  }

  press(action, cx) {
    this.messageTask?.cancel();
    this.message = messageFor(this.act(action));
    this.messageTask = this.message
      ? cx.timer.after(MESSAGE_MS, (cx) => {
          this.message = null;
          this.messageTask = null;
          cx.notify();
        })
      : null;
    cx.notify();
  }

  // One field holds "panel", "settings" or "confirmReset", so leaving settings also disarms Reset.
  show(screen, cx) {
    if (this.screen === "panel") {
      this.nameInput.set_value(load(Date.now()).buddy.name);
      this.nameNote = null;
    }
    if (screen === "panel") this.nameInput.blur();
    this.screen = screen;
    cx.notify();
  }

  rename(cx) {
    const result = validateName(this.nameInput.value());
    if (result.ok) {
      const state = load(Date.now());
      save({ ...state, buddy: { ...state.buddy, name: result.name } });
      this.nameInput.blur();
    }
    this.nameNote = result.ok ? NAME_SAVED : NAME_REJECTIONS[result.reason];
    cx.notify();
  }

  cancelRename(cx) {
    this.nameInput.set_value(load(Date.now()).buddy.name);
    this.nameNote = null;
    this.nameInput.blur();
    cx.notify();
  }

  toggle(key, cx) {
    const now = Date.now();
    const state = load(now);
    const on = !state.settings[key];
    save(key === "freezeTime" ? setFreezeTime(state, on, now) : { ...state, settings: { ...state.settings, [key]: on } });
    cx.notify();
  }

  reset(cx) {
    const fresh = createInitialState(Date.now());
    save(fresh);
    this.nameInput.set_value(fresh.buddy.name);
    this.nameNote = null;
    this.show("settings", cx);
  }

  render() {
    const t = theme();
    const now = Date.now();
    const shown = advanceTime(load(now), now);
    const inSettings = this.screen !== "panel";
    const { width, height } = this.size;
    const wide = width > height;
    // The largest whole multiple of POSE_GRID that fits, so each art pixel covers whole screen pixels.
    const side = Math.max(1, Math.floor(((wide ? height : width) - 2 * PAD) / POSE_GRID)) * POSE_GRID;
    const gear = div()
      .id("settings")
      .text_color(t.muted)
      .cursor_pointer()
      .on_click((_e, cx) => this.show(inSettings ? "panel" : "settings", cx))
      .child(SETTINGS_GLYPH);
    // With Agent sync off, agents are ignored entirely: spaces() is never read. Settings shows no Agent status.
    const agentStatus = !inSettings && shown.settings.agentSync ? (spaces().find((s) => s.active)?.status ?? "none") : null;
    const look = deriveMood(shown, this.message?.reaction ?? null, agentStatus);
    // Decided once per render, and the roam tick follows it. Settings shows no Buddy, so it roams only on the panel.
    // Busy roams too: with coding agents at work most of the day, a Buddy that only roamed when Content would mostly sit.
    this.roams = !inSettings && wide && !shown.settings.reducedMotion && !!window()?.active && (look.mood === "content" || look.mood === "busy");
    // Whatever stopped it, or a yard that shrank under it, the Buddy sits at the spot nearest where it is drawn.
    if (!this.roams || this.roam.at > this.cells) this.roam = settleRoam(this.roam, now - this.roamSince, this.cells);
    const blocks = inSettings ? this.settingsBody(t, shown, wide) : this.panelBody(t, shown, wide, side, agentStatus, look);
    return v_flex()
      .id("root")
      .size_full()
      .bg(t.surface)
      .overflow_y_scrollbar()
      // Sizes arrive in window px; zoom converts them to logical px.
      .on_size_change((size, cx) => {
        const { zoom } = settings();
        this.size = { width: size.width / zoom, height: size.height / zoom };
        cx.notify();
      })
      .child(
        (wide
          ? h_flex()
              .items_start()
              .gap(24)
              .line_height(LINE)
              .child(h_flex().flex_1().min_w(0).flex_wrap().items_start().gap(24).children(blocks))
              .child(gear)
          : v_flex()
              .items_center()
              .gap(12)
              .child(
                h_flex()
                  .w_full()
                  .justify_between()
                  .child(div().font_semibold().child(inSettings ? SETTINGS_TITLE : TITLE))
                  .child(gear),
              )
              .children(blocks)
        )
          .p(PAD)
          .text_size(13)
          .text_color(t.foreground),
      );
  }

  panelBody(t, shown, wide, side, agentStatus, { mood, pose, badge }) {
    const { buddy } = shown;
    const level = levelOf(buddy.xp);
    const care = ["pet", "feed", "play", buddy.sleeping ? "wake" : "sleep"];
    const still = shown.settings.reducedMotion;
    const { kind, at, from } = this.roam;
    // Render settles a Buddy that may not roam, so only a roaming one runs or grooms.
    const drawn = kind === "run" ? `walk-${at > from ? "right" : "left"}` : kind === "groom" ? "groom" : pose;
    const figure = div()
      .id("pose")
      .cursor_pointer()
      .on_click((_e, cx) => this.press("pet", cx))
      // The .gif animates natively; Reduced motion shows the .svg still of its first frame.
      .child(image(`${ASSETS}/${drawn}.${still ? "svg" : "gif"}`).size(side))
      .when(badge, (el) =>
        el.child(svg(`${ASSETS}/badge/${badge}.svg`).size(BADGE).absolute().top(0).right(-Math.min(BADGE_OUT, (this.size.width - side) / 2)).text_color(t.accent)),
      );
    return [
      // The wide row's yard takes the width the other blocks leave, and the Buddy moves along it.
      wide
        ? div()
            .id("yard")
            .relative()
            .flex_1()
            .min_w(side)
            .h(side)
            // Whole Pose widths only, so the Buddy never stands half outside the yard.
            .on_size_change((size, cx) => {
              this.cells = Math.max(0, Math.floor(size.width / settings().zoom / side) - 1);
              cx.notify();
            })
            .bg(tint(t.surface, WARM, 0.12))
            .child(band(side / POSE_GRID, 25, 1, tint(t.surface, WOOD, 0.75)))
            .child(band(side / POSE_GRID, 26, 6, tint(t.surface, WOOD, 0.45)))
            .child(band(side / POSE_GRID, 28, 1, tint(t.surface, WOOD, 0.6)))
            // Drawn before the Buddy, so it passes in front.
            .children(furnish(this.cells).map(([name, spot]) => image(`${ASSETS}/scene/${name}.svg`).size(side).absolute().top(0).left(spot * side)))
            .child(
              figure
                .absolute()
                .top(0)
                .left(at * side)
                // A run covers one Pose width per tick, the speed the walk cycle is drawn for.
                // The easing never changes: the host places a tween cut short by the new easing, so another one makes the Buddy jump.
                .when(!still, (el) =>
                  el.transition("left", { duration: kind === "run" ? Math.abs(at - from) * ROAM_TICK_MS : GLIDE_MS, easing: "linear" }),
                ),
            )
        : figure.relative().flex_none(),
      block(wide, 192)
        .gap(2)
        .when(!wide, (el) => el.items_center())
        .child(div().font_semibold().child(buddy.name))
        .child(div().text_color(t.muted).child(MOOD_LABELS[mood]))
        .child(div().text_color(t.muted).child(levelText(level)))
        .child(
          div()
            .min_h(LINE)
            .line_height(LINE)
            .when(!wide, (el) => el.text_center())
            .child(this.message?.text ?? ""),
        ),
      // The wide strip has 128 px for three bars and the XP line, so it packs them tighter.
      block(wide, 240)
        .gap(wide ? 4 : 8)
        .children(NEEDS.map((key) => bar(t, key, Math.round(buddy[key]), wide)))
        .child(div().text_color(t.muted).child(xpText(level, buddy.xp))),
      block(wide, 256)
        .gap(12)
        .when(!wide, (el) => el.items_center())
        .child(
          h_flex()
            .w_full()
            .flex_wrap()
            .when(!wide, (el) => el.justify_center())
            .gap(8)
            .children(care.map((action) => button(t, action, ACTION_LABELS[action], (_e, cx) => this.press(action, cx)))),
        )
        .when(agentStatus, (el) =>
          el.child(
            div()
              .id("agent-status")
              .text_color(t.muted)
              .when(!wide, (el) => el.text_center())
              .child(AGENT_STATUS_LINES[agentStatus]),
          ),
        ),
    ];
  }

  settingsBody(t, shown, wide) {
    const armed = this.screen === "confirmReset";
    return [
      block(wide, 256)
        .gap(4)
        .child(div().text_color(t.muted).child(NAME_LABEL))
        .child(
          h_flex()
            .w_full()
            .gap(4)
            .items_center()
            .child(
              Input.new(this.nameInput)
                .flex_1()
                .min_w(0)
                .h(32)
                .px(8)
                .items_center()
                .rounded(6)
                .border(1)
                .border_color(t.border)
                .bg(t.background)
                .text_color(t.foreground),
            )
            .child(iconButton(t, "save-name", SAVE_NAME_GLYPH, SAVE_NAME, (_e, cx) => this.rename(cx)))
            .child(iconButton(t, "cancel-name", DISCARD_NAME_GLYPH, DISCARD_NAME, (_e, cx) => this.cancelRename(cx))),
        )
        .child(div().min_h(LINE).line_height(LINE).child(this.nameNote ?? "")),
      block(wide, 200)
        .gap(12)
        .children(
          Object.keys(SETTING_LABELS).map((key) =>
            h_flex()
              .w_full()
              .flex_wrap()
              .justify_between()
              .items_center()
              .gap(8)
              .child(SETTING_LABELS[key])
              .child(button(t, key, onOffText(shown.settings[key]), (_e, cx) => this.toggle(key, cx))),
          ),
        ),
      block(wide, 256)
        .items_start()
        .gap(8)
        .when(!armed, (el) => el.child(button(t, "reset", RESET, (_e, cx) => this.show("confirmReset", cx))))
        .when(armed, (el) =>
          el
            .child(div().child(resetPrompt(shown.buddy.name)))
            .child(
              h_flex()
                .flex_wrap()
                .gap(8)
                .child(button(t, "confirm-reset", CONFIRM_RESET, (_e, cx) => this.reset(cx)))
                .child(button(t, "cancel", CANCEL, (_e, cx) => this.show("settings", cx))),
            ),
        ),
      button(t, "done", DONE, (_e, cx) => this.show("panel", cx)),
    ];
  }
}
