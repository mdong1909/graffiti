import { docsHref, formatDocId, parseDocPath } from "../../shared/catalog.ts";
import { defineGraffitiLink } from "../../shared/graffiti-link.ts";

/** TechDocs pages open in the Wiki, at the path Backstage gives them under `/docs/`. */
export default defineGraffitiLink({
  service: "backstage",
  map: ({ pathname }) => {
    const [, namespace = "", kind = "", name = "", path = ""] =
      /^\/docs\/([^/]+)\/([^/]+)\/([^/]+)\/?(.*)$/.exec(pathname) ?? [];
    let page: string;
    try {
      page = decodeURIComponent(path);
    } catch {
      return null;
    }
    const href = docsHref({ kind, namespace, name }, page);
    const doc = namespace ? parseDocPath(href.slice("/wiki/".length)) : null;
    return doc ? { kind: "wiki-page", id: formatDocId(doc), href } : null;
  },
});
