import { View, div, image } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { checking, settings, setShared, shared, theme, window } from "herdr";
import { MINUTE_MS } from "./lib/constants.js";
import { applyAction, tick } from "./lib/engine.js";
import { normalizeState } from "./lib/model.js";

const PAD = 16;
const KEY = "herdr-buddy.state.v1";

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

export default class Buddy extends View {
  init(_props, cx) {
    this.bob = true;
    this.width = null;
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

  render() {
    const t = theme();
    const { sleeping } = load(Date.now()).buddy;
    const side = this.width == null ? 160 : Math.max(1, this.width - 2 * PAD);
    const care = [["pet", "Pet"], ["feed", "Feed"], ["play", "Play"], sleeping ? ["wake", "Wake"] : ["sleep", "Sleep"]];
    return v_flex()
      .id("root")
      .size_full()
      .bg(t.surface)
      .p(PAD)
      .gap(12)
      .items_center()
      .justify_center()
      // Sizes arrive in window px; zoom converts them to logical px.
      .on_size_change((size, cx) => {
        this.width = size.width / settings().zoom;
        cx.notify();
      })
      .child(
        div()
          .id("pose")
          .relative()
          .flex_none()
          .when(this.bob, (el) => el.loop("top", { from: 0, to: -2, period: 1600 }))
          .child(image("mods/herdr-buddy/assets/idle.svg").size(side)),
      )
      .child(
        h_flex()
          .flex_wrap()
          .justify_center()
          .gap(8)
          .children(care.map(([action, label]) => button(t, action, label, () => this.act(action)))),
      )
      .child(
        button(t, "bob", this.bob ? "Stop bob" : "Bob", (_e, cx) => {
          this.bob = !this.bob;
          cx.notify();
        }),
      );
  }
}
