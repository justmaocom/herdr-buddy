import { View, div, image, svg } from "gpui-kit";
import { Input, InputState, Progress, ProgressIndicator, ProgressTrack, h_flex, v_flex } from "gpui-base";
import { checking, settings, setShared, shared, spaces, theme, window } from "herdr";
import { MINUTE_MS } from "./lib/constants.js";
import { NEEDS, advanceTime, applyAction, deriveMood, setFreezeTime, tick } from "./lib/engine.js";
import { createInitialState, levelOf, normalizeState, validateName } from "./lib/model.js";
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
const MESSAGE_LINE = "20px";
const MESSAGE_MS = 2000;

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

const bar = (t, key, value) =>
  v_flex()
    .w_full()
    .gap(4)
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

export default class Buddy extends View {
  init(_props, cx) {
    this.width = null;
    this.message = null;
    this.messageTask = null;
    this.screen = "panel";
    this.nameNote = null;
    if (checking()) return;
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
    return v_flex()
      .id("root")
      .size_full()
      .bg(t.surface)
      .overflow_y_scrollbar()
      // Sizes arrive in window px; zoom converts them to logical px.
      .on_size_change((size, cx) => {
        this.width = size.width / settings().zoom;
        cx.notify();
      })
      .child(
        v_flex()
          .p(PAD)
          .gap(12)
          .items_center()
          .text_size(13)
          .text_color(t.foreground)
          .child(
            h_flex()
              .w_full()
              .justify_between()
              .child(div().font_semibold().child(inSettings ? SETTINGS_TITLE : TITLE))
              .child(
                div()
                  .id("settings")
                  .text_color(t.muted)
                  .cursor_pointer()
                  .on_click((_e, cx) => this.show(inSettings ? "panel" : "settings", cx))
                  .child(SETTINGS_GLYPH),
              ),
          )
          .children(inSettings ? this.settingsBody(t, shown) : this.panelBody(t, shown)),
      );
  }

  panelBody(t, shown) {
    const { buddy } = shown;
    // With Agent sync off, agents are ignored entirely: spaces() is never read.
    const agentStatus = shown.settings.agentSync ? (spaces().find((s) => s.active)?.status ?? "none") : null;
    const { mood, pose, badge } = deriveMood(shown, this.message?.reaction ?? null, agentStatus);
    const level = levelOf(buddy.xp);
    const side = this.width == null ? 160 : Math.max(1, this.width - 2 * PAD);
    const care = ["pet", "feed", "play", buddy.sleeping ? "wake" : "sleep"];
    return [
      div()
        .id("pose")
        .relative()
        .flex_none()
        .cursor_pointer()
        .on_click((_e, cx) => this.press("pet", cx))
        .when(!shown.settings.reducedMotion, (el) =>
          el.loop("top", { from: 0, to: -2, period: buddy.sleeping ? 3200 : 1600 }),
        )
        .child(image(`${ASSETS}/${pose}.svg`).size(side))
        .when(badge, (el) =>
          el.child(svg(`${ASSETS}/badge/${badge}.svg`).size(BADGE).absolute().top(0).right(0).text_color(t.accent)),
        ),
      v_flex()
        .items_center()
        .gap(2)
        .child(div().font_semibold().child(buddy.name))
        .child(div().text_color(t.muted).child(MOOD_LABELS[mood]))
        .child(div().text_color(t.muted).child(levelText(level)))
        .child(div().min_h(MESSAGE_LINE).line_height(MESSAGE_LINE).text_center().child(this.message?.text ?? "")),
      v_flex()
        .w_full()
        .gap(8)
        .children(NEEDS.map((key) => bar(t, key, Math.round(buddy[key]))))
        .child(div().text_color(t.muted).child(xpText(level, buddy.xp))),
      h_flex()
        .w_full()
        .flex_wrap()
        .justify_center()
        .gap(8)
        .children(care.map((action) => button(t, action, ACTION_LABELS[action], (_e, cx) => this.press(action, cx)))),
      ...(agentStatus
        ? [div().id("agent-status").text_color(t.muted).text_center().child(AGENT_STATUS_LINES[agentStatus])]
        : []),
    ];
  }

  settingsBody(t, shown) {
    const armed = this.screen === "confirmReset";
    return [
      v_flex()
        .w_full()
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
        .child(div().min_h(MESSAGE_LINE).line_height(MESSAGE_LINE).child(this.nameNote ?? "")),
      ...Object.keys(SETTING_LABELS).map((key) =>
        h_flex()
          .w_full()
          .flex_wrap()
          .justify_between()
          .items_center()
          .gap(8)
          .child(SETTING_LABELS[key])
          .child(button(t, key, onOffText(shown.settings[key]), (_e, cx) => this.toggle(key, cx))),
      ),
      v_flex()
        .w_full()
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
