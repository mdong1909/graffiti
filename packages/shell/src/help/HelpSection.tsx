import { Group, Stack, Text } from "@mantine/core";
import type { ReactNode } from "react";

import classes from "./Help.module.css";

/** One part of Help's home: a small label, an optional action at its end, and what it lists. */
export function HelpSection({
  label,
  action,
  gap = 8,
  children,
}: {
  label: string;
  action?: ReactNode | undefined;
  gap?: number | undefined;
  children: ReactNode;
}) {
  const heading = <Text className={classes.label}>{label}</Text>;
  return (
    <Stack gap={gap}>
      {action ? (
        <Group justify="space-between">
          {heading}
          <div className={classes.action}>{action}</div>
        </Group>
      ) : (
        heading
      )}
      {children}
    </Stack>
  );
}
