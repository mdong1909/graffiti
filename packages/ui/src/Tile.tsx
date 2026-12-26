import { EXTERNAL_LINK, isExternalHref } from "@graffiti/shared/links.ts";
import { Card, Tooltip } from "@mantine/core";
import { ArrowUpRightIcon } from "@phosphor-icons/react";
import { Link } from "@void/react";
import type { LinkProps } from "@void/react";
import type { CSSProperties, MouseEvent, ReactElement, ReactNode } from "react";

import { InsideLink } from "./InsideLink.tsx";
import { PlaceholderText } from "./loading/Placeholder.tsx";

import classes from "./Tile.module.css";

/**
 * A way into something: its `Mark` (or an avatar), its name, and a line under it. As a `row` it's
 * the homepage's tile, Help's, and search's tool grid; `stacked` puts a large mark above the
 * name for a grid of tools. Bordered by default, plain inside a dropdown. `soon` dashes it, with
 * its mark kept in full color, for something not built yet. Lay several out with `Tiles`.
 *
 * `end` sits at its end, after the name: who's on call, a pipeline's state. `footer` runs under
 * the mark and name, across the tile: a sparkline, a button. The tile's link
 * then covers it from behind, so the whole tile still opens, while what's in the footer answers
 * hover, taps, and focus of its own.
 *
 * It opens where its href says: another site in a new tab, with an arrow at its end, and the
 * app's own page through the router. Without `href` but with `onClick` it's a button, for
 * something that opens in a `Dialog` rather than a page of its own, like a catalog entry.
 * With neither it's only the tile's face, for a control that is itself the link, like a
 * combobox option, which draws the hover and selection.
 *
 * It's Mantine's `Card` rendered as the link, so its edge, corner, and background come from the
 * theme's Card; `Tile.module.css` only lays out the mark and text and adds hover.
 *
 * Inside a `Placeholder`, a `name` of `undefined` (not known yet) draws a bar in its place: give
 * it a `PlaceholderShape` for its mark, a `PlaceholderText` for its meta, and no `href`.
 */
export function Tile({
  href,
  mark,
  name,
  meta,
  badge,
  layout = "row",
  metaLines = layout === "stacked" ? 2 : 1,
  bordered = true,
  soon = false,
  title,
  style,
  onClick,
  wrap,
  end,
  footer,
}: {
  href?: LinkProps["href"] | undefined;
  /** A `Mark` at `sm` (`lg` when stacked), or an avatar or team mark, which bring their own. */
  mark: ReactNode;
  /** `undefined` while it isn't known. */
  name: string | undefined;
  meta?: ReactNode | undefined;
  /** Beside the name, or under it where both don't fit: a stage badge. */
  badge?: ReactNode | undefined;
  layout?: "row" | "stacked" | undefined;
  /**
   * How many lines `meta` wraps to before it's cut: one in a row and two stacked by default. At
   * two, a long name wraps too.
   */
  metaLines?: 1 | 2 | undefined;
  bordered?: boolean | undefined;
  soon?: boolean | undefined;
  /** A longer description, shown on hover. */
  title?: string | undefined;
  style?: CSSProperties | undefined;
  /**
   * @deprecated The href decides: an absolute `http(s)` URL opens in a new tab, and anything else
   * through the router. This is ignored; remove it.
   */
  external?: boolean | undefined;
  /**
   * Runs before the router follows the link; prevent its default to handle the click. Without
   * `href`, the tile is a button that runs it.
   */
  onClick?: ((event: MouseEvent<HTMLElement>) => void) | undefined;
  /** Wraps the tile's link, e.g. in a person's or team's hover card. */
  wrap?: ((tile: ReactElement) => ReactNode) | undefined;
  /** At the tile's end, after its name: who's on call, a pipeline's state. */
  end?: ReactNode | undefined;
  /** Under the mark and name, across the tile, above its link: a sparkline, a button. */
  footer?: ReactNode | undefined;
}) {
  const external = href !== undefined && isExternalHref(href);
  const shared = {
    className: classes.tile,
    withBorder: bordered || soon,
    "data-layout": layout,
    "data-lines": metaLines,
    "data-plain": bordered ? undefined : true,
    "data-soon": soon || undefined,
    style,
  };
  const content = (
    <InsideLink>
      {mark}
      <span className={classes.text}>
        <span className={classes.name}>
          <span className={classes.nameText}>
            <PlaceholderText width={100}>{name}</PlaceholderText>
          </span>
          {badge && <span className={classes.badge}>{badge}</span>}
        </span>
        {meta && <span className={classes.meta}>{meta}</span>}
      </span>
      {end && <span className={classes.trail}>{end}</span>}
      {external && <ArrowUpRightIcon size={12} className={classes.end} />}
    </InsideLink>
  );
  let tile: ReactElement;
  if (footer !== undefined) {
    // The face is the link, stretched over the whole card (`.link::after`); the footer sits
    // above it, so its own controls work and the rest of the tile still opens.
    const face =
      href === undefined ? (
        onClick ? (
          <button type="button" className={`${classes.face} ${classes.link}`} onClick={onClick}>
            {content}
          </button>
        ) : (
          <span className={classes.face}>{content}</span>
        )
      ) : external ? (
        <a
          className={`${classes.face} ${classes.link}`}
          href={href}
          {...EXTERNAL_LINK}
          aria-label={`${name} (opens in a new tab)`}
          onClick={onClick}
        >
          {content}
        </a>
      ) : (
        <Link className={`${classes.face} ${classes.link}`} href={href} onClick={onClick}>
          {content}
        </Link>
      );
    tile = (
      <Card component="div" {...shared} data-footer>
        {face}
        <div className={classes.footer}>{footer}</div>
      </Card>
    );
  } else if (href === undefined && onClick) {
    tile = (
      <Card component="button" type="button" {...shared} onClick={onClick}>
        {content}
      </Card>
    );
  } else if (href === undefined) {
    tile = (
      <Card component="span" {...shared}>
        {content}
      </Card>
    );
  } else if (external) {
    tile = (
      <Card
        component="a"
        {...shared}
        href={href}
        {...EXTERNAL_LINK}
        aria-label={`${name} (opens in a new tab)`}
        onClick={onClick}
      >
        {content}
      </Card>
    );
  } else {
    tile = (
      <Card component={Link} {...shared} href={href} onClick={onClick}>
        {content}
      </Card>
    );
  }
  if (wrap) {
    return wrap(tile);
  }
  return title ? (
    <Tooltip label={title} openDelay={500} multiline maw={240}>
      {tile}
    </Tooltip>
  ) : (
    tile
  );
}
