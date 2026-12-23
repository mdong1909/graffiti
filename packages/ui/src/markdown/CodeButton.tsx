import { ActionIcon, Tooltip } from "@mantine/core";
import type { ReactNode } from "react";

/** A small icon button in a code view's header, corner, or Find panel, labeled by its tooltip. */
export function CodeButton({
  label,
  onClick,
  href,
  download,
  disabled = false,
  children,
}: {
  label: string;
  onClick?: (() => void) | undefined;
  /** Makes it a link, like Download's `data:` URL. */
  href?: string | undefined;
  download?: string | undefined;
  disabled?: boolean | undefined;
  children: ReactNode;
}) {
  const link = href ? { component: "a" as const, href, download } : { onClick };
  return (
    <Tooltip label={label} withArrow disabled={disabled}>
      <ActionIcon
        variant="subtle"
        color="gray"
        size="sm"
        aria-label={label}
        disabled={disabled}
        {...link}
      >
        {children}
      </ActionIcon>
    </Tooltip>
  );
}
