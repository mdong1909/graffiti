import { pullDepth, releasePull } from "@graffiti/shared/estatePull.ts";
import type { RefObject } from "react";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import { useTouchPull } from "./useTouchPull.ts";

const BLOOM_HOLD_MS = 300;

export const trees = ["Cherry", "Sunflower", "Wisteria", "Citrus"] as const;
export type Tree = (typeof trees)[number];
export type Growth = { tree: Tree; depth: number; hasBloomed?: boolean };

export const useEstatePull = (
  heading: RefObject<HTMLElement | null>,
  enabled: boolean,
  preview?: { tree: Tree },
  /** A pull let go at full bloom starts to snap back. */
  onSnapBack?: () => void,
) => {
  const previous = useRef<Tree | undefined>(undefined);
  const frame = useRef(0);
  const hold = useRef(0);
  const drag = useRef<Growth | undefined>(undefined);
  const [growth, setGrowth] = useState<Growth>();

  const tellSnapBack = useEffectEvent(() => onSnapBack?.());

  const settle = useEffectEvent(({ tree, depth, hasBloomed = false }: Growth, demo = false) => {
    cancelAnimationFrame(frame.current);
    window.clearTimeout(hold.current);
    const start = performance.now();
    let hasSnapped = false;
    const growFor = demo ? 1400 : 0;
    const releaseAt = growFor + (depth >= 1 ? BLOOM_HOLD_MS : 0);
    const animate = (now: number) => {
      const elapsed = Math.max(0, now - start);
      if (elapsed < growFor) {
        const progress = depth * smooth(elapsed / growFor);
        setGrowth({ tree, depth: progress, hasBloomed: progress >= 1 });
      } else if (elapsed < releaseAt) {
        setGrowth({ tree, depth, hasBloomed: true });
        hold.current = window.setTimeout(() => {
          frame.current = requestAnimationFrame(animate);
        }, releaseAt - elapsed);
        return;
      } else {
        // Told here and not by the timer: the frame after it can carry a time from before the hold ended, and hold again.
        if (depth >= 1 && !hasSnapped) {
          hasSnapped = true;
          tellSnapBack();
        }
        const remaining = releasePull(depth, elapsed - releaseAt);
        if (remaining === undefined) {
          setGrowth(undefined);
          return;
        }
        setGrowth({ tree, depth: remaining, hasBloomed: demo || hasBloomed });
      }
      frame.current = requestAnimationFrame(animate);
    };
    frame.current = requestAnimationFrame(animate);
  });

  useTouchPull(
    heading,
    enabled,
    (distance, available) => {
      if (!drag.current) {
        cancelAnimationFrame(frame.current);
        window.clearTimeout(hold.current);
        const choices = trees.filter((tree) => tree !== previous.current);
        const tree = choices[Math.floor(Math.random() * choices.length)] ?? "Cherry";
        drag.current = { tree, depth: 0 };
        previous.current = tree;
      }
      const depth = pullDepth(distance, available);
      if (depth === drag.current.depth) {
        return;
      }
      const hasBloomed = drag.current.hasBloomed || depth >= 1;
      if (hasBloomed && !drag.current.hasBloomed) {
        navigator.vibrate?.(10);
      }
      drag.current = { ...drag.current, depth, hasBloomed };
      setGrowth(drag.current);
    },
    (cancelled) => {
      const current = drag.current;
      drag.current = undefined;
      if (cancelled || !current || !current.depth) {
        setGrowth(undefined);
      } else {
        settle(current);
      }
    },
  );

  useEffect(() => {
    if (preview) {
      settle({ tree: preview.tree, depth: 1.1 }, true);
    }
    return () => {
      cancelAnimationFrame(frame.current);
      window.clearTimeout(hold.current);
      drag.current = undefined;
      setGrowth(undefined);
    };
  }, [enabled, preview]);

  return growth;
};

const smooth = (value: number) => value ** 2 * (3 - 2 * value);
