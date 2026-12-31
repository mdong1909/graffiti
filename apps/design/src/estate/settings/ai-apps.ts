import type { AiApp } from "@graffiti/ui/ai-apps/AiAppRow";

import { VIEWER } from "./people";

export const AI_ADDRESS = "https://graffiti.example/api/mcp";

/** Made-up connections, the viewer's first. */
export const AI_APPS: ReadonlyArray<AiApp & { person: string }> = [
  {
    id: "1",
    name: "Claude",
    person: VIEWER,
    approvedAt: Date.parse("2026-12-01T02:00:00Z"),
    lastUsedAt: Date.parse("2026-12-30T08:30:00Z"),
  },
  {
    id: "2",
    name: "ChatGPT",
    person: "Namey McFakerson",
    approvedAt: Date.parse("2026-12-20T02:00:00Z"),
    lastUsedAt: null,
  },
];
