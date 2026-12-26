import { Box } from "@mantine/core";
import type { Ref } from "react";

import { EstatePlan } from "./EstatePlan.tsx";
import type { PlanTree } from "./EstatePlan.tsx";

import classes from "./EstateBackdrop.module.css";

type EstateBackdropProps = {
  planted?: ReadonlyArray<PlanTree> | undefined;
  className?: string | undefined;
  ref?: Ref<HTMLDivElement> | undefined;
};

/**
 * The faint plan of the estate behind a page. It covers the nearest positioned ancestor, which has to be isolated
 * (`isolation: isolate`) so the plan stays behind that page's content and nothing else.
 */
export const EstateBackdrop = ({ planted, className, ref }: EstateBackdropProps) => (
  <Box
    ref={ref}
    className={className ? `${classes.backdrop} ${className}` : classes.backdrop}
    aria-hidden
  >
    <EstatePlan planted={planted} />
  </Box>
);
