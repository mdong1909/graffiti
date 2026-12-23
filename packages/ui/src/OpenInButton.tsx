import { ActionIcon, Button, Tooltip } from "@mantine/core";
import { ArrowUpRightIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import { AppLink } from "./AppLink.tsx";

/** What someone goes to another app or service to do: open the same thing there, or reply. */
type OpenInVerb = "Open" | "Reply";

/** The words for a link out to another service, chosen once: "Open in Jira". */
export function openInLabel(name: string, verb: OpenInVerb = "Open"): string {
  return `${verb} in ${name}`;
}

/**
 * A link out to the same thing in the service it comes from, the same everywhere: the service's
 * mark, "Open in {name}", and an outbound arrow, opening in a new tab. `iconOnly` draws just the
 * mark, with the words as its tooltip and label, for rows with no room for them. `verb="Reply"`
 * is where a reply box would be, for a conversation only the service can add to. A public site
 * whose links read better in words of their own ("Read on the blog") passes `label` instead of
 * `name`, never one that starts with "Open in". With `href` not known yet (a page drawn before its
 * data, inside a `Placeholder`), it's the same button, disabled, so it holds its place.
 */
export function OpenInButton({
  href,
  mark,
  iconOnly = false,
  ...words
}: {
  /** Where it opens; `undefined` while that isn't known. */
  href: string | undefined;
  /** The service's mark at 14px, in its color. */
  mark: ReactNode;
  iconOnly?: boolean | undefined;
} & (
  | {
      /** The service's name: "Jira", "Backstage". */
      name: string;
      verb?: OpenInVerb | undefined;
    }
  | { label: string }
)) {
  const label = "label" in words ? words.label : openInLabel(words.name, words.verb);
  if (iconOnly) {
    const icon = {
      variant: "subtle",
      color: "gray",
      size: "sm",
      "aria-label": label,
      children: mark,
    } as const;
    return (
      <Tooltip label={label}>
        {href === undefined ? (
          <ActionIcon {...icon} disabled />
        ) : (
          <ActionIcon {...icon} component={AppLink} href={href} />
        )}
      </Tooltip>
    );
  }
  const button = {
    size: "xs",
    variant: "default",
    // In a column, it keeps to its words rather than stretching across.
    w: "fit-content",
    leftSection: mark,
    rightSection: (
      <ArrowUpRightIcon size={12} weight="bold" color="var(--mantine-color-dimmed)" aria-hidden />
    ),
    children: label,
  } as const;
  return href === undefined ? (
    <Button {...button} disabled />
  ) : (
    <Button {...button} component={AppLink} href={href} />
  );
}
