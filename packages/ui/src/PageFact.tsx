import { Text } from "@mantine/core";
import type { Icon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import classes from "./PageFact.module.css";

/**
 * One dimmed fact with an icon, like a location or an email address, on a page's side column or
 * a hover card. `mark` takes the icon's place for something drawn another way (a flag, a status
 * dot, a time-of-day icon), in the same 16px slot, so every fact's words start in one column. A
 * long fact wraps rather than clipping: phrases between words, and a single long word (an email
 * address) wherever it has to, with the icon beside its first line. A link inside is in the
 * text's color; leave its own color out.
 *
 * ```tsx
 * <PageFact icon={EnvelopeSimpleIcon}>ana@example.com</PageFact>
 * ```
 */
export function PageFact({
  icon: IconComponent,
  mark,
  title,
  children,
}: {
  icon?: Icon | undefined;
  mark?: ReactNode;
  /** A tip for the whole fact, like the original text it was read from. */
  title?: string | undefined;
  children: ReactNode;
}) {
  return (
    <Text size="sm" c="dimmed" component="div" className={classes.fact} title={title}>
      {(IconComponent || mark) && (
        <span className={classes.mark} data-plain={IconComponent ? true : undefined}>
          {IconComponent ? <IconComponent size={16} /> : mark}
        </span>
      )}
      <span className={classes.text}>{children}</span>
    </Text>
  );
}
