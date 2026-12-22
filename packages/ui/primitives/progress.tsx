import { Progress as MantineProgress } from "@mantine/core";
import * as React from "react";

type ProgressProps = React.HTMLAttributes<HTMLDivElement> & {
  value?: number | null;
};

const Progress = React.forwardRef<HTMLDivElement, ProgressProps>(({ value, ...props }, ref) => (
  <MantineProgress ref={ref} size="md" value={value ?? 0} {...props} />
));

Progress.displayName = "Progress";

export { Progress };
