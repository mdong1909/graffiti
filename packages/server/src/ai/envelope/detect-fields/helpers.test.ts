import { describe, expect, it } from "vite-plus/test";

import { buildExistingFieldsMessage } from "./helpers.ts";

describe("buildExistingFieldsMessage", () => {
  it("lists each field as a [yMin, xMin, yMax, xMax] box on the 0-1000 scale", () => {
    const fields = [{ positionX: "10", positionY: "20", width: "30", height: "5" }];

    expect(buildExistingFieldsMessage(fields)).toContain("- [200, 100, 250, 400]");
  });
});
