import {
  EyeIcon,
  EyeSlashIcon,
  MagnifyingGlassMinusIcon,
  MagnifyingGlassPlusIcon,
} from "@phosphor-icons/react";
import { clsx } from "clsx";
import { useLayoutEffect, useRef, useState } from "react";

import {
  ENVELOPE_VIEWER_MAX_ZOOM,
  ENVELOPE_VIEWER_MIN_ZOOM,
  useCurrentEnvelopeRender,
} from "./envelope-render-provider";
import type { ScrollTarget } from "./use-virtual-list";

import classes from "./pdf-viewer.module.css";

const TOOLBAR_BOTTOM_OFFSET = 24;

export type EnvelopePdfViewerToolbarControl = "zoom" | "fields" | "contents";

export type EnvelopePdfViewerToolbarProps = {
  controls?: Array<EnvelopePdfViewerToolbarControl>;

  scrollParentRef: ScrollTarget;

  className?: string;
};

export const EnvelopePdfViewerToolbar = ({
  controls = ["zoom"],
  scrollParentRef,
  className,
}: EnvelopePdfViewerToolbarProps) => {
  const { viewerControls } = useCurrentEnvelopeRender();

  const {
    zoom,
    setZoom,
    zoomIn,
    zoomOut,
    fieldsVisibility,
    setFieldsVisibility,
    contentsVisibility,
    setContentsVisibility,
  } = viewerControls;

  const [position, setPosition] = useState<{ left: number; bottom: number } | null>(null);

  // Marks the column the viewer is in, for when the window scrolls: a sidebar can be beside it.
  const columnRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    // The toolbar renders inside the scroll container, so its ref is not attached
    // yet on the first run. It is observed once measuring finds it.
    let observedScrollEl: HTMLElement | null = null;

    function measure() {
      if (scrollParentRef === "window") {
        const column = columnRef.current?.getBoundingClientRect();

        setPosition({
          left: column ? column.left + column.width / 2 : window.innerWidth / 2,
          bottom: TOOLBAR_BOTTOM_OFFSET,
        });

        return;
      }

      const scrollEl = scrollParentRef.current;

      if (!scrollEl) {
        setPosition(null);
        return;
      }

      if (observedScrollEl !== scrollEl) {
        if (observedScrollEl) {
          resizeObserver.unobserve(observedScrollEl);
        }

        resizeObserver.observe(scrollEl);
        observedScrollEl = scrollEl;
      }

      const rect = scrollEl.getBoundingClientRect();

      const visibleLeft = Math.max(0, rect.left);
      const visibleRight = Math.min(window.innerWidth, rect.right);
      const visibleBottom = Math.min(window.innerHeight, rect.bottom);

      setPosition({
        left: visibleLeft + (visibleRight - visibleLeft) / 2,
        bottom: window.innerHeight - visibleBottom + TOOLBAR_BOTTOM_OFFSET,
      });
    }

    const resizeObserver = new ResizeObserver(() => measure());

    measure();

    window.addEventListener("resize", measure);

    // The initial notification picks up the scroll container once it is attached.
    resizeObserver.observe(document.body);

    if (columnRef.current) {
      resizeObserver.observe(columnRef.current);
    }

    return () => {
      window.removeEventListener("resize", measure);
      resizeObserver.disconnect();
    };
  }, [scrollParentRef]);

  const showZoom = controls.includes("zoom");
  const showFieldsToggle = controls.includes("fields");
  const showContentsToggle = controls.includes("contents");

  const isFieldsHidden = fieldsVisibility === "hidden";
  const isContentsHidden = contentsVisibility === "hidden";

  const toolbar = position && (
    <div
      className={clsx(classes.toolbar, className)}
      style={{
        left: position.left,
        bottom: position.bottom,
      }}
    >
      {showZoom && (
        <>
          <button
            type="button"
            title="Zoom out"
            disabled={zoom <= ENVELOPE_VIEWER_MIN_ZOOM}
            onClick={zoomOut}
            className={classes.toolbarButton}
          >
            <MagnifyingGlassMinusIcon size={24} className={classes.icon} />
          </button>

          <button
            type="button"
            title="Reset zoom"
            onClick={() => setZoom(1)}
            className={clsx(classes.toolbarButton, classes.zoomValue)}
          >
            {Math.round(zoom * 100)}%
          </button>

          <button
            type="button"
            title="Zoom in"
            disabled={zoom >= ENVELOPE_VIEWER_MAX_ZOOM}
            onClick={zoomIn}
            className={classes.toolbarButton}
          >
            <MagnifyingGlassPlusIcon size={24} className={classes.icon} />
          </button>
        </>
      )}

      {showZoom && (showFieldsToggle || showContentsToggle) && (
        <div className={classes.toolbarDivider} />
      )}

      {showFieldsToggle && (
        <button
          type="button"
          title={isFieldsHidden ? "Show fields" : "Hide fields"}
          onClick={() => setFieldsVisibility(isFieldsHidden ? "visible" : "hidden")}
          className={clsx(
            classes.toolbarButton,
            classes.toggle,
            isFieldsHidden && classes.toggleOff,
          )}
        >
          {isFieldsHidden ? (
            <EyeSlashIcon size={24} className={classes.icon} />
          ) : (
            <EyeIcon size={24} className={classes.icon} />
          )}
          Fields
        </button>
      )}

      {showContentsToggle && (
        <button
          type="button"
          title={isContentsHidden ? "Show contents" : "Hide contents"}
          onClick={() => setContentsVisibility(isContentsHidden ? "visible" : "hidden")}
          className={clsx(
            classes.toolbarButton,
            classes.toggle,
            isContentsHidden && classes.toggleOff,
          )}
        >
          {isContentsHidden ? (
            <EyeSlashIcon size={24} className={classes.icon} />
          ) : (
            <EyeIcon size={24} className={classes.icon} />
          )}
          Contents
        </button>
      )}
    </div>
  );

  return scrollParentRef === "window" ? <div ref={columnRef}>{toolbar}</div> : toolbar;
};
