import { UnstyledButton } from "@mantine/core";
import type { UnstyledButtonProps } from "@mantine/core";
import type { ComponentPropsWithoutRef, ReactElement } from "react";

import focus from "../chartFocus.module.css";
import classes from "./ChartButton.module.css";

export type ChartButtonProps = UnstyledButtonProps &
  Omit<ComponentPropsWithoutRef<"button">, keyof UnstyledButtonProps>;

/**
 * A button drawn as part of a chart: a legend's toggle, a change's chip, a row's name. It's Mantine's
 * `UnstyledButton` without Mantine's focus ring, focused with the ring a chart draws instead.
 */
export function ChartButton({ className, ...props }: ChartButtonProps): ReactElement {
  return (
    <UnstyledButton
      unstyled
      {...props}
      className={[classes.button, focus.ring, className].filter(Boolean).join(" ")}
    />
  );
}
