import { commands } from "vite-plus/test/browser";

declare module "vitest/browser" {
  // Merging into Vitest's own type takes an interface.
  interface BrowserCommands {
    mouseMove: (x: number, y: number, steps: number) => Promise<void>;
    mouseDown: () => Promise<void>;
    mouseUp: () => Promise<void>;
  }
}

/** The real mouse, at a point in the test's page, for drags that `userEvent.dragAndDrop` can't steer. */
export const mouse = {
  move: (x: number, y: number, { steps = 1 }: { steps?: number } = {}) =>
    commands.mouseMove(x, y, steps),
  down: () => commands.mouseDown(),
  up: () => commands.mouseUp(),
};
