import { MantineProvider } from "@mantine/core";
import { cleanup, render as renderInDocument } from "@testing-library/react";
import type { RenderOptions, RenderResult } from "@testing-library/react";
import { createElement } from "react";
import type { ReactNode } from "react";
import { renderToString } from "react-dom/server";
import { onTestFinished } from "vite-plus/test";

import { ShortcutListener } from "./shortcuts/react.tsx";
import { appTheme } from "./theme/appTheme.ts";
import { cssVariablesResolver } from "./theme/theme.ts";

/**
 * Testing Library for component tests that keep a component mounted across updates, in a file
 * that opts into a DOM with `// @vitest-environment happy-dom`. Only `render`,
 * `screen`, and `fireEvent`: no `waitFor` and no user-event, so a test never waits on time.
 */

/**
 * What `AppProvider` gives a page, for a test: the app's theme and the shortcut listener, with
 * Mantine's test mode (no transitions, portals in place) and the light scheme, so every run draws
 * the same.
 */
function AppTestProviders({ children }: { children: ReactNode }) {
  return createElement(
    MantineProvider,
    { theme: appTheme, cssVariablesResolver, env: "test", forceColorScheme: "light" },
    createElement(ShortcutListener),
    children,
  );
}

/**
 * Testing Library's `render`, inside the app's theme and providers, so a test never wraps
 * `MantineProvider` itself. `rerender` keeps them. What it drew is unmounted once the test ends,
 * registered here because test files share this module: an `afterEach` beside the imports would run
 * for the first file only.
 */
export function render(ui: ReactNode, options?: Omit<RenderOptions, "wrapper">): RenderResult {
  onTestFinished(cleanup);
  return renderInDocument(ui, { ...options, wrapper: AppTestProviders });
}

/**
 * The HTML the server would send for `ui`, inside the same providers as `render`, so a test can
 * hydrate it with `render(ui, { container, hydrate: true })` and get no mismatch.
 */
export function renderToHtml(ui: ReactNode): string {
  return renderToString(createElement(AppTestProviders, null, ui));
}

export { act, fireEvent, screen, within } from "@testing-library/react";
