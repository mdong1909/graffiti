/**
 * What `/mcp` answers, an address people and AI apps guess. It doesn't redirect: an app checks that the address it was
 * given is the one it signs in for, so one that followed a redirect would fail later, without saying why.
 */
export const pointToMcpAddress = (method: string, address: string) => {
  if (method === "GET") {
    return new Response(
      `Graffiti's MCP address is ${address}\n\nAdd it as a connector in your AI app's settings, then sign in to Graffiti to allow it. Opening it or naming it in a chat doesn't connect it.\n`,
    );
  }

  return Response.json(
    {
      jsonrpc: "2.0",
      error: {
        code: -32_000,
        message: `Graffiti's MCP address is ${address}. Connect to that one instead.`,
      },
      id: null,
    },
    {
      status: 404,
    },
  );
};
