import { formatCatalogRef } from "@graffiti/shared/people/backstage.ts";

import { SERVICE_KINDS, catalogEntityOfPath, serviceHref } from "../../shared/catalog.ts";
import { defineGraffitiLink } from "../../shared/graffiti-link.ts";

/** Backstage's pages for components, APIs, systems, domains, and resources open under Services. */
export default defineGraffitiLink({
  service: "backstage",
  map: ({ pathname }) => {
    const ref = catalogEntityOfPath(pathname);
    return ref && SERVICE_KINDS.has(ref.kind)
      ? { kind: "service", id: formatCatalogRef(ref), href: serviceHref(ref) }
      : null;
  },
});
