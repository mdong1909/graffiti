import { ACCENT_CLASS, accentStyle } from "@graffiti/shared/theme/color.ts";
import type { ToolColor } from "@graffiti/shared/theme/color.ts";
import { useCompany } from "@graffiti/ui/company";
import { Tooltip } from "@mantine/core";
import { ArrowLeftIcon } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { Link } from "@void/react";
import type { LinkProps } from "@void/react";
import { fbs } from "fbtee";
import type { ReactNode } from "react";

import { CompanyCobrand } from "./CompanyCobrand.tsx";
import type { AppConfig } from "./defineApp.ts";
import { EnvironmentMark, environmentTip, useAppEnvironment } from "./EnvironmentMark.tsx";
import { goBackTo } from "./goBackTo.ts";
import { useShownLinkActive, useShownUrl } from "./navigation.ts";
import { ToolMark } from "./ToolMark.tsx";
import type { ToolCopy } from "./tools.ts";

import classes from "./AppHeader.module.css";

/** The tool a page is in, as the header names it: a `BaseTool` fits. */
export interface AppHeaderTool {
  name: ToolCopy;
  icon: Icon;
  /** Its mark's color, as the sidebar tints the tool's entry. */
  color?: ToolColor | "gray" | undefined;
  /** Its home: the name links there. */
  href?: LinkProps["href"] | undefined;
  /** A tip on the name, so a tool's home needs no line saying what the tool is. */
  description?: ToolCopy | undefined;
  /**
   * Its home is a list that stays beside whatever is open from it (`SplitView`), so there's
   * somewhere to go back to only on a phone, where the two take turns.
   */
  listBeside?: boolean | undefined;
  /**
   * Whether the page has a way back to its home. By default every page but the home does; set it
   * where that's wrong, as on a page its home switches to and from.
   */
  back?: boolean | undefined;
}

export interface AppHeaderProps {
  /**
   * The app's mark, and its name if the mark doesn't spell it. With `app`, the header links it to
   * the app's homepage; without, it's drawn as given.
   */
  brand: ReactNode;
  /**
   * The app's `defineApp` config: the header links `brand` to its `home` ("/" by default), named
   * "<name>, Home", and the current page while that page is shown. There, an app with a company
   * (`CompanyProvider`) gets the cobrand after `brand`: "×" and the company's mark. In a demo or a
   * development build, `brand`'s first element, the mark, wears a small `EnvironmentMark`.
   *
   * @deprecated to leave out: pass it, and drop the link from `brand`. It will be required.
   */
  app?: Pick<AppConfig, "name" | "home"> | undefined;
  /** What the page is in, like the current tool's name, after a divider. Wins over `tool`. */
  title?: ReactNode | undefined;
  /**
   * The tool the page is in: drawn as the title, its icon and name linking to its home. On its
   * other pages (or as `tool.back` says) they start with an arrow, the page's one way back, so a page draws none of its own.
   */
  tool?: AppHeaderTool | undefined;
  /** After the tool's name, inside its link: a stage badge. */
  toolAside?: ReactNode | undefined;
  /** The middle, usually search. Hidden on phones, unless `centerWide` or `centerOnPhone`. */
  center?: ReactNode | undefined;
  /** A wider middle that stays on phones, like a homepage's status strip. */
  centerWide?: boolean | undefined;
  /**
   * On phones the middle stays and takes all the room it can: the tool is only its icon, and while
   * the cursor is in the middle, as in a search box, it has the whole header.
   */
  centerOnPhone?: boolean | undefined;
  /**
   * The title takes all the room the middle and the right end don't use, and the middle sits
   * beside the right end instead of centered: for an app whose titles are long paths, like a
   * breadcrumb, set once in its layout. Pages keep the same header, so nothing moves between
   * them.
   */
  wideTitle?: boolean | undefined;
  /** The right end: the page's buttons, notifications, and the account menu. */
  end?: ReactNode | undefined;
  /**
   * At the start of the right end, something the page reads fine without, like marks for the
   * services it uses. On a phone it shows only while the title has all the room it needs, so the
   * way back is never cut short for it.
   */
  spare?: ReactNode | undefined;
  /** A page is on its way: a sweep crosses the bottom edge after a short wait. */
  loading?: boolean | undefined;
  /**
   * Sits on the page's own background with no fill or bottom edge, as on a new tab page. Both
   * fade back in as the page scrolls, in browsers with scroll-driven animations.
   */
  transparent?: boolean | undefined;
  /**
   * Washes the header with an accent, as a project's page wears its project's: strongest at the
   * left, behind the page's mark, fading to a trace at the right. It's the theme's contrast-tested
   * `--graffiti-accent-wash-group`, so text and buttons stay readable, and only the background takes
   * it: the header's buttons keep their own colors. An identity accent or palette color by name,
   * or any CSS color, as `accentStyle` takes.
   */
  accent?: string | undefined;
}

/**
 * The bar across the top of every page: the app's mark and the page's title on the left, search in
 * the middle, and the app's buttons on the right, as three columns that keep the middle centered.
 * Its height is `--graffiti-header-height` (52px).
 */
export function AppHeader({
  brand,
  app,
  title,
  tool,
  toolAside,
  center,
  centerWide,
  centerOnPhone,
  wideTitle,
  end,
  spare,
  loading,
  transparent,
  accent,
}: AppHeaderProps) {
  const shownTitle =
    title !== undefined && title !== null ? (
      // One item in the row however many nodes it is, so a title's words keep their spaces.
      <span className={classes.title}>{title}</span>
    ) : (
      tool && <ToolTitle tool={tool} aside={toolAside} />
    );
  return (
    <header
      className={classes.header}
      data-window-edge="top"
      data-loading={loading ? "true" : undefined}
      data-transparent={transparent ? "true" : undefined}
      data-wide-title={wideTitle ? "true" : undefined}
      data-center-on-phone={centerOnPhone ? "true" : undefined}
    >
      {accent !== undefined && (
        <span
          className={`${classes.wash} ${ACCENT_CLASS}`}
          style={accentStyle(accent)}
          aria-hidden="true"
        />
      )}
      <div className={classes.start}>
        {app ? <HomeBrand app={app}>{brand}</HomeBrand> : brand}
        {shownTitle && (
          <>
            <span className={classes.divider} aria-hidden="true" />
            {shownTitle}
          </>
        )}
      </div>
      <div className={classes.center} data-wide={centerWide ? "true" : undefined}>
        {center}
      </div>
      <div className={classes.end}>
        {spare && <div className={classes.spare}>{spare}</div>}
        {end}
      </div>
    </header>
  );
}

/**
 * The app's mark as the way to its homepage, the current page while the homepage is shown, where
 * the company's mark joins it. Only there: on every other page the app's mark stands alone.
 */
function HomeBrand({
  app,
  children,
}: {
  app: NonNullable<AppHeaderProps["app"]>;
  children: ReactNode;
}) {
  const home = app.home ?? "/";
  const current = useShownLinkActive(home, { activeMatch: "exact" });
  // The company joins the mark on the homepage only. The link's label names it there, since a
  // label replaces what's inside the link, the cobrand's own words included.
  const company = useCompany();
  const cobrand = current ? company : null;
  const environment = useAppEnvironment();
  const link = (
    <Link
      href={home}
      className={classes.brand}
      aria-current={current ? "page" : undefined}
      aria-label={cobrand ? `${app.name} for ${cobrand.name}, Home` : `${app.name}, Home`}
    >
      {children}
      {cobrand && <CompanyCobrand company={cobrand} className={classes.cobrand} />}
    </Link>
  );
  return environment === null ? (
    link
  ) : (
    <>
      <Tooltip
        label={environmentTip(environment)}
        events={{ hover: true, focus: true, touch: true }}
        openDelay={400}
        multiline
        maw={280}
        position="bottom-start"
      >
        {link}
      </Tooltip>
      <EnvironmentMark environment={environment} />
    </>
  );
}

/**
 * The tool's mark and its name, as a link home when it has one. On any of its other pages an arrow
 * leads them: this is the page's one way back, to the home as it was left when that's where the
 * page was opened from (`goBackTo`).
 */
function ToolTitle({ tool, aside }: { tool: AppHeaderTool; aside: ReactNode }) {
  const { pathname } = useShownUrl();
  const back = tool.href !== undefined && (tool.back ?? pathname !== tool.href);
  const name = <span className={classes.toolName}>{tool.name()}</span>;
  const content = (
    <>
      {back && (
        <ArrowLeftIcon
          size={14}
          className={classes.back}
          data-phone-only={tool.listBeside || undefined}
          aria-label={fbs("Back to", "Before a tool’s name, on the header’s link back to its home")}
        />
      )}
      <ToolMark tool={tool} size="xs" />
      {tool.description ? (
        <Tooltip
          label={tool.description()}
          events={{ hover: true, focus: false, touch: true }}
          openDelay={400}
          multiline
          maw={280}
          position="bottom-start"
        >
          {name}
        </Tooltip>
      ) : (
        name
      )}
      {back && aside ? <span className={classes.stage}>{aside}</span> : aside}
    </>
  );
  const { href } = tool;
  return href ? (
    <Link
      href={href}
      className={classes.toolLink}
      onClick={back ? (event) => goBackTo(href, event) : undefined}
    >
      {content}
    </Link>
  ) : (
    <span className={classes.toolLabel}>{content}</span>
  );
}
