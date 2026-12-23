// Made-up requests for the scatter demo: 2,400 over six hours, slower and failing more while the
// sessions deploy was out and during the storage incident.
import { latencyAt, random, SIX_HOURS } from "./percentileBandsData.ts";

export interface DemoRequest {
  readonly id: string;
  readonly name: string;
  readonly at: number;
  readonly ms: number;
  readonly bytes: number;
  readonly failed: boolean;
  readonly service: string;
}

export const ROUTES = [
  "GET /threads/:thread",
  "POST /turns",
  "GET /fate",
  "GET /hosts/:host",
  "GET /usage",
] as const;

export const SERVICES = ["threads", "sessions", "storage"] as const;

export function demoRequests(count = 2400): ReadonlyArray<DemoRequest> {
  const rand = random(303);
  const normal = () => Math.sqrt(-2 * Math.log(rand() || 1e-9)) * Math.cos(2 * Math.PI * rand());
  const list: Array<DemoRequest> = [];
  for (let index = 0; index < count; index += 1) {
    const at = SIX_HOURS.from + rand() * (SIX_HOURS.to - SIX_HOURS.from);
    const route = Math.min(ROUTES.length - 1, Math.floor(rand() ** 1.4 * ROUTES.length));
    const { median, spread, errors } = latencyAt(at);
    const routeScale = [1, 2.6, 0.5, 1.4, 0.8][route] ?? 1;
    const ms = median * routeScale * Math.exp(spread * normal());
    const bytes = Math.round(Math.exp(8.5 + route * 0.5 + normal() * 0.9) + ms * 40);
    list.push({
      id: `req_${(index * 7919 + 1000).toString(36)}`,
      name: ROUTES[route] ?? "GET /",
      at,
      ms,
      bytes,
      service: (route === 1 ? SERVICES[1] : ms > median * 6 ? SERVICES[2] : SERVICES[0]) ?? "",
      failed: rand() < errors * 5 + (ms > 3000 ? 0.3 : 0),
    });
  }
  return list.sort((a, b) => a.at - b.at);
}
