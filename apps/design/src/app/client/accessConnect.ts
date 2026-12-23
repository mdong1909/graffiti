import { createAccessConnect } from "@graffiti/client/cloudflare-access/client.ts";

import { ACCESS_SERVICES } from "../shared/access-services.ts";
import { trackTelemetryEvent } from "./telemetry.ts";

const EVENTS = { start: "connect_start", done: "connect_done", failed: "connect_failed" } as const;

/**
 * The Access CLI popup flow for Graffiti's services (`createAccessConnect` from
 * `@graffiti/shared/cloudflare-access/index.ts`), against `routes/api/access/[service]/connect.ts`, counting
 * each attempt and how it ended (`src/shared/telemetry.ts`).
 */
export const accessConnectFlow = createAccessConnect({
  services: ACCESS_SERVICES,
  popupPrefix: "graffiti",
  onEvent: (event, service) => trackTelemetryEvent(EVENTS[event], { target: service }),
});
