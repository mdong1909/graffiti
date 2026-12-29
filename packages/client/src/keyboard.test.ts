import { describe, expect, it } from "vite-plus/test";

import { isKeyboardOver } from "./keyboard";

describe("isKeyboardOver", () => {
  it("tells a keyboard from the browser's own bars", () => {
    expect(isKeyboardOver({ page: 844, visible: 508, zoom: 1 })).toBe(true);
    expect(isKeyboardOver({ page: 844, visible: 750, zoom: 1 })).toBe(false);
  });

  it("isn't fooled by pinching in", () => {
    expect(isKeyboardOver({ page: 844, visible: 422, zoom: 2 })).toBe(false);
    expect(isKeyboardOver({ page: 844, visible: 254, zoom: 2 })).toBe(true);
  });
});
