import { CommentMarginGroupProvider } from "@graffiti/client/conversations/margin.ts";
import type {
  CommentMarginGroupState,
  PlacedMargin,
} from "@graffiti/client/conversations/margin.ts";
import { useMergedRef } from "@mantine/hooks";
import { useCallback, useLayoutEffect, useMemo, useRef } from "react";
import type { ComponentPropsWithRef } from "react";

import { placeNotes } from "./placeNotes.ts";

/**
 * A column of texts with a `CommentMargin` each, like a conversation's messages, whose notes share
 * one margin down its side. A long note runs down past its own text, beside the texts below it, and
 * pushes down only the notes it would cover, so the texts keep their even spacing. The app leaves
 * the margin's width free beside every text in the group.
 */
export function CommentMarginGroup({ ref, ...props }: ComponentPropsWithRef<"div">) {
  const group = useRef<HTMLDivElement | null>(null);
  const merged = useMergedRef(group, ref);
  const margins = useRef(new Set<() => PlacedMargin | null>());
  const frame = useRef(0);

  const place = useCallback(() => {
    const element = group.current;
    if (element === null) {
      return;
    }
    const placed = [...margins.current]
      .flatMap((margin) => margin() ?? [])
      .sort((a, b) =>
        a.root.compareDocumentPosition(b.root) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
      );
    const end = placeNotes(placed);
    // The last note may end below the last text.
    element.style.minHeight = end === null ? "" : `${end - element.getBoundingClientRect().top}px`;
  }, []);

  const schedule = useCallback(() => {
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(place);
  }, [place]);

  // Texts between two notes that grow move them apart, or together.
  useLayoutEffect(() => {
    const element = group.current;
    if (element === null) {
      return;
    }
    const resized = new ResizeObserver(schedule);
    resized.observe(element);
    return () => {
      resized.disconnect();
      cancelAnimationFrame(frame.current);
    };
  }, [schedule]);

  const state = useMemo(
    (): CommentMarginGroupState => ({
      add: (margin) => {
        margins.current.add(margin);
        schedule();
        return () => {
          margins.current.delete(margin);
          schedule();
        };
      },
      schedule,
    }),
    [schedule],
  );

  return (
    <CommentMarginGroupProvider value={state}>
      <div {...props} ref={merged} />
    </CommentMarginGroupProvider>
  );
}
