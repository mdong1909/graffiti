import { Box, Code, Group, Highlight, Text, UnstyledButton } from "@mantine/core";
import type { ReactNode } from "react";

import { AppLink } from "./AppLink.tsx";
import { ReferenceLengthProvider } from "./ReferenceLengthProvider.tsx";
import { useSearchTerms } from "./SearchHighlight.tsx";
import { TimePlace } from "./timePlace.ts";

import classes from "./ResultRow.module.css";

export interface ResultRowProps {
  /** A 28px mark: an avatar, or a `ThemeIcon` with the kind's icon. */
  icon: ReactNode;
  title: string;
  /**
   * What else says which result this is: one phrase, or facts drawn as one ("FLOW-412, To Do"). A
   * fact that only repeats `label` is left out.
   */
  subtitle?: string | ReadonlyArray<string> | undefined;
  /** Drawn before the subtitle on its line, like a team's lead. */
  meta?: ReactNode | undefined;
  /** Beside the title, like a "Soon" badge. */
  badge?: ReactNode | undefined;
  /** What the result is, or how to get it, at the row's end. */
  label?: ReactNode | undefined;
  /** What types it, like `:fire:`, at the row's end in code type. It's cut before the title is. */
  code?: string | undefined;
  /** Something to do with the result, at the row's end. */
  action?: ReactNode | undefined;
  /** More about the result under its title and subtitle, like the lines of code it matched. */
  detail?: ReactNode | undefined;
  /**
   * Where the row leads, on a page of results: the row is the link, padded and lit on hover.
   * Leave it out in a dropdown, whose option draws both.
   */
  href?: string | undefined;
  /** Makes the row a button, padded and lit on hover like a linked one. */
  onClick?: (() => void) | undefined;
  /** For a button row while what it started is on its way. */
  disabled?: boolean | undefined;
}

/** A result's subtitle as one phrase, without a fact that says what `label` does at the row's end. */
function resultSubtitle(subtitle: ResultRowProps["subtitle"], label: ReactNode): string {
  const kind = typeof label === "string" ? label.toLowerCase() : null;
  return [subtitle ?? []]
    .flat()
    .filter((fact) => fact && fact.toLowerCase() !== kind)
    .join(", ");
}

/**
 * One result in a list someone searches or picks from: the search box and page, and the
 * editor's `/` and `@` menus. Its title and subtitle mark the words of the nearest
 * `SearchHighlight`. In a dropdown its option draws the hover; on a page, give it `href` (or
 * `onClick`) and the row is the link, with its own padding and hover, so no page wraps it in
 * another.
 */
export function ResultRow({
  icon,
  title,
  subtitle,
  meta,
  badge,
  label,
  code,
  action,
  detail,
  href,
  onClick,
  disabled,
}: ResultRowProps) {
  const highlight = useSearchTerms();
  const line = resultSubtitle(subtitle, label);
  const subtitleLine = line && (
    <Highlight size="xs" c="dimmed" lh={1.3} truncate highlight={[...highlight]}>
      {line}
    </Highlight>
  );
  const row = (
    // A row is tight: any reference in it draws compact.
    <ReferenceLengthProvider length="compact">
      <Group gap="sm" wrap="nowrap">
        {icon}
        <Box miw={0} style={{ flex: code === undefined ? 1 : "1 1 auto" }}>
          <Group gap={6} wrap="nowrap" align="baseline">
            <Highlight highlight={[...highlight]} size="sm" fw={500} lh={1.3} truncate>
              {title}
            </Highlight>
            {badge}
          </Group>
          {meta ? (
            <Group gap="xs" wrap="nowrap" lh={1.3} mt={2}>
              <span>{meta}</span>
              {subtitleLine}
            </Group>
          ) : (
            subtitleLine
          )}
          {detail && <Box mt={4}>{detail}</Box>}
        </Box>
        {typeof label === "string" ? (
          <Text size="xs" c="dimmed" style={{ flexShrink: 0 }}>
            {label}
          </Text>
        ) : (
          <TimePlace value="column">{label}</TimePlace>
        )}
        {code !== undefined && (
          <Code fz="xs" className={classes.code}>
            {code}
          </Code>
        )}
        {action}
      </Group>
    </ReferenceLengthProvider>
  );
  if (href !== undefined) {
    return (
      <AppLink href={href} className={classes.link}>
        {row}
      </AppLink>
    );
  }
  if (onClick) {
    return (
      <UnstyledButton className={classes.link} onClick={onClick} disabled={disabled}>
        {row}
      </UnstyledButton>
    );
  }
  return row;
}
