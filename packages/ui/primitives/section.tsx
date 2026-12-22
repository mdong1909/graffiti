import { Card, Group, Stack, Text, Title } from "@mantine/core";
import type { StackProps } from "@mantine/core";
import { useId } from "react";
import type { ReactNode } from "react";

import classes from "./section.module.css";

type SectionProps = {
  /** A short noun phrase in sentence case. Leave it out when the page's title already names it. */
  title?: ReactNode;
  /** A line under the heading. */
  description?: ReactNode;
  /** After the title: only what's news, or the total of a list cut short. */
  count?: number;
  /** At the heading's far end: a button or a link to more. */
  action?: ReactNode;
  /** Draws the content in a bordered card that divides its rows, as a settings page's are. */
  card?: boolean;
  id?: string;
  className?: string;
  "data-testid"?: string;
  children: ReactNode;
};

/**
 * Gravity's section: a quiet heading (13px, medium, dimmed) over its content. Every section on a
 * settings page is one, so the pages read the same. Stack several in `Sections`.
 */
export const Section = ({
  title,
  description,
  count,
  action,
  card = false,
  id,
  className,
  "data-testid": testId,
  children,
}: SectionProps) => {
  const headingId = useId();

  const heading = title !== undefined && (
    <Title order={2} size="h6" c="dimmed" fw={500} id={headingId} className={classes.heading}>
      {title}
      {count !== undefined && <span className={classes.count}>{count}</span>}
    </Title>
  );

  const head = action ? (
    <Group justify="space-between" gap="sm" wrap="nowrap">
      {heading || <span />}
      {action}
    </Group>
  ) : (
    heading
  );

  return (
    <Stack
      component="section"
      gap="var(--gravity-section-heading-gap)"
      id={id}
      aria-labelledby={heading ? headingId : undefined}
      className={className ? `${classes.root} ${className}` : classes.root}
      data-testid={testId}
    >
      {description ? (
        <Stack gap={4}>
          {head}
          <Text size="xs" c="dimmed">
            {description}
          </Text>
        </Stack>
      ) : (
        head
      )}

      {card ? (
        <Card p={0} className={classes.card}>
          {children}
        </Card>
      ) : (
        children
      )}
    </Stack>
  );
};

/** A page's sections, spaced by the theme's section gap. */
export const Sections = (props: Omit<StackProps, "gap">) => (
  <Stack {...props} gap="var(--gravity-section-gap)" />
);
