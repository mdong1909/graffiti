import { linkAttributes } from "@graffiti/shared/links.ts";
import { toolColorVars } from "@graffiti/shared/theme/color.ts";
import type { ToolColor } from "@graffiti/shared/theme/color.ts";
import type { Icon } from "@phosphor-icons/react";
import { Link } from "@void/react";
import type { LinkProps } from "@void/react";
import type { HTMLAttributes, ReactNode } from "react";

import { useShownLinkActive } from "./navigation.ts";

import classes from "./TabBar.module.css";

/**
 * The sidebar's most-used entries along the bottom on phones, where the sidebar is hidden.
 * Five tabs fit any phone.
 */
export function TabBar({ children, className, ...rest }: HTMLAttributes<HTMLElement>) {
  return (
    <nav
      {...rest}
      className={className ? `${classes.bar} ${className}` : classes.bar}
      data-window-edge="bottom"
    >
      {children}
    </nav>
  );
}

export interface TabBarLinkProps {
  href: LinkProps["href"];
  name: string;
  icon: Icon;
  /** The color its icon takes while it's the page shown. Leave it out for Home and Search. */
  color?: ToolColor | undefined;
  /** `exact` for Home; `prefix`, the default, for a tool and every page under it. */
  activeMatch?: "exact" | "prefix" | undefined;
  /** Not built yet: it sits back until it's the page shown. */
  soon?: boolean | undefined;
  /** Wraps the icon, to mark it: an unread dot. */
  mark?: ((icon: ReactNode) => ReactNode) | undefined;
  /** When its page starts loading before it's opened, as `Link` takes it. */
  prefetch?: LinkProps["prefetch"];
}

/** One tab. It's active for the page shown, or the one on its way after a tap. */
export function TabBarLink({
  href,
  name,
  icon: TabIcon,
  color,
  activeMatch = "prefix",
  soon = false,
  mark,
  prefetch,
}: TabBarLinkProps) {
  const active = useShownLinkActive(href, { activeMatch });
  const icon = <TabIcon size={22} weight={active ? "duotone" : "regular"} />;
  return (
    <Link
      href={href}
      // Another site, like another Void app's tool, opens in a new tab; Void leaves its click alone.
      {...linkAttributes(href)}
      activeMatch={activeMatch}
      prefetch={prefetch}
      className={classes.tab}
      data-active={active || undefined}
      data-soon={soon || undefined}
      style={color ? toolColorVars(color) : undefined}
    >
      <span className={classes.icon}>{mark ? mark(icon) : icon}</span>
      <span className={classes.label}>{name}</span>
    </Link>
  );
}
