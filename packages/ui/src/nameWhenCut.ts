import type { PointerEvent } from "react";

/** For `onPointerEnter`: says what's cut off in here in full while it's pointed at. */
export function nameWhenCut({ currentTarget: value }: PointerEvent<HTMLElement>): void {
  const cut = [...value.querySelectorAll("*")].find(
    (part) =>
      part.clientWidth > 0 &&
      part.scrollWidth > part.clientWidth &&
      getComputedStyle(part).textOverflow === "ellipsis",
  );
  if (cut) {
    // Only the words that are cut, and not the labels of the buttons beside them.
    value.title = cut.textContent;
  } else {
    value.removeAttribute("title");
  }
}
