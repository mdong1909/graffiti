import { Accordion } from "@mantine/core";
import type { Icon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

/**
 * One of `OverlaySections`: a heading with its icon and a short noun as its `title`, which opens
 * and closes the settings under it. The title is also its value, so each is unique in its panel.
 */
export function OverlaySection({
  title,
  icon: SectionIcon,
  children,
}: {
  title: string;
  icon: Icon;
  children: ReactNode;
}) {
  return (
    <Accordion.Item value={title}>
      <Accordion.Control icon={<SectionIcon size={16} aria-hidden />}>{title}</Accordion.Control>
      <Accordion.Panel>{children}</Accordion.Panel>
    </Accordion.Item>
  );
}
