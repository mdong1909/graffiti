import { pageNonce } from "@graffiti/client/csp/nonce.ts";
import { accentStyle, isIdentityAccent, isPaletteColor } from "@graffiti/shared/theme/color.ts";
import { PageAccent } from "@graffiti/ui/PageAccent";
import { Box } from "@mantine/core";
import type { BoxProps } from "@mantine/core";
import type { CSSProperties, ReactNode } from "react";

import classes from "./PageAccentWash.module.css";

/**
 * Makes a scroller paint a page's accent wash (`PageAccentWash`). `AppFrame`'s `<main>` has it, so
 * a page needs nothing more; a page in a scrolling box of its own (a demo) gives the box this and
 * `pageAccentWashStyle(color)`, and wraps what's inside in `PageAccent`.
 */
export const PAGE_ACCENT_WASH_CLASS = classes.scroller ?? "";

/** The wash's color for a scroller with `PAGE_ACCENT_WASH_CLASS`; what `PageAccentWash` takes. */
export function pageAccentWashStyle(
  color: string,
): CSSProperties & { "--page-accent-wash-seed": string } {
  return { "--page-accent-wash-seed": accentStyle(color)["--graffiti-accent-seed"] };
}

const HEX_COLOR = /^#[0-9a-f]{6}$/i;

/**
 * Whether `color` may be written into the page's `<style>`: a `#rrggbb` or an accent the theme
 * names, never CSS of someone's own.
 */
function isAccent(color: string): boolean {
  return HEX_COLOR.test(color) || isIdentityAccent(color) || isPaletteColor(color);
}

/**
 * A page in one color, a person's or a team's: it's the page's accent (`PageAccent`), so every
 * control on it takes the color, and a wash of it fades down from the top of the window under the
 * header. The app's scroller paints the wash (`PAGE_ACCENT_WASH_CLASS`), so it stays fixed at full
 * strength however far the page scrolls, reaches the window's edge, and sits behind the page; this
 * sets its color from the server's first render. Use it in place of `PageAccent` for a page about
 * one thing; use one per page.
 */
export function PageAccentWash({
  color,
  washOnly = false,
  veiled: _veiled,
  className,
  children,
  ...props
}: {
  /**
   * Any `#rrggbb`, or an accent's name (`cyan`); the theme keeps its hue and adjusts it for each
   * scheme.
   */
  color: string;
  /** Paints the wash alone, and leaves controls in the accent they have elsewhere. */
  washOnly?: boolean | undefined;
  /**
   * @deprecated Does nothing: an `EditVeil` sets the wash back with the rest of the page. Remove
   * it.
   */
  veiled?: boolean | undefined;
  className?: string | undefined;
  children: ReactNode;
} & Omit<BoxProps, "className">) {
  const content = (
    <>
      {/* With the request's nonce, for a policy without 'unsafe-inline' in `style-src`. Inline
          rather than `<style href precedence>`, which React keeps in the head after the page
          goes, so a later page's color would win when going back to this one. */}
      {isAccent(color) && (
        <style nonce={pageNonce()}>{`:root{--page-accent-wash-seed:${
          accentStyle(color)["--graffiti-accent-seed"]
        }}`}</style>
      )}
      {children}
    </>
  );
  return washOnly ? (
    <Box {...(className ? { className } : {})} {...props}>
      {content}
    </Box>
  ) : (
    <PageAccent color={color} {...(className ? { className } : {})} {...props}>
      {content}
    </PageAccent>
  );
}
