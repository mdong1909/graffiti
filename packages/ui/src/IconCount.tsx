import type { Icon } from "@phosphor-icons/react";
import type { ComponentPropsWithRef } from "react";

import classes from "./IconCount.module.css";

/**
 * A small icon with how many: likes, comments, votes. The number sits on the line of the words
 * beside it and the icon centers on the number, in the color and size of the text around them. The
 * icon alone doesn't say what's counted, so `label` does, for screen readers: "2 comments". Leave
 * out one that counts nothing. A `Tooltip` can go around it.
 */
export function IconCount({
  icon: CountedIcon,
  count,
  label,
  ...props
}: {
  icon: Icon;
  count: number;
  /** The count and what's counted: "2 comments". */
  label: string;
} & Omit<ComponentPropsWithRef<"span">, "children" | "className" | "role" | "aria-label">) {
  return (
    <span {...props} className={classes.root} role="img" aria-label={label}>
      <CountedIcon size={13} aria-hidden />
      {count}
    </span>
  );
}
