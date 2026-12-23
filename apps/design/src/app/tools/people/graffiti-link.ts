import { catalogEntityOfPath } from "../../shared/catalog.ts";
import { defineGraffitiLink } from "../../shared/graffiti-link.ts";

/** Backstage's page for an employee, named by their username, opens their profile. */
export default defineGraffitiLink({
  service: "backstage",
  map: ({ pathname }) => {
    const ref = catalogEntityOfPath(pathname);
    return ref?.kind === "user" && ref.namespace === "cloudflare-com"
      ? { kind: "person", id: ref.name, href: `/~${encodeURIComponent(ref.name)}` }
      : null;
  },
});
