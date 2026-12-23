import { defineGraffitiLink } from "../../shared/graffiti-link.ts";
import { CONFLUENCE_HOSTS } from "../../shared/origins.ts";
import { confluenceHref, confluenceSpaceHref, isSpaceKey } from "../../shared/wiki.ts";

function decode(part: string): string {
  try {
    return decodeURIComponent(part);
  } catch {
    return "";
  }
}

/**
 * Confluence pages and blog posts open in the Wiki by id, keeping the title in the link, and
 * spaces on their home page. Anything else (attachments, search, a page linked by title) stays
 * on Confluence.
 */
export default defineGraffitiLink({
  service: "confluence",
  hosts: CONFLUENCE_HOSTS,
  map: ({ pathname, searchParams }) => {
    // A blog post is a page too, dated in its link; Graffiti opens it by id like any other.
    const page =
      /^\/spaces\/([^/]+)\/pages\/(\d+)(?:\/([^/]*))?/.exec(pathname) ??
      /^\/spaces\/([^/]+)\/blog\/\d{4}\/\d{2}\/\d{2}\/(\d+)(?:\/([^/]*))?/.exec(pathname);
    if (page) {
      const [, space = "", pageId = "", slug = ""] = page;
      return {
        kind: "wiki-page",
        id: `pages/${pageId}/`,
        href: `/wiki/spaces/${space}/pages/${pageId}/${slug}`,
      };
    }
    const pageId = searchParams.get("pageId");
    if (pathname === "/pages/viewpage.action" && pageId && /^\d+$/.test(pageId)) {
      return { kind: "wiki-page", id: `pages/${pageId}/`, href: confluenceHref(pageId) };
    }
    // `viewspace.action` reads as a space key too, so it's checked first.
    const space =
      pathname === "/spaces/viewspace.action"
        ? (searchParams.get("key") ?? "")
        : decode(
            /^\/spaces\/([^/]+)\/?(?:overview)?$/.exec(pathname)?.[1] ??
              /^\/display\/([^/]+)\/?$/.exec(pathname)?.[1] ??
              "",
          );
    return isSpaceKey(space)
      ? { kind: "wiki-space", id: `spaces/${space}/`, href: confluenceSpaceHref(space) }
      : null;
  },
});
