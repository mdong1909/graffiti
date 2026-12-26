import type { RefObject } from "react";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import { useTouchPull } from "./useTouchPull.ts";

export const trees = ["Cherry", "Sunflower", "Wisteria", "Citrus"] as const;
export type Tree = (typeof trees)[number];
export type Growth = { tree: Tree; depth: number };

export const useEstatePull = (
  heading: RefObject<HTMLElement | null>,
  enabled: boolean,
  preview?: { tree: Tree },
) => {
  const previous = useRef<Tree | undefined>(undefined);
  const frame = useRef(0);
  const hold = useRef(0);
  const drag = useRef<Growth | undefined>(undefined);
  const [growth, setGrowth] = useState<Growth>();

  const settle = useEffectEvent(({ tree, depth }: Growth, demo = false) => {
    cancelAnimationFrame(frame.current);
    window.clearTimeout(hold.current);
    const start = performance.now();
    const growFor = demo ? 1400 : 0;
    const holdFor = demo ? 4800 : 750 * depth ** 3;
    const shrinkFor = 190 + depth * 640;
    const animate = (now: number) => {
      const elapsed = Math.max(0, now - start);
      const closing = (elapsed - growFor - holdFor) / shrinkFor;
      if (closing >= 1) {
        setGrowth(undefined);
        return;
      }
      if (elapsed >= growFor && closing < 0) {
        if (demo) {
          setGrowth({ tree, depth });
        }
        hold.current = window.setTimeout(
          () => {
            frame.current = requestAnimationFrame(animate);
          },
          growFor + holdFor - elapsed,
        );
        return;
      }
      const size = elapsed < growFor ? smooth(elapsed / growFor) : 1 - smooth(closing);
      setGrowth({ tree, depth: depth * size });
      frame.current = requestAnimationFrame(animate);
    };
    frame.current = requestAnimationFrame(animate);
  });

  useTouchPull(
    heading,
    enabled,
    (distance) => {
      if (!drag.current) {
        cancelAnimationFrame(frame.current);
        window.clearTimeout(hold.current);
        const choices = trees.filter((tree) => tree !== previous.current);
        const tree = choices[Math.floor(Math.random() * choices.length)] ?? "Cherry";
        drag.current = { tree, depth: 0 };
        previous.current = tree;
      }
      const depth = Math.min(1, distance / 260);
      if (depth === drag.current.depth && depth === 1) {
        return;
      }
      drag.current = { ...drag.current, depth };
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
      settle({ tree: preview.tree, depth: 1 }, true);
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
