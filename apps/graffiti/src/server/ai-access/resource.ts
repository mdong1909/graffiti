/** What a person allows an AI app: to read, as them. Writing would be a scope of its own, that they allow again. */
export const AI_READ_SCOPE = "graffiti:read";

/** Where AI apps connect. A key is for this address, so it opens nothing else. */
export const getAiResource = (appUrl: string | undefined) =>
  `${(appUrl ?? "http://localhost:3000").replace(/\/$/, "")}/api/mcp`;
