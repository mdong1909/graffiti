import { WarningCircleIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import { AvatarBadge } from "./AvatarBadge.tsx";

/** A 28px mark with a warning tucked on it: what this is about, and that it isn't all here. */
export function WarnedMark({ children }: { children: ReactNode }) {
  return (
    <AvatarBadge
      avatar={28}
      kind="logo"
      badge={<WarningCircleIcon weight="fill" style={{ color: "var(--mantine-color-orange-6)" }} />}
    >
      {children}
    </AvatarBadge>
  );
}
