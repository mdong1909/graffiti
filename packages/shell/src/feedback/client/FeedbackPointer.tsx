import { isElement } from "@graffiti/shared/dom.ts";
import { useShortcut } from "@graffiti/ui/shortcuts";
import { Text } from "@mantine/core";
import { CrosshairIcon } from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import type { ShotRect } from "./capture.ts";
import { CANCEL_POINTING } from "./shortcuts.ts";
import type { FeedbackSection } from "./store.ts";

import classes from "./Composer.module.css";

/** What can be pointed at: a `Section` (anchored, with a heading) or a tour target. */
const POINTABLE = "section[id][aria-labelledby], [data-tour]";

/** A section under the pointer: what it's called, its anchor, and where it is. */
export type PointedSection = FeedbackSection & { rect: ShotRect };

function sectionAt(target: EventTarget | null): PointedSection | null {
  if (!isElement(target) || target.closest("[data-floating-panel]")) {
    return null;
  }
  const element = target.closest(POINTABLE);
  if (!element) {
    return null;
  }
  const tour = element.getAttribute("data-tour");
  const headingId = element.getAttribute("aria-labelledby");
  const heading = headingId ? document.getElementById(headingId)?.textContent : null;
  const title = (heading ?? element.getAttribute("aria-label") ?? tour ?? "").trim();
  const anchor = tour ?? element.id;
  if (!anchor || !title) {
    return null;
  }
  const rect = element.getBoundingClientRect();
  return {
    anchor: anchor.slice(0, 200),
    title: title.slice(0, 200),
    rect: { x: rect.left, y: rect.top, w: rect.width, h: rect.height },
  };
}

/**
 * Point at it: while on, outlines the section under the pointer and names it; a click picks
 * it, and Esc stops. Clicks while pointing never reach the page.
 */
export function FeedbackPointer({
  active,
  onPick,
  onCancel,
}: {
  active: boolean;
  onPick: (section: PointedSection) => void;
  onCancel: () => void;
}) {
  const [hovered, setHovered] = useState<PointedSection | null>(null);
  const bar = useRef<HTMLDivElement>(null);

  // The bar is the overlay's layer: Esc answers wherever focus is while it shows.
  useShortcut(CANCEL_POINTING, onCancel, { when: active, layer: bar });

  useEffect(() => {
    if (!active) {
      return;
    }
    const move = (event: PointerEvent) => setHovered(sectionAt(event.target));
    const swallow = (event: Event) => {
      event.preventDefault();
      event.stopPropagation();
    };
    const click = (event: MouseEvent) => {
      swallow(event);
      const section = sectionAt(event.target);
      if (section) {
        onPick(section);
      }
    };
    document.addEventListener("pointermove", move, true);
    document.addEventListener("pointerdown", swallow, true);
    document.addEventListener("mousedown", swallow, true);
    document.addEventListener("click", click, true);
    document.documentElement.style.cursor = "crosshair";
    return () => {
      document.removeEventListener("pointermove", move, true);
      document.removeEventListener("pointerdown", swallow, true);
      document.removeEventListener("mousedown", swallow, true);
      document.removeEventListener("click", click, true);
      document.documentElement.style.cursor = "";
      setHovered(null);
    };
  }, [active, onPick]);

  if (!active) {
    return null;
  }
  return createPortal(
    <>
      {hovered && (
        <div
          className={classes.pointOutline}
          style={{
            left: hovered.rect.x,
            top: hovered.rect.y,
            width: hovered.rect.w,
            height: hovered.rect.h,
          }}
        >
          <span className={classes.pointTag}>{hovered.title}</span>
        </div>
      )}
      <div ref={bar} className={classes.pointBar} role="status" data-shortcut-layer>
        <CrosshairIcon size={16} aria-hidden />
        Click a section to point at it
        <Text span size="xs" c="dimmed">
          Esc to cancel
        </Text>
      </div>
    </>,
    document.body,
  );
}
