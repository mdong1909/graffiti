import { describe, expect, it } from "vite-plus/test";

import { toNativeCssVarsString } from "./css-vars";

describe("toNativeCssVarsString", () => {
  it("sets the shadcn token and the Mantine variables that play its part", () => {
    expect(toNativeCssVarsString({ background: "#111111", mutedForeground: "#777777" })).toBe(
      "--background: 0 0% 7%; --mantine-color-body: rgb(17, 17, 17); --muted-foreground: 0 0% 47%; --mantine-color-dimmed: rgb(119, 119, 119);",
    );
  });

  it("derives the accent from the primary colour", () => {
    const css = toNativeCssVarsString({ primary: "#ff0000" });

    expect(css).toContain("--primary: 0 100% 50%;");
    expect(css).toContain("--gravity-accent-seed: rgb(255, 0, 0);");
    expect(css).toContain(
      "--mantine-primary-color-filled: light-dark(oklch(from rgb(255, 0, 0) clamp(0.44, l, 0.54)",
    );
    expect(css).toContain("--mantine-color-accent-contrast: var(--mantine-color-white);");
  });

  it("keeps an invalid colour out of the Mantine variables", () => {
    expect(toNativeCssVarsString({ background: "red; } body { display: none" })).toBe(
      "--background: 0 0% 0%;",
    );
  });

  it("drops a radius that is not a CSS length", () => {
    expect(toNativeCssVarsString({ radius: "1rem; } body { display: none" })).toBe("");
    expect(toNativeCssVarsString({ radius: "0.75rem" })).toBe(
      "--radius: 0.75rem; --mantine-radius-default: 0.75rem;",
    );
  });
});
