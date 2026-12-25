import { DEFAULT_APPEARANCE } from "@graffiti/shared/theme/appearance.ts";
import { act, cleanup, render as renderInDocument } from "@testing-library/react";
import type { ReactNode } from "react";
import { onTestFinished } from "vite-plus/test";

import { AppProvider } from "./theme/AppProvider.tsx";

/**
 * Draws `ui` in a browser test as a page would: the app's own provider, with menus and dialogs in portals and
 * real styles. `testing-library.ts` is for the unit tests, whose Mantine test mode puts those in place, which
 * moves the layout around them. What it drew is unmounted once the test ends.
 */
export const renderInBrowser = (ui: ReactNode) => {
  onTestFinished(() => {
    cleanup();

    // Mantine keeps one node for every portal. Left behind, it would come before the next test's page in the document,
    // and which of two open things is on top goes by that order.
    for (const portal of document.querySelectorAll("[data-portal]")) {
      portal.remove();
    }
  });

  return renderInDocument(ui, {
    wrapper: ({ children }: { children: ReactNode }) => (
      <AppProvider appearance={APPEARANCE}>{children}</AppProvider>
    ),
  });
};

/** Draws a page that first waits for its data. React only goes on from there when the drawing is awaited. */
export const renderPageInBrowser = async (ui: ReactNode) =>
  await act(async () => renderInBrowser(ui));

const APPEARANCE = {
  value: { ...DEFAULT_APPEARANCE, mode: "light" as const },
  save: async () => {},
};
