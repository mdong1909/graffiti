import { siteBannerLinks } from "@graffiti/shared/admin/banner/banner.ts";

import { COMPANY_ZONES, OPEN_HOSTING } from "../tools/apps/rules.ts";
import { ORIGINS } from "./origins.ts";

/** Hosts in `ORIGINS`, which a banner may link to besides Graffiti's own pages and company domains. */
const ORIGIN_HOSTS: ReadonlySet<string> = new Set(
  Object.values(ORIGINS).map((origin) => new URL(origin).host),
);

/**
 * Where Graffiti's site banner (`site.banner`, `@graffiti/shared/admin/banner/banner.ts`) may link, for
 * `defineApp` and `defineSettings`: Graffiti's paths, hosts in `ORIGINS`, or company domains, but
 * not a site on open hosting under one (`*.apps.example.com`), which anyone can make.
 */
export const BANNER_LINKS = siteBannerLinks({
  app: "Graffiti",
  allowsHost: (host) =>
    ORIGIN_HOSTS.has(host) ||
    (COMPANY_ZONES.some((zone) => host === zone || host.endsWith(`.${zone}`)) &&
      !OPEN_HOSTING.some((zone) => host.endsWith(`.${zone}`))),
  allowedHosts: ["company domains", "known services"],
});
