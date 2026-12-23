import { Accordion } from "@mantine/core";
import { Children, isValidElement } from "react";
import type { ReactNode } from "react";

import classes from "./Overlay.module.css";

const CLASS_NAMES = {
  item: classes.sectionsItem,
  control: classes.sectionsControl,
  label: classes.sectionsLabel,
  icon: classes.sectionsIcon,
  chevron: classes.sectionsChevron,
  content: classes.sectionsContent,
};

/**
 * A long panel or dialog's sections, each an `OverlaySection` whose heading opens and closes it,
 * with a line between them. It opens on the first, and opening one closes the one that was open,
 * so the panel stays short; `multiple` lets several stay open, for a panel whose sections are read
 * side by side. Mantine's `Accordion` underneath gives the headings their keys (Tab, Enter or
 * Space, and the arrows between headings) and their ARIA.
 */
export function OverlaySections({
  multiple = false,
  children,
}: {
  multiple?: boolean | undefined;
  children: ReactNode;
}) {
  const first = firstTitle(children);
  if (multiple) {
    return (
      <Accordion multiple defaultValue={first === null ? [] : [first]} classNames={CLASS_NAMES}>
        {children}
      </Accordion>
    );
  }
  return (
    <Accordion defaultValue={first} classNames={CLASS_NAMES}>
      {children}
    </Accordion>
  );
}

/** The first section's title, which is its value. */
function firstTitle(children: ReactNode): string | null {
  for (const child of Children.toArray(children)) {
    if (isValidElement<{ title?: unknown }>(child) && typeof child.props.title === "string") {
      return child.props.title;
    }
  }
  return null;
}
