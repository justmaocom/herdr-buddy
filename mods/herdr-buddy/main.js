import { View, div, image, svg } from "gpui-kit";
import { Progress, ProgressIndicator, ProgressTrack, h_flex, v_flex } from "gpui-base";
import { checking, settings, setShared, shared, theme, window } from "herdr";
import { MINUTE_MS } from "./lib/constants.js";
import { NEEDS, advanceTime, applyAction, deriveMood, tick } from "./lib/engine.js";
import { levelOf, normalizeState } from "./lib/model.js";
import {
  ACTION_LABELS,
  MOOD_LABELS,
  NEED_LABELS,
  REACTIONS,
  REJECTIONS,
  SETTINGS_GLYPH,
  TITLE,
  levelText,
  levelUpText,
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
    if (checking()) return;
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

  render() {
    const t = theme();
    const now = Date.now();
    const shown = advanceTime(load(now), now);
    const { buddy } = shown;
    const { mood, pose, badge } = deriveMood(shown, this.message?.reaction ?? null, null);
    const level = levelOf(buddy.xp);
    const side = this.width == null ? 160 : Math.max(1, this.width - 2 * PAD);
    const care = ["pet", "feed", "play", buddy.sleeping ? "wake" : "sleep"];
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
              .child(div().font_semibold().child(TITLE))
              .child(div().text_color(t.muted).child(SETTINGS_GLYPH)),
          )
          .child(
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
          )
          .child(
            v_flex()
              .items_center()
              .gap(2)
              .child(div().font_semibold().child(buddy.name))
              .child(div().text_color(t.muted).child(MOOD_LABELS[mood]))
              .child(div().text_color(t.muted).child(levelText(level)))
              .child(div().min_h(MESSAGE_LINE).line_height(MESSAGE_LINE).text_center().child(this.message?.text ?? "")),
          )
          .child(
            v_flex()
              .w_full()
              .gap(8)
              .children(NEEDS.map((key) => bar(t, key, Math.round(buddy[key]))))
              .child(div().text_color(t.muted).child(xpText(level, buddy.xp))),
          )
          .child(
            h_flex()
              .w_full()
              .flex_wrap()
              .justify_center()
              .gap(8)
              .children(care.map((action) => button(t, action, ACTION_LABELS[action], (_e, cx) => this.press(action, cx)))),
          ),
      );
  }
}
