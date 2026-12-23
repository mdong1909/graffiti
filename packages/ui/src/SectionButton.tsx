import { Anchor, Group } from "@mantine/core";
import type { Icon } from "@phosphor-icons/react";
import type { ComponentPropsWithRef, ReactNode } from "react";

/**
 * A section's `action` that does something in place, like Plan a time or Set your hours: a
 * small icon and label in the link color, the size of a link to more, so the heading keeps its
 * usual height. Other props reach the button, so it can be a `Popover.Target`.
 */
export function SectionButton({
  icon: IconComponent,
  children,
  disabled = false,
  ...rest
}: Omit<ComponentPropsWithRef<"button">, "children" | "type"> & {
  icon: Icon;
  children: ReactNode;
}) {
  return (
    <Anchor
      {...rest}
      component="button"
      type="button"
      size="sm"
      disabled={disabled}
      style={{
        flexShrink: 0,
        ...(disabled && { opacity: 0.5, cursor: "default", textDecoration: "none" }),
      }}
    >
      <Group component="span" gap={4} wrap="nowrap">
        <IconComponent size={14} />
        <span>{children}</span>
      </Group>
    </Anchor>
  );
}
