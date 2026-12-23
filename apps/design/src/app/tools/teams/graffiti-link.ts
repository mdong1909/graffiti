import { catalogEntityOfPath } from "../../shared/catalog.ts";
import { defineGraffitiLink } from "../../shared/graffiti-link.ts";

/** Backstage's pages for teams and departments open on their team page. */
export default defineGraffitiLink({
  service: "backstage",
  map: ({ pathname }) => {
    const ref = catalogEntityOfPath(pathname);
    return ref?.kind === "group" && (ref.namespace === "teams" || ref.namespace === "departments")
      ? { kind: "team", id: ref.name, href: `/+${encodeURIComponent(ref.name)}` }
      : null;
  },
});
