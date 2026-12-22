import { ScrollArea as MantineScrollArea } from "@mantine/core";
import * as React from "react";

const ScrollArea = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ children, ...props }, ref) => (
    <MantineScrollArea ref={ref} type="hover" scrollbarSize={8} {...props}>
      {children}
    </MantineScrollArea>
  ),
);

ScrollArea.displayName = "ScrollArea";

export { ScrollArea };
