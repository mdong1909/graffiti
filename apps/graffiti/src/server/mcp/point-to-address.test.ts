import { describe, expect, it } from "vite-plus/test";

import { pointToMcpAddress } from "./point-to-address";

const ADDRESS = "https://graffiti.test/api/mcp";

describe("pointToMcpAddress", () => {
  it("tells whoever opens it the right address, and that it has to be added as a connector", async () => {
    const answer = pointToMcpAddress("GET", ADDRESS);
    const text = await answer.text();

    expect(answer.status).toBe(200);
    expect(answer.headers.get("content-type")).toContain("text/plain");
    expect(text).toContain("https://graffiti.test/api/mcp");
    expect(text).toContain("Add it as a connector");
  });

  it("refuses an AI app with an error that names the right address", async () => {
    const answer = pointToMcpAddress("POST", ADDRESS);

    expect(answer.status).toBe(404);
    expect(await answer.json()).toEqual({
      jsonrpc: "2.0",
      error: {
        code: -32_000,
        message:
          "Graffiti's MCP address is https://graffiti.test/api/mcp. Connect to that one instead.",
      },
      id: null,
    });
  });
});
