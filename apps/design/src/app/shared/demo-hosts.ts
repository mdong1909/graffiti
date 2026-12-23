import type { ServiceDefinition } from "./services/define.ts";
import { SERVICE_IDS, SERVICES } from "./services/index.generated.ts";

/*
 * How demo mode names a host, so a screenshot names none of the company's own: Integrations'
 * copy in the browser (`demoServiceDefinition`), and on the server every string a type that runs
 * its real resolvers answers with (`hideHosts` in `src/server/demo/demo.ts`), since those build
 * links from `ORIGINS`.
 */

/** Hosts every company shares, which a demo may name as they are. */
const PUBLIC_ZONES = ["github.com", "google.com", "discord.com", "backstage.io"];

/** A hostname written into text: `gitlab.example.com`, `iga.example.com`. */
const HOST = /\b(?:[a-z0-9-]+\.)+(?:dev|com|org|net|io)\b/gi;

/** Each service's own host, so a demo names it after the service: `gitlab.example.com`. */
const SERVICE_HOSTS: ReadonlyMap<string, string> = new Map(
  SERVICE_IDS.flatMap((id) => {
    const { origin }: ServiceDefinition = SERVICES[id];
    return origin ? [[new URL(origin).host, `${id}.example.com`] as const] : [];
  }),
);

function isPublic(host: string): boolean {
  return PUBLIC_ZONES.some((zone) => host === zone || host.endsWith(`.${zone}`));
}

/** `host` as a demo names it: itself when public, otherwise a fictional one at example.com. */
export function demoHost(host: string): string {
  const lower = host.toLowerCase();
  if (isPublic(lower) || lower.endsWith("example.com")) {
    return host;
  }
  return SERVICE_HOSTS.get(lower) ?? "internal.example.com";
}

/** `text` with every private host swapped for a fictional one. */
export function hideHosts(text: string): string {
  return text.replaceAll(HOST, demoHost);
}

/** A link's scheme and host: `https://gitlab.example.com`. */
const LINK = /\b(https?:\/\/)([a-z0-9.-]+)/gi;

/**
 * `text` with every link's private host swapped for a fictional one. Bare hosts are left alone,
 * so an address at the company's domain, which says who someone is, still reads as one.
 */
export function demoLinks(text: string): string {
  return text.replaceAll(LINK, (_, scheme: string, host: string) => `${scheme}${demoHost(host)}`);
}
