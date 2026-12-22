import type { FloatingPosition, PopoverProps } from "@mantine/core";
import { useIsomorphicEffect } from "@mantine/hooks";
import * as React from "react";

export type FloatingPlacement = {
  side?: "top" | "right" | "bottom" | "left";
  align?: "start" | "center" | "end";
  sideOffset?: number;
  /** Room kept between the content and the viewport's edges, such as under a sticky header. */
  collisionPadding?: number | Partial<Record<"top" | "right" | "bottom" | "left", number>>;
};

// Above `Dialog`'s modal (1000), so a menu or popover opened inside a dialog shows over it.
export const FLOATING_Z_INDEX = 1100;

export const toFloatingPosition = (
  { side, align = "center" }: FloatingPlacement,
  defaultSide: NonNullable<FloatingPlacement["side"]>,
): FloatingPosition => {
  const resolvedSide = side ?? defaultSide;

  return align === "center" ? resolvedSide : `${resolvedSide}-${align}`;
};

/**
 * Radix exposed the trigger's width and the room left as CSS variables, which callers size content with,
 * and kept `collisionPadding` clear of the viewport's edges.
 */
export const getRadixMiddlewares = ({
  collisionPadding,
}: FloatingPlacement): PopoverProps["middlewares"] => {
  const padding = collisionPadding ?? 0;

  return {
    flip: { padding },
    shift: { padding },
    size: {
      padding,
      apply: ({ rects, availableHeight, elements }) => {
        elements.floating.style.setProperty(
          "--popover-trigger-width",
          `${rects.reference.width}px`,
        );
        elements.floating.style.setProperty("--popover-available-height", `${availableHeight}px`);
      },
    },
  };
};

/**
 * Radix took `side`/`align`/`sideOffset` on the content, Mantine takes the position on the root.
 * The root keeps the placement in state and the content reports its own.
 */
export const usePlacement = () => React.useState<FloatingPlacement>({});

export const useReportPlacement = (
  setPlacement: (placement: FloatingPlacement) => void,
  { side, align, sideOffset, collisionPadding }: FloatingPlacement,
) => {
  // Callers pass the padding as an inline object, new on every render, so it is compared by value.
  const paddingKey = JSON.stringify(collisionPadding ?? null);

  const padding = React.useRef(collisionPadding);

  padding.current = collisionPadding;

  useIsomorphicEffect(() => {
    setPlacement({ side, align, sideOffset, collisionPadding: padding.current });
  }, [setPlacement, side, align, sideOffset, paddingKey]);
};

/**
 * Radix copied the content's own `z-index` (a caller's `z-40`) onto the positioned wrapper, so a caller could
 * tuck an always-open tooltip under the page's header. Returns a ref for the content and the index it asks for.
 */
export const useContentZIndex = () => {
  const [zIndex, setZIndex] = React.useState<number | undefined>(undefined);

  const ref = React.useCallback((node: HTMLElement | null) => {
    if (!node) {
      return;
    }

    const value = Number.parseInt(getComputedStyle(node).zIndex, 10);

    setZIndex(Number.isNaN(value) ? undefined : value);
  }, []);

  return [ref, zIndex ?? FLOATING_Z_INDEX] as const;
};

type UseDismissOnOutsideOptions = {
  isOpen: boolean;
  /** Pressing (or focusing) these never dismisses: the trigger and the content. */
  getOwnNodes: () => Array<Element | null>;
  onDismiss: () => void;
  /** Call `preventDefault()` to stay open. */
  onInteractOutside?: (event: Event) => void;
  isFocusOutsideDismissing?: boolean;
};

/**
 * Closes on a press (and optionally focus) outside, as Radix's dismissable layer did. Mantine's own
 * click-outside also fires inside a dialog opened from the menu, which would unmount that dialog with it.
 */
export const useDismissOnOutside = (options: UseDismissOnOutsideOptions) => {
  const latest = React.useRef(options);

  latest.current = options;

  const { isOpen, isFocusOutsideDismissing = false } = options;

  React.useEffect(() => {
    if (!isOpen) {
      return;
    }

    const onOutside = (event: Event) => {
      const { getOwnNodes, onDismiss, onInteractOutside } = latest.current;

      const target = event.target;

      if (!(target instanceof Element)) {
        return;
      }

      const ownNodes = getOwnNodes().filter((node): node is Element => node !== null);

      if (ownNodes.some((node) => node.contains(target)) || isInLayerAbove(target, ownNodes)) {
        return;
      }

      const outsideEvent = new CustomEvent("floating.interactOutside", { cancelable: true });

      if (onInteractOutside) {
        target.addEventListener(outsideEvent.type, onInteractOutside, { once: true });
        target.dispatchEvent(outsideEvent);
      }

      if (!outsideEvent.defaultPrevented) {
        onDismiss();
      }
    };

    document.addEventListener("pointerdown", onOutside);

    if (isFocusOutsideDismissing) {
      document.addEventListener("focusin", onOutside);
    }

    return () => {
      document.removeEventListener("pointerdown", onOutside);
      document.removeEventListener("focusin", onOutside);
    };
  }, [isOpen, isFocusOutsideDismissing]);
};

/**
 * A dialog (or another floating layer) portalled over this one, such as a dialog opened from a menu item.
 * Mantine 9 puts every portal in one shared `[data-portal]` node, so a layer is that node's direct child;
 * ours is the one that holds the trigger or the content.
 */
export const isInLayerAbove = (target: Element, ownNodes: Array<Element>) => {
  const layer = getPortalLayer(target);

  return layer !== null && !ownNodes.some((node) => layer.contains(node));
};

const getPortalLayer = (element: Element) => {
  let current: Element | null = element;

  while (current?.parentElement) {
    if (current.parentElement.hasAttribute("data-portal")) {
      return current;
    }

    current = current.parentElement;
  }

  return null;
};
