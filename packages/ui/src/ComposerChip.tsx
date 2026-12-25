import { Tooltip } from "@mantine/core";
import { CaretDownIcon } from "@phosphor-icons/react";
import type { ComponentPropsWithRef, ReactNode } from "react";

import classes from "./composerParts.module.css";

/**
 * A setting in a `Composer`'s bar, as a quiet chip that reads as something to change in one
 * click: an engine and account, an approval policy, the MCP servers. `caret` marks one that opens
 * a menu; `tip` says more on hover, like which account a chip names. Pass it as a `Menu.Target` or
 * `Popover.Target`.
 */
export function ComposerChip({
  icon,
  caret = false,
  tip,
  className,
  children,
  ...props
}: ComponentPropsWithRef<"button"> & {
  /** A 14px icon or mark before the words. */
  icon?: ReactNode | undefined;
  caret?: boolean | undefined;
  tip?: ReactNode | undefined;
  children: ReactNode;
}) {
  const chip = (
    <button
      type="button"
      {...props}
      className={className ? `${classes.chip} ${className}` : classes.chip}
    >
      {icon}
      <span className={classes.chipLabel}>{children}</span>
      {caret && <CaretDownIcon size={10} />}
    </button>
  );
  return tip ? <Tooltip label={tip}>{chip}</Tooltip> : chip;
}
