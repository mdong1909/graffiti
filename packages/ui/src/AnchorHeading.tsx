import { permalinkHref } from "@graffiti/shared/permalinks.ts";
import { Title } from "@mantine/core";
import type { TitleOrder, TitleProps } from "@mantine/core";
import { CaretRightIcon, LinkSimpleIcon } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { Link } from "@void/react";
import { useContext } from "react";
import type { ReactNode } from "react";

import { AnchorMenu } from "./AnchorMenu.tsx";
import { AppLink } from "./AppLink.tsx";
import { usePagePlaceholder, usePlaceholder } from "./loading/Placeholder.tsx";
import { usePermalinkTarget } from "./permalink.ts";
import { sectionAnchor, SectionLinks, useAnchorChecks } from "./sectionAnchor.ts";

import classes from "./AnchorHeading.module.css";

/** Turns anchors off for what's inside, where a link can't open it: a modal, a panel. */
export { SectionLinks } from "./sectionAnchor.ts";

/**
 * A heading a link can point to: every heading someone might share a link to is this one, so they
 * all link the same way. It's Mantine's `Title`, so it takes `order` and `Title`'s style props
 * for its look, and its anchor is its text as a slug (`Your team` → `your-team`) unless it's
 * given one.
 *
 * Clicking it puts the anchor in the URL's hash without adding a history entry, with a link mark
 * shown on hover and focus. Given `href` (or `onClick`), the heading is a way to something else,
 * with a caret, and the mark beside it is the anchor's link. Its right-click menu has Copy link to
 * section. A page loaded with the hash scrolls to it once it renders, however late, and lights the
 * heading as every permalink's target is lit (`usePermalinkTarget`).
 *
 * The heading carries the anchor as its `id`, unless an element around it does, like a `Section`,
 * which passes the heading an `id` of its own. Inside `SectionLinks value={false}` (a form in a
 * modal, the Help panel) it's a plain heading, and so it is in a page's preview
 * (`Placeholder page`), leaving the anchor to the loaded page beside it. In development, an anchor on the page twice, or a
 * heading that should be linked to and can't be, logs an error.
 */
export function AnchorHeading({
  anchor: given,
  order = 2,
  id,
  label,
  href,
  onClick,
  icon: HeadingIcon,
  iconColor,
  className,
  children,
  ...title
}: Omit<TitleProps, "order" | "id" | "children"> & {
  /** The hash it links to; its text as a slug when left out. A heading that isn't text needs one. */
  anchor?: string | undefined;
  order?: TitleOrder | undefined;
  /** The heading's own id, when an element around it carries the anchor; `anchor` when left out. */
  id?: string | undefined;
  /** What it names, for its mark's label and its menu, when its text isn't a plain string. */
  label?: string | undefined;
  /** Makes the heading a link to something else, with the anchor's mark beside it. */
  href?: string | undefined;
  /** Makes the heading a button, for something that opens in place. */
  onClick?: (() => void) | undefined;
  /** Before the text. */
  icon?: Icon | undefined;
  /** A CSS color for the icon. */
  iconColor?: string | undefined;
  children: ReactNode;
}) {
  const linked = useContext(SectionLinks);
  const placeholder = usePlaceholder();
  const preview = usePagePlaceholder();
  // A page's preview leaves the anchor to the loaded page beside it.
  const anchor = preview ? undefined : sectionAnchor(given, children);
  const link = linked ? anchor : undefined;
  useAnchorChecks(linked ? anchor : given, linked && !placeholder);
  const lit = usePermalinkTarget(link ?? "");
  const name = label ?? (typeof children === "string" ? children : undefined);
  const mark = <LinkSimpleIcon size="0.9em" weight="bold" className={classes.mark} aria-hidden />;
  // One run beside the icon, mark, or caret, so a title of several nodes keeps its spaces.
  const words = <span>{children}</span>;
  const content =
    href || onClick ? (
      <>
        <HeadingLink href={href} onClick={onClick}>
          {words}
        </HeadingLink>
        {link && (
          <AnchorLink
            anchor={link}
            className={classes.anchor}
            aria-label={name ? `Link to ${name}` : "Link to section"}
          >
            {mark}
          </AnchorLink>
        )}
      </>
    ) : link ? (
      <AnchorLink anchor={link} className={classes.link}>
        {words}
        {mark}
      </AnchorLink>
    ) : HeadingIcon ? (
      words
    ) : (
      children
    );
  const heading = (
    <Title
      order={order}
      id={id ?? link}
      ref={link ? lit.ref : undefined}
      className={[classes.heading, link && lit.className, className].filter(Boolean).join(" ")}
      data-icon={HeadingIcon ? true : undefined}
      data-permalink-target={link ? lit["data-permalink-target"] : undefined}
      {...title}
    >
      {HeadingIcon && (
        <HeadingIcon size={16} {...(iconColor !== undefined && { color: iconColor })} aria-hidden />
      )}
      {content}
    </Title>
  );
  return link ? (
    <AnchorMenu anchor={link} {...(name !== undefined && { label: name })}>
      {heading}
    </AnchorMenu>
  ) : (
    heading
  );
}

/**
 * A link to the anchor's own hash. Void's `Link` replaces the history entry rather than adding
 * one, so Back leaves the page, and scrolls to the anchor. Nothing to prefetch: it's this page,
 * and it isn't marked as the current page, which every one of them would be.
 */
function AnchorLink({
  anchor,
  className,
  "aria-label": ariaLabel,
  children,
}: {
  anchor: string;
  className: string | undefined;
  /** For a mark with no text of its own. */
  "aria-label"?: string;
  children: ReactNode;
}) {
  return (
    <Link
      href={permalinkHref(anchor)}
      replace
      prefetch={false}
      className={className}
      aria-label={ariaLabel}
      aria-current={undefined}
      data-void-active={undefined}
    >
      {children}
    </Link>
  );
}

/**
 * The heading as a way to something else ("Your team ›"): the heading's own text with a caret,
 * brightening on hover. Given `onClick` instead of `href`, it's a button.
 */
function HeadingLink({
  href,
  onClick,
  children,
}: {
  href?: string | undefined;
  onClick?: (() => void) | undefined;
  children: ReactNode;
}) {
  const content = (
    <>
      {children}
      <CaretRightIcon size="0.8em" weight="bold" className={classes.caret} />
    </>
  );
  return href ? (
    <AppLink href={href} className={classes.link}>
      {content}
    </AppLink>
  ) : (
    <button type="button" className={classes.link} onClick={onClick}>
      {content}
    </button>
  );
}
