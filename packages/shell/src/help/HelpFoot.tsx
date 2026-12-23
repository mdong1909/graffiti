import { Group } from "@mantine/core";
import type { ReactNode } from "react";

import classes from "./Help.module.css";

/** Help's foot, under a rule: Send feedback, Debug details, and the app's own buttons. */
export function HelpFoot({ children }: { children: ReactNode }) {
  return (
    <Group gap="xs" className={classes.foot}>
      {children}
    </Group>
  );
}
