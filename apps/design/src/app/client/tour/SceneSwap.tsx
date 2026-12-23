import { useState } from "react";
import type { ReactNode } from "react";

import classes from "./SceneSwap.module.css";

type Shown = { scene: string; node: ReactNode };

/**
 * Swaps one scene for the next as one motion: the outgoing scene stays, inert, leaving with
 * `--graffiti-motion-scene-out`, while the incoming arrives with `--graffiti-motion-scene-in` just
 * after it. Each scene is a `div` with `className`, carrying
 * `data-scene="in"` or `"out"`; the caller lays the two over each other (one grid cell, or the
 * outgoing absolutely placed) and may restyle either through those attributes. A scene keeps its
 * state while it leaves, so a step that changes as it goes leaves as it ended.
 */
export function SceneSwap({
  scene,
  className,
  children,
}: {
  /** Which scene this is; a new value starts the swap. */
  scene: string;
  className?: string | undefined;
  children: ReactNode;
}) {
  // The element each scene arrived with: the outgoing keeps it, and with it the state it built.
  const [current, setCurrent] = useState<Shown>({ scene, node: children });
  const [leaving, setLeaving] = useState<Shown | null>(null);
  if (scene !== current.scene) {
    setCurrent({ scene, node: children });
    setLeaving(current);
  }

  // Coming back to the scene that's leaving keeps it: it turns around rather than mounting again.
  const out = leaving && leaving.scene !== scene ? leaving : null;
  // The incoming first, so its ids are the ones found while both show.
  const scenes: Array<Shown & { current: boolean }> = [
    { scene, node: children, current: true },
    ...(out ? [{ ...out, current: false }] : []),
  ];
  const name = className ? `${classes.scene} ${className}` : classes.scene;
  return scenes.map((shown) => (
    <div
      key={shown.scene}
      className={name}
      data-scene={shown.current ? "in" : "out"}
      data-following={(shown.current && out !== null) || undefined}
      inert={!shown.current}
      onAnimationEnd={
        shown.current
          ? undefined
          : (event) => {
              if (event.target === event.currentTarget) {
                setLeaving(null);
              }
            }
      }
    >
      {shown.node}
    </div>
  ));
}
