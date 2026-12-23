import type { LongListNodes } from "@graffiti/client/long-list/index.ts";
import { useCallback } from "react";

/**
 * The empty space for the rows that aren't drawn. The list sets its height itself after the first
 * render, so `height` is only for the server's HTML.
 */
export function ListGapSpace({
  id,
  nodes,
  height,
  as: Element,
  className,
}: {
  id: string;
  nodes: LongListNodes;
  height: number | undefined;
  as: "li" | "div";
  className: string | undefined;
}) {
  const ref = useCallback(
    (element: HTMLElement | null) => {
      nodes.gap(id, element);
    },
    [nodes, id],
  );
  return (
    <Element
      ref={ref}
      role="presentation"
      aria-hidden
      className={className}
      style={
        height === undefined ? undefined : { height, display: height > 0 ? undefined : "none" }
      }
    />
  );
}
