import { Divider } from "@mantine/core";
import * as React from "react";

type SeparatorProps = React.HTMLAttributes<HTMLDivElement> & {
  orientation?: "horizontal" | "vertical";
  /** A decorative separator is hidden from assistive technology, as in Radix. */
  decorative?: boolean;
};

const Separator = React.forwardRef<HTMLDivElement, SeparatorProps>(
  ({ orientation = "horizontal", decorative = true, ...props }, ref) => (
    <Divider
      ref={ref}
      orientation={orientation}
      role={decorative ? "none" : "separator"}
      aria-orientation={decorative ? undefined : orientation}
      {...props}
    />
  ),
);

Separator.displayName = "Separator";

export { Separator };
