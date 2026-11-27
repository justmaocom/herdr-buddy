import { View, div, image } from "gpui-kit";
import { v_flex } from "gpui-base";
import { settings, theme } from "herdr";

const PAD = 16;

export default class Buddy extends View {
  init() {
    this.bob = true;
    this.width = null;
  }

  render() {
    const t = theme();
    const side = this.width == null ? 160 : Math.max(1, this.width - 2 * PAD);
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
        div()
          .id("bob")
          .px(12)
          .py(6)
          .rounded(6)
          .bg(t.raised)
          .text_size(13)
          .text_color(t.foreground)
          .cursor_pointer()
          .hover((s) => s.bg(t.hover))
          .on_click((_e, cx) => {
            this.bob = !this.bob;
            cx.notify();
          })
          .child(this.bob ? "Stop bob" : "Bob"),
      );
  }
}
