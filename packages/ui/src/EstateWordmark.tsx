import { Title, UnstyledButton } from "@mantine/core";
import { useRef, useState } from "react";

import { EstateBackdrop } from "./EstateBackdrop.tsx";
import { plantTree } from "./EstatePlan.tsx";
import type { PlanTree } from "./EstatePlan.tsx";
import { GraffitiLogo } from "./GraffitiLogo.tsx";
import { prefersReducedMotion } from "./theme/reducedMotion.ts";

import classes from "./EstateWordmark.module.css";

/**
 * Graffiti's name as a page's heading, over a faint plan of the estate that covers the page. Pressing its
 * icon plants a tree on the plan, until there's no room for more and the next press clears them. The page
 * has to be positioned and isolated (`isolation: isolate`), so the plan covers it and stays behind it.
 */
export function EstateWordmark() {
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

  return (
    <>
      <EstateBackdrop ref={background} planted={planted} className={classes.background} />

      <div className={classes.wordmark}>
        <div
          className={classes.lockup}
          data-swaying={isSwaying || undefined}
          onAnimationEnd={() => setIsSwaying(false)}
        >
          <Title order={1} className={classes.title}>
            <GraffitiLogo className={classes.logo} />
          </Title>
          <UnstyledButton className={classes.icon} aria-label="Plant a tree" onClick={onPlant} />
        </div>
      </div>
    </>
  );
}
