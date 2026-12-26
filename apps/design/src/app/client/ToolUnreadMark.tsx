import { UnreadMark } from "@graffiti/ui/UnreadMark";
import type { ReactNode } from "react";

import { useToolHasUnread } from "./unread.ts";

/** A tool's icon in an `UnreadMark`, lit while the bell has something unread from the tool at `href`. */
export function ToolUnreadMark({ href, children }: { href: string; children: ReactNode }) {
  return <UnreadMark isUnread={useToolHasUnread(href)}>{children}</UnreadMark>;
}
