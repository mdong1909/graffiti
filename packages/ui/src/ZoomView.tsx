import {
  canPan,
  clampView,
  fitScale,
  initialView,
  panBy,
  pinchOf,
  pinchView,
  scaleLabel,
  scaleLimits,
  stepScale,
  wheelFactor,
  zoomTo,
} from "@graffiti/shared/zoom.ts";
import type { ZoomPoint, ZoomSize, ZoomViewport } from "@graffiti/shared/zoom.ts";
import { ActionIcon, Button, Tooltip } from "@mantine/core";
import {
  ArrowsOutSimpleIcon,
  FrameCornersIcon,
  MagnifyingGlassMinusIcon,
  MagnifyingGlassPlusIcon,
} from "@phosphor-icons/react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { KeyboardEvent, PointerEvent, ReactNode } from "react";

import { Dialog } from "./Dialog.tsx";

import classes from "./ZoomView.module.css";

/** How far an arrow key pans. */
const ARROW_STEP = 48;

type Gesture =
  | { kind: "pan"; last: ZoomPoint; moved: boolean }
  | { kind: "pinch"; start: ZoomViewport; from: { distance: number; center: ZoomPoint } };

/**
 * Something drawn at its own size, readable as it is rather than shrunk to fit: a diagram now,
 * code and images later. It opens at its own size (or fitted, `fit`), centered when it fits and
 * from the top left when it doesn't, in a box as tall as it is up to `maxHeight`.
 *
 * Drag to pan; Ctrl or ⌘ with the wheel, or a pinch, zooms around the pointer; a sideways trackpad
 * swipe pans; double-click zooms in. Focused, + and − zoom, 0 goes back to its own size, and the
 * arrows pan. The controls in the corner (shown on hover or focus) zoom out, reset, zoom in, fit,
 * and open it full screen, where the wheel pans too.
 */
export function ZoomView({
  width,
  height,
  label,
  children,
  maxHeight = 480,
  padding = 16,
  expandable = true,
  title,
}: {
  /** The content's own size, in pixels. */
  width: number;
  height: number;
  /** What it is, for screen readers and the full screen view's title ("Diagram"). */
  label: string;
  children: ReactNode;
  maxHeight?: number | undefined;
  padding?: number | undefined;
  /** Offer full screen. */
  expandable?: boolean | undefined;
  /** The full screen view's title, when it should say more than `label`. */
  title?: ReactNode | undefined;
}) {
  const [expanded, setExpanded] = useState(false);
  return (
    <>
      <Viewport
        size={{ width, height }}
        label={label}
        padding={padding}
        height={Math.min(height + padding * 2, maxHeight)}
        mode="natural"
        onExpand={expandable ? () => setExpanded(true) : undefined}
      >
        {children}
      </Viewport>
      {expandable && (
        <Dialog
          opened={expanded}
          onClose={() => setExpanded(false)}
          icon={FrameCornersIcon}
          title={title ?? label}
          size="full"
        >
          <Viewport size={{ width, height }} label={label} padding={padding * 2} mode="fit">
            {children}
          </Viewport>
        </Dialog>
      )}
    </>
  );
}

function Viewport({
  size,
  label,
  padding,
  height,
  mode,
  onExpand,
  children,
}: {
  size: ZoomSize;
  label: string;
  padding: number;
  /** A fixed height inline; none fills its parent (full screen). */
  height?: number | undefined;
  mode: "natural" | "fit";
  onExpand?: (() => void) | undefined;
  children: ReactNode;
}) {
  const fill = height === undefined;
  const element = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<ZoomSize | null>(null);
  const [view, setView] = useState<ZoomViewport | null>(null);
  const [animate, setAnimate] = useState(false);
  const [dragging, setDragging] = useState(false);
  const pointers = useRef(new Map<number, ZoomPoint>());
  const gesture = useRef<Gesture | null>(null);
  // The latest values, for the wheel listener, which is attached once.
  const latest = useRef({ view, box, size, padding, fill });
  useLayoutEffect(() => {
    latest.current = { view, box, size, padding, fill };
  });

  const maxFit = fill ? 2 : 1;
  const fit = box ? fitScale(size, box, padding, maxFit) : 1;
  const limits = scaleLimits(fit);

  // Measure the box, open the view once it's known, and keep it in reach as the box resizes.
  useLayoutEffect(() => {
    const node = element.current;
    if (!node) {
      return;
    }
    const measure = () => {
      const next = { width: node.clientWidth, height: node.clientHeight };
      setBox(next);
      setView((current) =>
        current
          ? clampView(current, latest.current.size, next, latest.current.padding)
          : initialView(latest.current.size, next, mode, latest.current.padding, maxFit),
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [mode, maxFit]);

  // The wheel: Ctrl or ⌘ zooms; full screen, it pans; inline, only a sideways swipe pans, so the
  // page still scrolls past. React's wheel listener is passive and can't stop the page scrolling.
  useEffect(() => {
    const node = element.current;
    if (!node) {
      return;
    }
    const onWheel = (event: WheelEvent) => {
      const { view: current, box: room, size: content, padding: pad, fill: full } = latest.current;
      if (!current || !room) {
        return;
      }
      const limit = scaleLimits(fitScale(content, room, pad, full ? 2 : 1));
      if (event.ctrlKey || event.metaKey) {
        event.preventDefault();
        const rect = node.getBoundingClientRect();
        const point = { x: event.clientX - rect.left, y: event.clientY - rect.top };
        setAnimate(false);
        setView(
          zoomTo(
            current,
            current.scale * wheelFactor(event.deltaY, event.deltaMode),
            point,
            content,
            room,
            limit,
            pad,
          ),
        );
        return;
      }
      const pannable = canPan(current, content, room, pad);
      const sideways = Math.abs(event.deltaX) > Math.abs(event.deltaY);
      if (full ? pannable.any : sideways && pannable.width) {
        event.preventDefault();
        setAnimate(false);
        setView(panBy(current, -event.deltaX, full ? -event.deltaY : 0, content, room, pad));
      }
    };
    node.addEventListener("wheel", onWheel, { passive: false });
    return () => node.removeEventListener("wheel", onWheel);
  }, []);

  const center = (): ZoomPoint => ({ x: (box?.width ?? 0) / 2, y: (box?.height ?? 0) / 2 });
  const zoomAround = (scale: number, point = center()) => {
    if (!view || !box) {
      return;
    }
    setAnimate(true);
    setView(zoomTo(view, scale, point, size, box, limits, padding));
  };
  const reset = () => {
    if (!view || !box) {
      return;
    }
    setAnimate(true);
    setView(
      view.scale === 1
        ? initialView(size, box, "natural", padding)
        : zoomTo(view, 1, center(), size, box, limits, padding),
    );
  };
  const fitView = () => {
    if (box) {
      setAnimate(true);
      setView(initialView(size, box, "fit", padding, maxFit));
    }
  };

  const local = (event: { clientX: number; clientY: number }): ZoomPoint => {
    const rect = element.current?.getBoundingClientRect();
    return { x: event.clientX - (rect?.left ?? 0), y: event.clientY - (rect?.top ?? 0) };
  };
  const pannable = view && box ? canPan(view, size, box, padding) : null;

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) {
      return;
    }
    pointers.current.set(event.pointerId, local(event));
    const pair = twoPointers(pointers.current);
    if (pair && view) {
      gesture.current = { kind: "pinch", start: view, from: pinchOf(...pair) };
    } else if (pointers.current.size === 1 && pannable?.any) {
      gesture.current = { kind: "pan", last: local(event), moved: false };
    } else {
      return;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    event.preventDefault();
    setAnimate(false);
    setDragging(true);
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!pointers.current.has(event.pointerId) || !view || !box) {
      return;
    }
    const point = local(event);
    pointers.current.set(event.pointerId, point);
    const current = gesture.current;
    if (current?.kind === "pan") {
      const dx = point.x - current.last.x;
      const dy = point.y - current.last.y;
      gesture.current = { kind: "pan", last: point, moved: true };
      setView(panBy(view, dx, dy, size, box, padding));
    } else if (current?.kind === "pinch") {
      const pair = twoPointers(pointers.current);
      if (pair) {
        setView(
          pinchView(current.start, current.from, pinchOf(...pair), size, box, limits, padding),
        );
      }
    }
  };
  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(event.pointerId);
    if (pointers.current.size === 0) {
      gesture.current = null;
      setDragging(false);
    } else {
      const [last] = pointers.current.values();
      if (last && pointers.current.size === 1 && pannable?.any) {
        gesture.current = { kind: "pan", last, moved: false };
      }
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!view || !box || event.metaKey || event.ctrlKey || event.altKey) {
      return;
    }
    const arrow = arrowPan(event.key);
    if (event.key === "+" || event.key === "=") {
      zoomAround(stepScale(view.scale, 1, limits));
    } else if (event.key === "-" || event.key === "_") {
      zoomAround(stepScale(view.scale, -1, limits));
    } else if (event.key === "0") {
      reset();
    } else if (arrow && pannable?.any) {
      setAnimate(true);
      setView(panBy(view, arrow[0], arrow[1], size, box, padding));
    } else {
      return;
    }
    event.preventDefault();
  };

  const scale = view?.scale ?? 1;
  return (
    <div className={classes.root} style={fill ? { height: "100%" } : undefined}>
      <div
        ref={element}
        className={classes.viewport}
        style={fill ? undefined : { height }}
        role="group"
        aria-label={`${label}, ${scaleLabel(scale)}`}
        tabIndex={0}
        data-fill={fill || undefined}
        data-pannable={pannable?.any || undefined}
        data-dragging={dragging || undefined}
        data-zoom-scale={scale}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onDoubleClick={(event) =>
          zoomAround(Math.min(view ? view.scale * 2 : 2, limits.max), local(event))
        }
        onKeyDown={onKeyDown}
      >
        {view ? (
          <div
            className={classes.content}
            data-animate={animate || undefined}
            onTransitionEnd={() => setAnimate(false)}
            style={{
              width: size.width,
              height: size.height,
              transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})`,
            }}
          >
            {children}
          </div>
        ) : (
          <div className={classes.static} style={{ padding }}>
            <div style={{ flex: "none", width: size.width, height: size.height }}>{children}</div>
          </div>
        )}
      </div>
      <div className={classes.controls} data-zoom-controls>
        <Control
          label="Zoom out"
          keys="−"
          onClick={() => zoomAround(stepScale(scale, -1, limits))}
          disabled={scale <= limits.min + 0.001}
        >
          <MagnifyingGlassMinusIcon size={14} />
        </Control>
        <Tooltip label="Actual size (0)" withArrow>
          <Button
            size="compact-xs"
            variant="subtle"
            color="gray"
            className={classes.percent}
            onClick={reset}
            aria-label="Actual size"
          >
            {scaleLabel(scale)}
          </Button>
        </Tooltip>
        <Control
          label="Zoom in"
          keys="+"
          onClick={() => zoomAround(stepScale(scale, 1, limits))}
          disabled={scale >= limits.max - 0.001}
        >
          <MagnifyingGlassPlusIcon size={14} />
        </Control>
        <Control label="Fit" onClick={fitView}>
          <FrameCornersIcon size={14} />
        </Control>
        {onExpand && (
          <Control label="Full screen" onClick={onExpand}>
            <ArrowsOutSimpleIcon size={14} />
          </Control>
        )}
      </div>
    </div>
  );
}

/** How far an arrow key moves the content, or null for any other key. */
function arrowPan(key: string): [number, number] | null {
  switch (key) {
    case "ArrowLeft":
      return [ARROW_STEP, 0];
    case "ArrowRight":
      return [-ARROW_STEP, 0];
    case "ArrowUp":
      return [0, ARROW_STEP];
    case "ArrowDown":
      return [0, -ARROW_STEP];
    default:
      return null;
  }
}

/** The two touches of a pinch, while exactly two are down. */
function twoPointers(pointers: ReadonlyMap<number, ZoomPoint>): [ZoomPoint, ZoomPoint] | null {
  const [a, b] = pointers.values();
  return pointers.size === 2 && a && b ? [a, b] : null;
}

function Control({
  label,
  keys,
  onClick,
  disabled = false,
  children,
}: {
  label: string;
  /** The key that does the same, shown in the tooltip. */
  keys?: string | undefined;
  onClick: () => void;
  disabled?: boolean | undefined;
  children: ReactNode;
}) {
  return (
    <Tooltip label={keys ? `${label} (${keys})` : label} withArrow disabled={disabled}>
      <ActionIcon
        variant="subtle"
        color="gray"
        size="sm"
        aria-label={label}
        onClick={onClick}
        disabled={disabled}
      >
        {children}
      </ActionIcon>
    </Tooltip>
  );
}
