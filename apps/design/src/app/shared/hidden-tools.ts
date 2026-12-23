/**
 * Tools admins hid without a deploy (`tools.hidden`), as each page brings them: a hidden tool
 * leaves the sidebar, search, and the homepage, and its page says who hid it and why. A pin of
 * one stays saved, in its place, for when it's shown again. `by` is the admin who hid them, with
 * their note, and null when nothing is hidden.
 */
export interface HiddenTools {
  hrefs: ReadonlyArray<string>;
  by: { email: string; note: string | null } | null;
}

export const NO_HIDDEN_TOOLS: HiddenTools = { hrefs: [], by: null };

/** Whether admins hid the tool at `href`. Nothing, or a tool with no page of its own, isn't hidden. */
export function isHiddenTool(hidden: HiddenTools, href: string | null | undefined): boolean {
  return href !== null && href !== undefined && hidden.hrefs.includes(href);
}

/** `tools` without those admins hid. */
export function withoutHidden<T extends { href: string }>(
  tools: ReadonlyArray<T>,
  hidden: HiddenTools,
): Array<T> {
  return hidden.hrefs.length === 0
    ? [...tools]
    : tools.filter((tool) => !isHiddenTool(hidden, tool.href));
}
