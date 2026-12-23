import { permalinkHref } from "@graffiti/shared/permalinks.ts";
import { AnchorHeading } from "@graffiti/ui/AnchorHeading";
import { CopyButton } from "@graffiti/ui/CopyButton";
import { Button, Group, Stack, Text, Title } from "@mantine/core";
import { ProhibitIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import classes from "./playground.module.css";

/**
 * The building blocks of a Graffiti UI section. A section is a `SectionHeader` and its `Entry`s;
 * an entry is one component, Mantine's or Graffiti's alike: its import line, one line on what it's
 * for, the props Graffiti uses, what it replaces, and a card with a labeled `Variant` cell per
 * state. Demos use obviously made-up data ("Namey McFakerson", example.com, FAKE-1234), never a
 * real person, branch, or pull request.
 */

/** The anchor an entry's chip in its section's header jumps to. */
export function entryAnchor(name: string): string {
  return `entry-${name.toLowerCase().replaceAll(/[^a-z0-9]+/g, "-")}`;
}

/**
 * A section's title, the one line on what it covers, and a chip per entry that jumps to it.
 * Long words (a path, a package name) wrap rather than overflow on a phone.
 */
export function SectionHeader({
  title,
  description,
  entries,
}: {
  title: string;
  description?: string;
  /** The section's entry names, in order, for the chips that jump to each. */
  entries?: ReadonlyArray<string>;
}) {
  return (
    <Stack gap={10} style={{ overflowWrap: "anywhere" }}>
      <Stack gap={2}>
        <Title order={1}>{title}</Title>
        {description && <Text c="dimmed">{description}</Text>}
      </Stack>
      {entries && entries.length > 1 && (
        <Group gap={6}>
          {entries.map((entry) => (
            <Button
              key={entry}
              component="a"
              href={permalinkHref(entryAnchor(entry))}
              variant="default"
              size="compact-sm"
              ff="monospace"
              fw={500}
            >
              {entry}
            </Button>
          ))}
        </Group>
      )}
    </Stack>
  );
}

/**
 * The line to copy for an entry: an import from a package entry (`@graffiti/…`, `@mantine/…`), or
 * the file for one of Graffiti's own.
 */
export function importLine(name: string, from: string): string {
  return from.startsWith("@") && /^[A-Za-z][\w.]*$/.test(name)
    ? `import { ${name.split(".")[0]} } from "${from}"`
    : from;
}

/** An import line with a button that copies it. */
export function ImportLine({ line }: { line: string }) {
  return (
    <span className={classes.origin}>
      {line}
      <CopyButton value={line} label="Copy import" size={24} variant="subtle" />
    </span>
  );
}

/**
 * One component: its name, the import line (copied with one click), one line on what it's for,
 * the props Graffiti uses, what it replaces, and a card with a cell per state. Each cell is as
 * wide as its demo needs, and states share a row only when they fit. `wide` puts every state on a
 * row of its own, for parts a page stacks one under another (rows, requests, a composer's states).
 */
export function Entry({
  name,
  from,
  imports,
  purpose,
  props,
  insteadOf,
  wide = false,
  children,
}: {
  name: string;
  /** The package entry it's imported from, or the file for one of Graffiti's own. Leave it out for an entry that lists several, each with its own import. */
  from?: string;
  /** The line to copy, when it isn't `import { name } from "from"` (a variant, a hook). */
  imports?: string;
  purpose: ReactNode;
  /** The props Graffiti uses, each with the values it takes or when to set it. */
  props?: ReadonlyArray<readonly [prop: string, use: string]>;
  /** What it replaces, so nobody builds it again: "a raw button with CSS of its own". */
  insteadOf?: string;
  wide?: boolean;
  children?: ReactNode;
}) {
  const line = imports ?? (from === undefined ? null : importLine(name, from));
  const anchor = entryAnchor(name);
  return (
    <Stack gap="sm" component="section" aria-labelledby={anchor}>
      <Stack gap={6}>
        <Group gap="sm" align="center" wrap="wrap">
          <AnchorHeading order={3} anchor={anchor} ff="monospace" fz="md">
            {name}
          </AnchorHeading>
          {line !== null && <ImportLine line={line} />}
        </Group>
        <Text size="sm" c="dimmed" maw={720}>
          {purpose}
        </Text>
        {props && (
          <Group gap="md" wrap="wrap">
            {props.map(([prop, use]) => (
              <Text key={prop} className={classes.prop}>
                <Text span inherit fw={600}>
                  {prop}
                </Text>{" "}
                <Text span inherit c="dimmed">
                  {use}
                </Text>
              </Text>
            ))}
          </Group>
        )}
        {insteadOf && (
          <Group gap={6} wrap="nowrap" align="flex-start">
            <ProhibitIcon size={14} className={classes.insteadIcon} aria-hidden />
            <Text size="sm" c="dimmed">
              Instead of {insteadOf}
            </Text>
          </Group>
        )}
      </Stack>
      {children && (
        <div className={classes.card}>
          <div className={classes.states} data-wide={wide || undefined}>
            {children}
          </div>
        </div>
      )}
    </Stack>
  );
}

/** One state of an entry, in its own cell under a label that names the state. */
export function Variant({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className={classes.state}>
      <span className={classes.stateLabel}>{label}</span>
      <div className={classes.stateBody}>{children}</div>
    </div>
  );
}

/** A titled group of Mantine components, for the sections not yet moved to `Entry`. */
export function Demo({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Stack gap="sm">
      <AnchorHeading order={3} size="sm" c="dimmed" fw={500}>
        {title}
      </AnchorHeading>
      {children}
    </Stack>
  );
}
