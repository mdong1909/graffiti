import { Anchor, Group } from "@mantine/core";
import type { Icon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import { ResultLink } from "./search/ResultLink.tsx";

/** @deprecated Import `Section` from `src/client/Section`. */
export { Section } from "./Section.tsx";

/** Layout pieces shared by the profile and team pages. */

/**
 * A section's `action` that leads somewhere more of it lives, like the org chart beside Direct
 * reports or a team's wiki space beside Wiki: a small icon and label at the heading's end.
 */
export function SectionLink({
  href,
  icon: IconComponent,
  children,
}: {
  href: string;
  icon: Icon;
  children: ReactNode;
}) {
  return (
    <Anchor component={ResultLink} href={href} size="sm" style={{ flexShrink: 0 }}>
      <Group component="span" gap={4} wrap="nowrap">
        <IconComponent size={14} />
        {children}
      </Group>
    </Anchor>
  );
}
