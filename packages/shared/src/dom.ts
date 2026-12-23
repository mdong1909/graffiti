/** Whether an event's target is a DOM node, rather than the window or a test's stand-in. */
export function isNode(value: unknown): value is Node {
  return typeof value === "object" && value !== null && "nodeType" in value;
}

/** Whether an event's target is an element, which `closest` works on. */
export function isElement(value: unknown): value is Element {
  return isNode(value) && "closest" in value;
}

/** Whether a value is an element focus can move back to, like the one focused before a panel opened. */
export function isFocusable(value: unknown): value is HTMLElement | SVGElement {
  return isElement(value) && "focus" in value && typeof value.focus === "function";
}
