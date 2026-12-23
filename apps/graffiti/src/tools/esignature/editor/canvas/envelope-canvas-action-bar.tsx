import type { Icon } from "@phosphor-icons/react";
import type Konva from "konva";
import { useCallback, useSyncExternalStore } from "react";

import classes from "./envelope-canvas.module.css";

const ACTION_BAR_OFFSET_PX = 5;

/**
 * The bar's CSS `inset`, as one string so that equal positions compare equal.
 *
 * Uses the union of the nodes' own client rects rather than the transformer's,
 * since the transformer rect includes its handles (e.g. the rotate anchor and
 * its stem above the selection) which would otherwise push the bar away from
 * the selection.
 */
const getNodesActionBarInset = (nodes: Array<Konva.Node>) => {
  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  for (const node of nodes) {
    const rect = node.getClientRect({ skipStroke: true, skipShadow: true });

    minX = Math.min(minX, rect.x);
    maxX = Math.max(maxX, rect.x + rect.width);
    maxY = Math.max(maxY, rect.y + rect.height);
  }

  if (!Number.isFinite(minX) || !Number.isFinite(maxY)) {
    return null;
  }

  return `${maxY + ACTION_BAR_OFFSET_PX}px auto auto ${minX + (maxX - minX) / 2}px`;
};

/**
 * Konva moves and resizes nodes in place, which React cannot see and the React
 * Compiler takes for no change. The layer redraws after every such change, so
 * the position is read again on each draw.
 */
const useNodesActionBarInset = (nodes: Array<Konva.Node>) => {
  const subscribe = useCallback(
    (onDraw: () => void) => {
      const layer = nodes[0]?.getLayer();

      layer?.on("draw", onDraw);

      return () => {
        layer?.off("draw", onDraw);
      };
    },
    [nodes],
  );

  return useSyncExternalStore(
    subscribe,
    () => getNodesActionBarInset(nodes),
    () => null,
  );
};

type EnvelopeCanvasActionBarProps = {
  nodes: Array<Konva.Node>;

  hidden?: boolean;

  children: React.ReactNode;
};

/**
 * Must be rendered within the page's relatively positioned container.
 */
export const EnvelopeCanvasActionBar = ({
  nodes,
  hidden = false,
  children,
}: EnvelopeCanvasActionBarProps) => {
  const inset = useNodesActionBarInset(nodes);

  if (!inset || hidden) {
    return null;
  }

  return (
    <div
      data-testid="envelope-canvas-action-bar"
      className={classes.actionBar}
      style={{
        position: "absolute",
        inset,
        transform: "translateX(-50%)",
        gap: "8px",
        pointerEvents: "auto",
        zIndex: 50,
      }}
    >
      {children}
    </div>
  );
};

export const EnvelopeCanvasActionButtonGroup = ({ children }: { children: React.ReactNode }) => {
  return <div className={classes.actionButtonGroup}>{children}</div>;
};

export const EnvelopeCanvasActionDivider = () => {
  return <div className={classes.actionDivider} />;
};

type EnvelopeCanvasActionButtonProps = {
  title: string;
  icon: Icon;
  onClick: () => void;
};

export const EnvelopeCanvasActionButton = ({
  title,
  icon: Icon,
  onClick,
}: EnvelopeCanvasActionButtonProps) => {
  return (
    <button type="button" title={title} className={classes.actionButton} onClick={onClick}>
      <Icon size={14} />
    </button>
  );
};
