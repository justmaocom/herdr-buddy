import { View, div, image, svg } from "gpui-kit";
import { Input, InputState, Progress, ProgressIndicator, ProgressTrack, h_flex, v_flex } from "gpui-base";
import { checking, closeOverlay, layout, props, run, settings, setShared, shared, spaces, theme, window } from "herdr";
import { CARE_VISITS, LOW_NEED, MINUTE_MS, POSE_GRID, ROAM_TICK_MS, VISITS } from "./lib/constants.js";
import { NEEDS, advanceTime, applyAction, deriveMood, setFreezeTime, tick } from "./lib/engine.js";
import { createInitialState, levelOf, normalizeState, validateName } from "./lib/model.js";
import { ROAM_START, dropRoam, furnish, guideRoam, sendRoam, stepRoam } from "./lib/roam.js";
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
const FOLLOW_MS = 50;
const FALL_MS = 140;
const DRAG_PX = 4;
// A Buddy eating or drinking reaches this many room art pixels past its spot's edge, so its mouth is at the bowl's near rim.
const REACH_ART_PX = 10;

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

const track = (t, key, value) =>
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
    );

const bar = (t, key, value, wide) =>
  wide
    ? h_flex()
        .w_full()
        .items_center()
        .gap(8)
        .child(div().w(92).flex_none().child(NEED_LABELS[key]))
        .child(div().flex_1().min_w(0).child(track(t, key, value)))
        .child(div().w(24).flex_none().child(h_flex().w_full().justify_end().child(value)))
    : v_flex()
        .w_full()
        .gap(4)
        .child(h_flex().w_full().justify_between().child(NEED_LABELS[key]).child(value))
        .child(track(t, key, value));

// The room's wall and floor are the theme's surface tinted warm, so they follow a light or a dark theme.
const WARM = "#f0b27a";
const WOOD = "#b0703c";
const tint = (base, color, share) =>
  `#${[1, 3, 5].map((i) => Math.round(parseInt(base.slice(i, i + 2), 16) * (1 - share) + parseInt(color.slice(i, i + 2), 16) * share).toString(16).padStart(2, "0")).join("")}`;
// Rows of the room's grid, which sits on the yard's bottom: the floor from row 26 down, under a baseboard on row 25, with a board seam on row 28.
const band = (px, row, rows, color) => div().absolute().left(0).w_full().bottom((POSE_GRID - row - rows) * px).h(rows * px).bg(color);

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
    this.grab = null;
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
    this.restartRoamTick(cx);
  }

  restartRoamTick(cx) {
    this.roamTick?.cancel();
    this.roamTick = cx.timer.every(ROAM_TICK_MS, (cx) => {
      if (!this.roams) return;
      const next = stepRoam(this.roam, this.cells, Math.random);
      if (next === this.roam) return;
      this.steer(next);
      cx.notify();
    });
  }

  steer(roam) {
    if (roam === this.roam) return;
    this.roam = roam;
    this.roamSince = Date.now();
  }

  act(action) {
    const now = Date.now();
    const result = applyAction(load(now), action, now);
    if (result.accepted) save(result.state);
    return result;
  }

  press(action, cx) {
    this.messageTask?.cancel();
    const result = this.act(action);
    const visit = result.accepted && CARE_VISITS[action];
    if (visit) {
      this.steer(sendRoam(this.roam, visit, Date.now() - this.roamSince, this.cells));
      this.restartRoamTick(cx);
    }
    this.message = messageFor(result);
    this.messageTask = this.message
      ? cx.timer.after(MESSAGE_MS, (cx) => {
          this.message = null;
          this.messageTask = null;
          cx.notify();
        })
      : null;
    cx.notify();
  }

  letGo(side, body, cx) {
    const { grab } = this;
    this.grab = null;
    if (grab?.kind !== "held") return;
    this.steer(dropRoam(Math.round((grab.left - (side - body) / 2) / side), this.cells));
    this.restartRoamTick(cx);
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

  render(cx) {
    const t = theme();
    const now = Date.now();
    const shown = advanceTime(load(now), now);
    const inSettings = this.screen !== "panel";
    const { width, height } = this.size;
    const wide = width > height;
    // The largest whole multiple of POSE_GRID that fits, so each art pixel covers whole screen pixels: the strip's whole height, or the column inside its padding.
    const side = Math.max(1, Math.floor((wide ? height : width - 2 * PAD) / POSE_GRID)) * POSE_GRID;
    const gear = div()
      .id("settings")
      .text_color(t.muted)
      .cursor_pointer()
      .on_click((_e, cx) => this.show(inSettings ? "panel" : "settings", cx))
      .child(SETTINGS_GLYPH);
    // With Agent sync off, agents are ignored entirely: spaces() is never read. Settings shows no Agent status.
    const agentStatus = !inSettings && shown.settings.agentSync ? (spaces().find((s) => s.active)?.status ?? "none") : null;
    const look = deriveMood(shown, this.message?.reaction ?? null, agentStatus);
    const next = guideRoam(this.roam, {
      cells: this.cells,
      ms: now - this.roamSince,
      asleep: shown.buddy.sleeping,
      canMove: !inSettings && wide && !shown.settings.reducedMotion && !!window()?.active,
      // Busy roams too: with coding agents at work most of the day, a Buddy that only roamed when Content would mostly sit.
      moodRoams: look.mood === "content" || look.mood === "busy",
    });
    const held = wide && this.grab?.kind === "held";
    this.roams = next.roams && !held;
    // A run render starts, such as the one to bed, counts its ticks from now so it ends as its tween does.
    const startsRun = next.roam !== this.roam && next.roam.kind === "run";
    this.steer(next.roam);
    if (startsRun) this.restartRoamTick(cx);
    const blocks = inSettings ? this.settingsBody(t, shown, wide) : this.panelBody(t, shown, wide, side, held, agentStatus, look);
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

  panelBody(t, shown, wide, side, held, agentStatus, { mood, pose, badge }) {
    const { buddy } = shown;
    const level = levelOf(buddy.xp);
    const still = shown.settings.reducedMotion;
    const { kind, at, from, visit, by } = this.roam;
    // In the yard the Buddy is drawn at about 2/3 of the room's scale, still a multiple of 32 px, so it is cat-sized beside the furniture.
    const body = wide ? Math.max(1, Math.round((side * 2) / 3 / POSE_GRID)) * POSE_GRID : side;
    const room = furnish(this.cells);
    // It stands on its spot's floor, centered, or by a Visit's thing: reaching past the spot's edge to a thing beside it,
    // and as far off its spot's middle as the thing stands, so it lines up with the thing's art.
    // A run already ends by its Visit's thing, and a sit stays by the thing it was at, so neither slides.
    const standing = (spot, place) => {
      const toward = place ? VISITS[place].spotOffset : 0;
      // A run may have set out from a thing that a resize has since moved out of the yard.
      const nudge = place ? (room.find(([name]) => name === VISITS[place].thing)?.[2] ?? 0) : 0;
      return spot * side + ((side - body) * (1 - toward)) / 2 + ((nudge - toward * REACH_ART_PX) * side) / POSE_GRID;
    };
    const spotLeft = standing(at, kind === "sit" ? by : visit);
    const drawn = held ? "held" : kind === "run" ? `walk-${spotLeft > standing(from, by) ? "right" : "left"}` : kind === "groom" ? "groom" : kind === "visit" ? VISITS[visit].pose : pose;
    const lift = wide && !held && kind === "visit" ? (VISITS[visit].liftArtPx * side) / POSE_GRID : 0;
    const scene = (name) => (name === "litter-box" && buddy.cleanliness <= LOW_NEED ? "litter-box-dirty" : name);
    const figure = div()
      .id("pose")
      .tooltip(ACTION_LABELS.pet)
      .accessibility_label(ACTION_LABELS.pet)
      // The .gif animates natively; Reduced motion shows the .svg still of its first frame.
      .child(image(`${ASSETS}/${drawn}.${still ? "svg" : "gif"}`).size(body).when(lift, (el) => el.relative().top(-lift)))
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
            // Flush with the strip's top, bottom and left edges, past the row's padding, and the wall fills any height above the room's grid.
            .ml(-PAD)
            .my(-PAD)
            .h(this.size.height)
            .border_r(1)
            .border_color(t.border)
            // Whole spots only, so the Buddy never stands half outside the yard.
            // shortcut: the width counts the 1 px divider, so a yard of exactly whole spots draws its last spot over it; subtract it if that shows.
            .on_size_change((size, cx) => {
              this.cells = Math.max(0, Math.floor(size.width / settings().zoom / side) - 1);
              cx.notify();
            })
            // Every pointer move in the window, terminals included, lands here, and a notify redraws the whole window.
            .on_window_mouse_move((e, cx) => {
              if (!this.grab) return;
              // A release outside the window sends no up event, only a later move with no left button.
              if (e.pressed_button !== "left") {
                this.letGo(side, body, cx);
                return;
              }
              const { zoom } = settings();
              const { kind, from } = this.grab;
              if (kind === "pressed" && Math.hypot(e.position.x - from.x, e.position.y - from.y) / zoom <= DRAG_PX) return;
              const left = Math.min(Math.max(e.local_position.x / zoom - body / 2, 0), (this.cells + 1) * side - body);
              if (left === this.grab.left) return;
              this.grab = { kind: "held", left };
              cx.notify();
            })
            .on_window_mouse_up("left", (_e, cx) => {
              const clicked = this.grab?.kind === "pressed";
              this.letGo(side, body, cx);
              if (clicked) this.press("pet", cx);
            })
            .bg(tint(t.surface, WARM, 0.12))
            .child(band(side / POSE_GRID, 25, 1, tint(t.surface, WOOD, 0.75)))
            .child(band(side / POSE_GRID, 26, 6, tint(t.surface, WOOD, 0.45)))
            .child(band(side / POSE_GRID, 28, 1, tint(t.surface, WOOD, 0.6)))
            // Drawn before the Buddy, so it passes in front.
            .children(room.map(([name, spot, nudge]) => image(`${ASSETS}/scene/${scene(name)}.svg`).size(side).absolute().bottom(0).left((spot + nudge / POSE_GRID) * side)))
            .child(
              figure
                .on_mouse_down("left", (e) => {
                  this.grab = { kind: "pressed", from: e.position };
                })
                .when(held, (el) => el.cursor_grabbing())
                .when(!held, (el) => el.cursor_grab())
                .absolute()
                .top(held ? 0 : this.size.height - body)
                .left(held ? this.grab.left : spotLeft)
                // A run covers one spot per tick, and a step on its own spot takes one.
                // The easing never changes: the host places a tween cut short by the new easing, so another one makes the Buddy jump.
                .when(!still, (el) =>
                  el
                    .transition("left", { duration: held ? FOLLOW_MS : kind === "run" ? Math.max(1, Math.abs(at - from)) * ROAM_TICK_MS : GLIDE_MS, easing: "linear" })
                    .transition("top", { duration: FALL_MS, easing: "ease-in" }),
                ),
            )
        : figure
            .relative()
            .flex_none()
            .cursor_pointer()
            .on_click((_e, cx) => this.press("pet", cx)),
      block(wide, 192)
        .gap(2)
        .when(!wide, (el) => el.items_center())
        .child(div().font_semibold().child(buddy.name))
        .child(div().text_color(t.muted).child(MOOD_LABELS[mood]))
        .child(div().text_color(t.muted).child(xpText(level, buddy.xp)))
        .child(
          div()
            .min_h(LINE)
            .line_height(LINE)
            .when(!wide, (el) => el.text_center())
            .child(this.message?.text ?? ""),
        ),
      block(wide, 240)
        .gap(wide ? 4 : 8)
        .children(NEEDS.map((key) => bar(t, key, Math.round(buddy[key]), wide))),
      block(wide, 272)
        .gap(12)
        .when(!wide, (el) => el.items_center())
        .child(
          h_flex()
            .w_full()
            .flex_wrap()
            .when(!wide, (el) => el.justify_center())
            .gap(8)
            .children(["feed", "water", "play", "clean"].map((action) => button(t, action, ACTION_LABELS[action], (_e, cx) => this.press(action, cx)))),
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
