import { Text } from "@mantine/core";
import type { ReactNode } from "react";

/** Says why a cell has nothing, "Not priced", rather than leaving it blank. */
export const NoValue = ({ children }: { children: ReactNode }) => (
  <Text size="sm" c="dimmed">
    {children}
  </Text>
);
