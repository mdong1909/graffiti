import { Indicator } from "@mantine/core";
import type { ReactNode } from "react";

import { useToolHasUnread } from "./unread.ts";

/**
 * A tool's icon with the bell's red dot on its corner while something from that tool is
 * unread, in the sidebar, the tab bar, and its tile. Never a number: the count is the bell's.
 * The wrapper stays when the dot goes, so the icon isn't remounted.
 *
 * The wrapper is `inline-flex` rather than Mantine's `inline-block` for an inline indicator: an
 * inline icon in an inline block sits on a line box taller than itself, which lifted every
 * tool's glyph 3.3px above the center of its tile or sidebar square.
 */
export function ToolUnreadMark({ href, children }: { href: string; children: ReactNode }) {
  const unread = useToolHasUnread(href);
  return (
    <Indicator
      inline
      display="inline-flex"
      disabled={!unread}
      size={7}
      offset={1}
      color="red"
      zIndex={1}
    >
      {children}
    </Indicator>
  );
}
