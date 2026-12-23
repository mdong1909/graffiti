import { ACCENT_CLASS, accentStyle } from "@graffiti/shared/theme/color.ts";
import { Box } from "@mantine/core";
import type { BoxProps } from "@mantine/core";
import { useLayoutEffect } from "react";
import type { ReactNode } from "react";

/**
 * Gives a page its accent from one color, a person's or a team's: every control without a `color`
 * takes it (buttons, checkboxes, chips, switches, selected rows, focus rings), and CSS reads
 * `--graffiti-accent-fill` (a fill that carries white text), `--graffiti-accent-text` (text in the
 * color, readable on the page), and the accent washes. `color` is any `#rrggbb` or an identity
 * accent's name; the theme keeps its hue and adjusts it for each scheme. Without one, a page's
 * accent is the brand's.
 *
 * Its own element carries the accent for the server render, and `<body>` does too while it's
 * mounted, so menus, modals, and tooltips opened from the page, which render in portals, follow.
 * Use one per page.
 */
export function PageAccent({
  color,
  className,
  style,
  children,
  ...props
}: {
  color: string;
  className?: string | undefined;
  children: ReactNode;
} & Omit<BoxProps, "className">) {
  useLayoutEffect(() => {
    const body = document.body;
    const properties = Object.entries(accentStyle(color));
    body.classList.add(ACCENT_CLASS);
    for (const [name, value] of properties) {
      body.style.setProperty(name, String(value));
    }
    return () => {
      body.classList.remove(ACCENT_CLASS);
      for (const [name] of properties) {
        body.style.removeProperty(name);
      }
    };
  }, [color]);
  return (
    <Box
      className={className ? `${ACCENT_CLASS} ${className}` : ACCENT_CLASS}
      style={[accentStyle(color), style]}
      {...props}
    >
      {children}
    </Box>
  );
}
