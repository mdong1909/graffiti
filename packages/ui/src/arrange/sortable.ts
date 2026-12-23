import {
  draggable,
  dropTargetForElements,
  monitorForElements,
} from "@atlaskit/pragmatic-drag-and-drop/adapter/element-adapter";
import type {
  ElementDragPayload,
  ElementDropTargetEventBasePayload,
} from "@atlaskit/pragmatic-drag-and-drop/adapter/element-adapter";
import type { Input } from "@atlaskit/pragmatic-drag-and-drop/types";
import { useEffect, useRef, useState } from "react";
import type { RefObject } from "react";

/**
 * Shared pieces for drag-to-rearrange, built on Atlassian's Pragmatic drag and drop, which
 * uses the browser's own drag and drop: arranged lists (a homepage's panels, a sidebar's pins)
 * use them. Pragmatic has no keyboard dragging, so every list built on these also offers the
 * same moves in a menu.
 */

/** Pragmatic's data for what's dragged and what it's dropped on. */
type DragData = ElementDragPayload["data"];

/**
 * A kind of thing that can be dragged or dropped on, and how to recognize it in Pragmatic's
 * untyped data: `wrap` makes the data, `read` gets the value back, or null for another kind.
 */
export interface DragType<T> {
  wrap: (value: T) => DragData;
  read: (data: DragData) => T | null;
}

export function dragType<T>(name: string, isValue: (value: unknown) => value is T): DragType<T> {
  return {
    wrap: (value) => ({ [name]: value }),
    read: (data) => {
      const value = data[name];
      return isValue(value) ? value : null;
    },
  };
}

/** How far down `element` the pointer is, from 0 at its top to 1 at its bottom. */
export function pointerAt(input: Input, element: Element): number {
  const rect = element.getBoundingClientRect();
  return rect.height > 0 ? (input.clientY - rect.top) / rect.height : 0;
}

/** The innermost drop target the pointer is over, and how far down it the pointer is. */
export function innermostTarget(
  location: ElementDropTargetEventBasePayload["location"],
): { data: DragData; at: number } | null {
  const [target] = location.current.dropTargets;
  return target
    ? { data: target.data, at: pointerAt(location.current.input, target.element) }
    : null;
}

/**
 * Makes `ref`'s element draggable, picked up by `handle` when given (else anywhere on it),
 * carrying `data`. Returns whether it's being dragged, to dim it in place meanwhile.
 */
export function useDraggable({
  ref,
  handle,
  data,
  enabled = true,
}: {
  ref: RefObject<HTMLElement | null>;
  handle?: RefObject<HTMLElement | null>;
  data: DragData;
  enabled?: boolean;
}): boolean {
  const [dragging, setDragging] = useState(false);
  // Read when a drag starts, so new data doesn't re-register the element on every render.
  const latest = useRef(data);
  useEffect(() => {
    latest.current = data;
  }, [data]);
  useEffect(() => {
    const element = ref.current;
    if (!element || !enabled) {
      return;
    }
    const dragHandle = handle?.current;
    return draggable({
      element,
      ...(dragHandle && { dragHandle }),
      getInitialData: () => latest.current,
      onDragStart: () => setDragging(true),
      onDrop: () => setDragging(false),
    });
  }, [ref, handle, enabled]);
  return dragging;
}

/**
 * Makes `ref`'s element a place to drop, carrying `data` so the monitor knows what was dropped
 * on. `accepts` says which drags it takes. `onOver` hears where the pointer is over it (0 at
 * its top, 1 at its bottom) as it moves, with whether it's the innermost target (not over a
 * target inside it), and `null` once the drag leaves it or is dropped.
 */
export function useDropTarget({
  ref,
  data,
  accepts,
  onOver,
  enabled = true,
}: {
  ref: RefObject<HTMLElement | null>;
  data: DragData;
  accepts: (source: ElementDragPayload) => boolean;
  onOver?: (at: number | null, source: ElementDragPayload, innermost: boolean) => void;
  enabled?: boolean;
}): void {
  const latest = useRef({ data, accepts, onOver });
  useEffect(() => {
    latest.current = { data, accepts, onOver };
  }, [data, accepts, onOver]);
  useEffect(() => {
    const element = ref.current;
    if (!element || !enabled) {
      return;
    }
    const report = ({ self, source, location }: ElementDropTargetEventBasePayload) => {
      latest.current.onOver?.(
        pointerAt(location.current.input, self.element),
        source,
        location.current.dropTargets[0]?.element === self.element,
      );
    };
    return dropTargetForElements({
      element,
      getData: () => latest.current.data,
      canDrop: ({ source }) => latest.current.accepts(source),
      onDragEnter: report,
      onDrag: report,
      onDragLeave: ({ source }) => latest.current.onOver?.(null, source, false),
      onDrop: ({ source }) => latest.current.onOver?.(null, source, false),
    });
  }, [ref, enabled]);
}

/**
 * Hears every drag of `type` while mounted: `onStart` with what was picked up, `onDrop` with
 * it and the innermost target it was dropped on (null when dropped nowhere).
 */
export function useDragMonitor<T>({
  type,
  onStart,
  onDrop,
  enabled = true,
}: {
  type: DragType<T>;
  onStart?: (value: T) => void;
  onDrop: (value: T, target: { data: DragData; at: number } | null) => void;
  enabled?: boolean;
}): void {
  const latest = useRef({ type, onStart, onDrop });
  useEffect(() => {
    latest.current = { type, onStart, onDrop };
  }, [type, onStart, onDrop]);
  useEffect(() => {
    if (!enabled) {
      return;
    }
    return monitorForElements({
      canMonitor: ({ source }) => latest.current.type.read(source.data) !== null,
      onDragStart: ({ source }) => {
        const value = latest.current.type.read(source.data);
        if (value !== null) {
          latest.current.onStart?.(value);
        }
      },
      onDrop: ({ source, location }) => {
        const value = latest.current.type.read(source.data);
        if (value !== null) {
          latest.current.onDrop(value, innermostTarget(location));
        }
      },
    });
  }, [enabled]);
}

/** Which of `keys` names the list holding `item`, or null. */
export function findList<K extends string, T>(
  keys: ReadonlyArray<K>,
  lists: Readonly<Record<K, ReadonlyArray<T>>>,
  item: T,
): K | null {
  return keys.find((key) => lists[key].includes(item)) ?? null;
}

/**
 * `item` moved to `index` in list `to` (the end when `index` is past it), out of whichever
 * list held it. `index` counts the list as it is now, with `item` still in it. Returns new
 * lists; the old ones are left alone.
 */
export function moveToList<K extends string, T>(
  keys: ReadonlyArray<K>,
  lists: Readonly<Record<K, ReadonlyArray<T>>>,
  item: T,
  to: K,
  index: number,
): Record<K, ReadonlyArray<T>> {
  const from = lists[to].indexOf(item);
  // Taking it out first shifts everything after it up one.
  const at = from !== -1 && from < index ? index - 1 : index;
  const next: Record<K, ReadonlyArray<T>> = { ...lists };
  for (const key of keys) {
    next[key] = lists[key].filter((other) => other !== item);
  }
  const target = [...next[to]];
  target.splice(Math.max(0, Math.min(at, target.length)), 0, item);
  next[to] = target;
  return next;
}
