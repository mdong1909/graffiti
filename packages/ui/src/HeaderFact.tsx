import { Badge } from "@mantine/core";
import type { ReactNode } from "react";

/**
 * A fact about what the page shows, as a quiet bordered chip in the header's middle: the host a
 * thread runs on, its engine and account. Lead with a mark that carries its state (a
 * `StatusDot` for a host that's on or off, an engine's icon at 13px), so the state shows without
 * opening anything. Facts read as facts, not buttons: a row of them stays lighter than the
 * buttons at the header's end. Pass them as `AppHeader`'s `center`, in a `Group gap={6}`.
 */
export function HeaderFact({ mark, children }: { mark?: ReactNode; children: ReactNode }) {
  return (
    <Badge variant="default" size="md" radius="md" leftSection={mark}>
      {children}
    </Badge>
  );
}
