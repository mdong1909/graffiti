import { AppLink } from "@graffiti/ui/AppLink";
import { Anchor, Text } from "@mantine/core";
import type { ReactNode } from "react";

import classes from "./PageHeadingChip.module.css";

/**
 * Something a page's heading involves, in its row of chips (`involves` on `DetailPage` and an
 * app's entity heading): a service, a place, a priority, a count. Its mark leads, then its name in
 * the text's color, linking to its page when it has one. A person or a team isn't a chip: pass
 * `PersonName size="sm"` or `TeamName mark size="sm"`, which link with their hover cards.
 *
 * ```tsx
 * <PageHeadingChip mark={<Mark color={service.color} icon={service.icon} size="xs" />} href={href}>
 *   routing-config
 * </PageHeadingChip>
 * ```
 */
export function PageHeadingChip({
  mark,
  href,
  children,
}: {
  /** A `Mark` at `xs`, a 16px icon, or a 16px mark of its own (`PriorityMark`). */
  mark: ReactNode;
  /** Its page, in the app or on another site; left out, the chip is plain text. */
  href?: string | undefined;
  children: ReactNode;
}) {
  const content = (
    <>
      <span className={classes.mark}>{mark}</span>
      <span className={classes.text}>{children}</span>
    </>
  );
  return href ? (
    <Anchor
      component={AppLink}
      href={href}
      size="sm"
      c="var(--mantine-color-text)"
      underline="never"
      className={classes.chip}
    >
      {content}
    </Anchor>
  ) : (
    <Text span size="sm" className={classes.chip}>
      {content}
    </Text>
  );
}
