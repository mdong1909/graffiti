import { PHONE_QUERY } from "@graffiti/client/phone.ts";
import type { Growth, Tree } from "@graffiti/client/useEstatePull.ts";
import { Title, UnstyledButton } from "@mantine/core";
import { useMediaQuery } from "@mantine/hooks";
import { useEffect, useRef, useState } from "react";

import { EstateBackdrop } from "./EstateBackdrop.tsx";
import { plantTree } from "./EstatePlan.tsx";
import type { PlanTree } from "./EstatePlan.tsx";
import { GraffitiLogo } from "./GraffitiLogo.tsx";
import { useReducedMotion, prefersReducedMotion } from "./theme/reducedMotion.ts";

import classes from "./EstateWordmark.module.css";

type EstateWordmarkProps = {
  preview?: { tree: Tree } | undefined;
  /** The page was pulled all the way down on a phone, and the tree starts to snap back. */
  onSnapBack?: () => void;
};

/**
 * Graffiti's name as a page's heading, over a faint plan of the estate that covers the page. Pressing its
 * icon plants a tree on the plan, until there's no room for more and the next press clears them. The page
 * has to be positioned and isolated (`isolation: isolate`), so the plan covers it and stays behind it.
 */
export function EstateWordmark({ preview, onSnapBack }: EstateWordmarkProps) {
  const heading = useRef<HTMLDivElement>(null);
  const phone = useMediaQuery(`${PHONE_QUERY} and (pointer: coarse)`);
  const reduced = useReducedMotion();
  const enabled = !!phone && !reduced;
  const active = enabled || (!!preview && !reduced);
  const [animation, setAnimation] = useState<typeof import("./FloweringWordmark.tsx")>();

  useEffect(() => {
    if (!active || animation) {
      return;
    }
    // A failed optional download must leave the ordinary logo and its button usable.
    void import("./FloweringWordmark.tsx").then(setAnimation, () => undefined);
  }, [active, animation]);
  const background = useRef<HTMLDivElement>(null);
  const [planted, setPlanted] = useState<ReadonlyArray<PlanTree>>([]);
  const [isSwaying, setIsSwaying] = useState(false);

  const onPlant = () => {
    setPlanted(plantTree(planted, background.current?.clientWidth ?? 0));

    // Without motion there's no animation, so nothing would end the sway.
    if (!prefersReducedMotion()) {
      setIsSwaying(true);
    }
  };

  const drawHeading = (growth?: Growth) => {
    const offset = (growth?.depth ?? 0) * 6.25;
    const tree = growth && { ...growth, depth: Math.min(1, Math.max(0, growth.depth)) };
    return (
      <div
        ref={heading}
        data-pull-ready={active && animation ? true : undefined}
        className={classes.wordmark}
        data-tree={growth?.tree}
        style={
          growth
            ? {
                paddingTop: `calc(4px + var(--logo-height) * ${Math.max(0, offset)})`,
                marginTop: `calc(var(--logo-height) * ${Math.min(0, offset)})`,
              }
            : undefined
        }
      >
        <div
          className={classes.lockup}
          data-swaying={isSwaying || undefined}
          onAnimationEnd={() => setIsSwaying(false)}
        >
          <Title order={1} className={classes.title}>
            {tree && animation ? (
              <animation.FloweringLogo className={classes.logo} growth={tree} />
            ) : (
              <GraffitiLogo className={classes.logo} />
            )}
          </Title>
          <UnstyledButton className={classes.icon} aria-label="Plant a tree" onClick={onPlant} />
        </div>
      </div>
    );
  };

  return (
    <>
      <EstateBackdrop ref={background} planted={planted} className={classes.background} />
      {active && animation ? (
        <animation.FloweringWordmark
          heading={heading}
          enabled={enabled}
          preview={preview}
          onSnapBack={onSnapBack}
        >
          {drawHeading}
        </animation.FloweringWordmark>
      ) : (
        drawHeading()
      )}
    </>
  );
}
