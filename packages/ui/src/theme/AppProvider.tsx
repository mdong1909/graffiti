import "./mantine.css";
import "./fonts.css";
import "./theme.css";
import "./motion.css";
import "./loading.css";
import "./accessibility.css";
import { pageNonce } from "@graffiti/client/csp/nonce.ts";
import type { ShortcutKeymap } from "@graffiti/shared/shortcuts/runtime.ts";
import { appearanceCss } from "@graffiti/shared/theme/appearance.ts";
import type { CustomColor } from "@graffiti/shared/theme/appearance.ts";
import { customBase, THEME_BASES, themeBaseCss } from "@graffiti/shared/theme/bases.ts";
import type { ThemeBase } from "@graffiti/shared/theme/bases.ts";
import { MantineProvider } from "@mantine/core";
import { setNonce } from "get-nonce";
import { useLayoutEffect, useMemo } from "react";
import type { ReactNode } from "react";
import { preload } from "react-dom";

import { ShortcutListener } from "../shortcuts/react.tsx";
import { appTheme } from "./appTheme.ts";
import interLatin from "./fonts/inter-latin.woff2?url";
import { themeForMotion } from "./reducedMotion.ts";
import { cssVariablesResolver } from "./theme.ts";
import { AppearanceContextProvider, useAppearanceState } from "./useAppearance.tsx";
import type { AppearanceStore } from "./useAppearance.tsx";

/**
 * The page's nonce for Mantine's `<style>` tags, or none. Mantine leaves the attribute out for
 * `undefined`, though its type asks for a string; an empty string would render `nonce=""` on a page
 * with no nonce at all.
 */
// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- see above
const styleNonce = pageNonce as () => string;

/**
 * Hands the page's nonce to get-nonce, where react-remove-scroll reads it: Mantine's Modal and
 * Drawer lock the page's scroll with it, and it adds a `<style>` of its own when one opens.
 */
function shareNonceWithScrollLock(): void {
  const nonce = pageNonce();
  if (nonce) {
    setNonce(nonce);
  }
}

const appearanceSheets = new WeakMap<ReadonlyArray<ThemeBase>, string>();

/**
 * The built bases, and the code fonts and sizes, keyed on `<html>`'s attributes (`bases.ts`,
 * `appearance.ts`). The company's base is drawn by `CompanyProvider`, and a person's own color
 * below, from their appearance. Kept for each list, so a server writes it once, not for every page.
 */
function appearanceSheet(bases: ReadonlyArray<ThemeBase>): string {
  const kept = appearanceSheets.get(bases);
  if (kept !== undefined) {
    return kept;
  }
  const sheet = `${themeBaseCss(bases)}\n${appearanceCss()}`;
  appearanceSheets.set(bases, sheet);
  return sheet;
}

/**
 * The person's own base, drawn only while it's picked. Inline rather than `<style href precedence>`,
 * which React keeps in the head once drawn: going back to an earlier color would leave a later
 * color's sheet winning, and picking one would add a sheet for every color passed over.
 */
function CustomBaseStyle({ custom, picked }: { custom: CustomColor; picked: boolean }) {
  return picked && <style nonce={pageNonce()}>{themeBaseCss([customBase(custom)])}</style>;
}

/** The performance mark set once the page has hydrated; its `startTime` is ms since navigation start. */
const HYDRATED_MARK = "app:hydrated";

/**
 * The document-level part of the shared look: Mantine's styles, the fonts and the global rules
 * (`theme.css`), then `MantineProvider` with the theme. Render it once, at the top of the app's
 * root layout, and import this module before anything with CSS of its own, so these styles come
 * first.
 *
 * The color scheme is applied before first paint by `colorSchemeScript` (`@graffiti/tooling/void.js`'s
 * `appHead`), which assumes `defaultColorScheme="auto"`. With an `appearance` store, the person's
 * base, mode, and code settings come from it (`useAppearance`), Mantine's color scheme included,
 * and the app's middleware draws them on the server with `appearanceHtmlAttrs`. Without one,
 * everything has its default and the color scheme stays in localStorage. Mantine's `<style>` tags, and the one a
 * modal's scroll lock adds, carry the page's CSP nonce (`@graffiti/client/csp/nonce.ts`), when it has one.
 *
 * Once React has hydrated the page's root, it removes `data-hydrating` from `<html>` (also set by
 * `appHead`) and marks `app:hydrated` on the performance timeline, once per page load. Suspense
 * boundaries inside may still be hydrating at that point.
 *
 * It also installs the page’s one keyboard shortcut listener (`@graffiti/ui/shortcuts/index.ts`). The app
 * applies the person’s keymap with `useShortcutKeymap` wherever it reads their settings.
 */
export function AppProvider({
  appearance,
  bases = THEME_BASES,
  shortcuts,
  children,
}: {
  /** Where the person's appearance is kept: their account, through the app's own data. */
  appearance?: AppearanceStore | undefined;
  /**
   * The built bases a person can pick, all of them by default. Their CSS is in every page, so an app
   * with no picker passes only the one it's drawn in. Keep the list outside the component.
   */
  bases?: ReadonlyArray<ThemeBase> | undefined;
  /** @deprecated Call `useShortcutKeymap` where the app reads the viewer’s settings. */
  shortcuts?: ShortcutKeymap | undefined;
  children: ReactNode;
}) {
  const { state, colorSchemeManager } = useAppearanceState(appearance);
  const motion = state.appearance.access.motion;
  const theme = useMemo(() => themeForMotion(appTheme, motion), [motion]);
  // Inter comes with the page's head rather than once the CSS asks for it, so text is drawn in
  // Inter from the first paint instead of the fallback it would swap out (and shift). Code fonts
  // aren't preloaded: a page fetches one only once it draws code, and only the one picked.
  preload(interLatin, { as: "font", type: "font/woff2", crossOrigin: "anonymous" });
  // While rendering, so it's set before anything inside mounts, even a modal open from the start.
  if (typeof document !== "undefined") {
    shareNonceWithScrollLock();
  }
  // A DOM change rather than state, so nothing re-renders while the page's boundaries hydrate.
  useLayoutEffect(() => {
    document.documentElement.removeAttribute("data-hydrating");
    if (performance.getEntriesByName(HYDRATED_MARK, "mark").length === 0) {
      performance.mark(HYDRATED_MARK);
    }
  }, []);
  return (
    <MantineProvider
      theme={theme}
      cssVariablesResolver={cssVariablesResolver}
      defaultColorScheme="auto"
      {...(colorSchemeManager && { colorSchemeManager })}
      getStyleNonce={styleNonce}
    >
      {/* The built bases, and code fonts and sizes; attributes on <html> pick them. */}
      <style href="graffiti-theme-bases" precedence="default" nonce={pageNonce()}>
        {appearanceSheet(bases)}
      </style>
      <CustomBaseStyle
        custom={state.appearance.custom}
        picked={state.appearance.base === "custom"}
      />
      <ShortcutListener keymap={shortcuts} />
      <AppearanceContextProvider state={state}>{children}</AppearanceContextProvider>
    </MantineProvider>
  );
}
