import { StatusDotOn } from "@graffiti/ui/StatusDot";
import type { ReactElement, ReactNode } from "react";

/**
 * The header's or sidebar's avatar with a blue dot on its corner while something in What's new is
 * new to the viewer. `avatar` is the avatar's size in pixels. The avatar stays mounted as the dot
 * comes and goes, so its photo isn't fetched again.
 */
export function WhatsNewDot({
  hasNew,
  avatar,
  children,
}: {
  hasNew: boolean;
  avatar: number;
  children: ReactNode;
}): ReactElement {
  return (
    <StatusDotOn color="blue" avatar={avatar} hidden={!hasNew}>
      {children}
    </StatusDotOn>
  );
}
