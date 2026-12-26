import { Indicator } from "@mantine/core";
import type { ReactNode } from "react";

/**
 * A tool's icon with the bell's red dot on its corner while something from it is unread, in the sidebar, the tab bar
 * and its tile. Never a number: the count is the bell's. The wrapper stays when the dot goes, so the icon isn't
 * remounted.
 */
export const UnreadMark = ({ isUnread, children }: { isUnread: boolean; children: ReactNode }) => (
  <Indicator
    inline
    // As a block, the icon sits on a line of text taller than itself, which lifts it off centre.
    display="inline-flex"
    disabled={!isUnread}
    size={7}
    offset={1}
    color="red"
    zIndex={1}
  >
    {children}
  </Indicator>
);
