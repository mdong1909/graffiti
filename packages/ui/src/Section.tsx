import { Card, Group, Stack, Text } from "@mantine/core";
import type { Icon } from "@phosphor-icons/react";
import { useContext, useId } from "react";
import type { ReactNode } from "react";

import { AnchorHeading } from "./AnchorHeading.tsx";
import { AnchorMenu } from "./AnchorMenu.tsx";
import { EditSurface } from "./EditSurface.tsx";
import { PlaceholderText, usePagePlaceholder, usePlaceholder } from "./loading/Placeholder.tsx";
import { sectionAnchor, SectionLinks, useAnchorChecks } from "./sectionAnchor.ts";

import classes from "./Section.module.css";

/**
 * A titled part of a page: a quiet heading (13px, medium, dimmed), then its content, spaced by
 * the theme's `--graffiti-section-heading-gap`. Every section heading in the app is this one, so
 * a page, the homepage, a settings page, and a form read the same.
 *
 * Its title is a short noun phrase in sentence case, with no detail after a middle dot and no
 * number written into it; a page with one section, which the page's title already names, leaves
 * it off. `count` sits after the title, only when the number is news (unread, waiting on you, new
 * since the last visit) or the list is cut short and it says how many there are in all; never
 * beside a list that shows every row.
 *
 * Given `href` (or `onClick`) the heading is the way to the whole thing, with a caret, rather
 * than a separate "See all" link. `action` and then `source` (where the content comes from, a link
 * to the original) sit at the heading's far end. `card` puts the content in a bordered card that
 * divides its rows, as a settings page's are; for children that are cards of their own, leave it
 * out and stack them.
 *
 * `raised` lifts it onto the raised surface Edit profile uses (`EditSurface`), for a section
 * working in a mode of its own, in place, like planning a time; nothing inside moves. Pass it
 * whether or not the mode is on, so the content isn't drawn again when it starts, and pair it
 * with `SectionModeAction` in `action`.
 *
 * Every section can be linked to: its `id` is its title as a slug (`Your team` → `your-team`)
 * unless it's given one. So a count goes in `count`, never the title, and a title that isn't text
 * needs an `id`. Its heading is an `AnchorHeading`, which links to the section: clicking it puts
 * the id in the URL's hash, with a link mark shown on hover and focus, and a heading that's already
 * a link keeps it, with the mark beside it as the section's link. A right-click anywhere in the
 * section copies the link. A page loaded with the hash scrolls to the section once it renders,
 * however late (Void's own hash scrolling, under the theme's `scroll-margin-top`). In development,
 * an id on the page twice, or a section that can't be linked to, logs an error. In a page's
 * preview (`Placeholder page`) it has no id and its heading no link, since the loaded page,
 * drawn beside it for a moment as it comes in, carries them; a section's own loading state keeps
 * them.
 */
export function Section(
  props: {
    /**
     * The section's anchor, for two sections on a page with one title; its title as a slug when
     * left out. Its heading is `${id}-heading`.
     */
    id?: string | undefined;
    /** Leave it out for a group with no heading, like a form's first fields. */
    title?: ReactNode | undefined;
    /** Makes the heading a link to the whole thing. */
    href?: string | undefined;
    /** Makes the heading a button, for a whole thing that opens in place. */
    onClick?: (() => void) | undefined;
    /**
     * How many there are, after the title: only what's news, or the total of a list cut short.
     * Inside a `Placeholder`, pass `count={data?.count}`: `undefined` there draws a short bar
     * until it's known.
     */
    count?: number | undefined;
    /**
     * After the title and its count: a state of the whole section, like New, or whose it is. It's
     * beside the heading and not in it, so it can hold links of its own.
     */
    badge?: ReactNode;
    /** Before the title, as the section's entry in a list of them shows it. */
    icon?: Icon | undefined;
    /** A CSS color for the icon, for a section that asks for attention. */
    iconColor?: string | undefined;
    /** A line under the heading. */
    description?: ReactNode | undefined;
    /** At the heading's far end: a link to more, a button. */
    action?: ReactNode | undefined;
    /** After `action`: where the content comes from, as a link to the original. */
    source?: ReactNode | undefined;
    card?: boolean | undefined;
    /** Lifted onto a raised surface, while the section works in a mode of its own. */
    raised?: boolean | undefined;
    className?: string | undefined;
    children: ReactNode;
  } & { [attribute: `data-${string}`]: string | undefined },
) {
  const {
    id,
    title,
    href,
    onClick,
    count,
    badge,
    icon: SectionIcon,
    iconColor,
    description,
    action,
    source,
    card = false,
    raised,
    className,
    children,
    ...data
  } = props;
  const linked = useContext(SectionLinks);
  const placeholder = usePlaceholder();
  const preview = usePagePlaceholder();
  // A page's preview leaves the id to the loaded page, which it sits beside for a moment.
  const anchor = preview ? undefined : linked ? sectionAnchor(id, title) : id;
  const generatedId = useId();
  const headingId = `${anchor ?? generatedId}-heading`;
  // The heading checks its anchor; a section with none still has its id checked.
  useAnchorChecks(title === undefined ? anchor : undefined, false);
  const link = linked ? anchor : undefined;
  const name = typeof title === "string" ? title : undefined;
  // Inside a `Placeholder`, a count passed as `undefined` is one not known yet: a short bar.
  const countPending = placeholder && count === undefined && "count" in props;
  const text =
    count === undefined && !countPending ? (
      title
    ) : (
      <span>
        {title}
        <span className={classes.count}>
          <PlaceholderText width="2ch">{count}</PlaceholderText>
        </span>
      </span>
    );
  const named = title !== undefined && (
    <AnchorHeading
      order={2}
      size="h6"
      c="dimmed"
      fw={500}
      anchor={anchor}
      id={headingId}
      label={name}
      href={href}
      onClick={onClick}
      icon={SectionIcon}
      iconColor={iconColor}
    >
      {text}
    </AnchorHeading>
  );
  const heading =
    named && badge ? (
      // A linked heading ends in the room its mark takes on hover.
      <Group gap={link ? 0 : 8} wrap="nowrap" className={classes.badged}>
        {named}
        {badge}
      </Group>
    ) : (
      named
    );
  const head =
    action || source ? (
      <Group justify="space-between" gap="sm" wrap="nowrap">
        {heading || <span />}
        <Group gap="md" wrap="nowrap">
          {action}
          {source}
        </Group>
      </Group>
    ) : (
      heading
    );
  const section = (
    <Stack
      component="section"
      gap="var(--graffiti-section-heading-gap)"
      id={anchor}
      aria-labelledby={heading ? headingId : undefined}
      className={className ? `${classes.root} ${className}` : classes.root}
      {...data}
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
  const linkable = link ? (
    <AnchorMenu anchor={link} {...(name !== undefined && { label: name })}>
      {section}
    </AnchorMenu>
  ) : (
    section
  );
  return raised === undefined ? linkable : <EditSurface active={raised}>{linkable}</EditSurface>;
}
