import { Anchor, Box, Divider, Group, Stack, Text } from "@mantine/core";
import { Link } from "@void/react";
import type { ReactNode } from "react";

import rowClasses from "./LinkedRow.module.css";

/**
 * The layout person and team cards share, so the two line up the same way: a 48px avatar or mark
 * beside the name and its handle line, centered on them, then the card's own parts (a title, what
 * a team is about), then its facts under a divider, each a `PageFact` so their words start in one
 * column, then a footer. `PersonCardBody` and `TeamCardBody` draw it; use those.
 *
 * ```tsx
 * <IdentityCardLayout mark={<TeamMark team={team} size={48} />} name="Vite" href="/+vite"
 *   handle={<span>+vite</span>} facts={<PageFact icon={UsersIcon}>9 members</PageFact>} />
 * ```
 */
export function IdentityCardLayout({
  mark,
  name,
  href,
  handle,
  children,
  facts,
  footer,
}: {
  /** At 48px; `null` draws none. */
  mark: ReactNode;
  name: string;
  /** Where the name links; plain for something with no page, like someone who's left. */
  href?: string | null | undefined;
  /** The line under the name: a handle (`~ana`, `+vite`) and what follows it, each its own element. */
  handle: ReactNode;
  /** Between the header and the facts. */
  children?: ReactNode;
  /** One `PageFact` each, under a divider; nothing draws no divider. */
  facts?: ReactNode;
  /** Along the bottom, after the facts. */
  footer?: ReactNode;
}) {
  const title = (
    <Box miw={0} lh={1.3}>
      <CardTitle href={href}>{name}</CardTitle>
      <Group gap="xs" wrap="wrap" fz="xs" c="dimmed">
        {handle}
      </Group>
    </Box>
  );
  return (
    <Stack gap="sm">
      {mark ? (
        <Group gap="sm" wrap="nowrap" className={rowClasses.row}>
          {mark}
          {title}
        </Group>
      ) : (
        <Box className={rowClasses.row}>{title}</Box>
      )}
      {children}
      {facts && (
        <>
          <Divider />
          <Stack gap={6}>{facts}</Stack>
        </>
      )}
      {footer}
    </Stack>
  );
}

/** The card's name, linking to its page: in the app for a path, as a plain link for a URL. */
function CardTitle({ href, children }: { href: string | null | undefined; children: ReactNode }) {
  const props = { fw: 600, size: "md", c: "var(--mantine-color-text)" } as const;
  if (!href) {
    return (
      <Text {...props} component="p" m={0}>
        {children}
      </Text>
    );
  }
  return (
    <Anchor
      {...(href.startsWith("/") && { component: Link })}
      href={href}
      className={rowClasses.name}
      {...props}
    >
      {children}
    </Anchor>
  );
}
