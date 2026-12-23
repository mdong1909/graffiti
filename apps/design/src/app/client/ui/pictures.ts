import { linkedImageUrl, unsizedImageUrl } from "@graffiti/shared/markdown/markdownLinks.ts";
import type { UrlTransform } from "@graffiti/shared/markdown/markdownLinks.ts";

import { ORIGINS, PAGE_IMAGE_DOMAINS } from "../../shared/origins.ts";
import { writtenImageAllowed } from "../editor/images.ts";

/**
 * Which pictures Graffiti's `<Markdown>` loads. A picture's address is the text's to choose, and
 * every reader's browser asks it for one, with their cookies when it's Graffiti's own, so only
 * known addresses load. One on another site shows as a link to it, and any other address of
 * Graffiti's own as the picture's description. The content policy enforces the same list
 * (`PAGE_IMAGE_DOMAINS`), so a picture let through here that it refuses can't happen.
 */

/** Where Graffiti serves a wiki page's attachments and a TechDocs site's pictures. */
const SERVED_PICTURES = ["/api/confluence/download/", "/api/wiki/"];

/** Stands for Graffiti's own origin, to read an address as a browser would. */
const HERE = "https://graffiti.invalid";

function servedPicture(src: string): boolean {
  const url = URL.parse(src, HERE);
  return url?.origin === HERE && SERVED_PICTURES.some((path) => url.pathname.startsWith(path));
}

/** A picture that won't load: a link to it on another site, or nothing for an address here. */
function refused(src: string): string | undefined {
  const url = URL.parse(src);
  return url && /^https?:$/.test(url.protocol) && url.origin !== ORIGINS.graffiti
    ? linkedImageUrl(src)
    : undefined;
}

/**
 * For text people write, and the default: pictures the editor lets its author see
 * (`writtenImageAllowed`), and those Graffiti serves from the wiki.
 */
export const writtenPictures: UrlTransform = (url, key) => {
  const src = unsizedImageUrl(url);
  return key === "href" || writtenImageAllowed(src) || servedPicture(src) ? url : refused(src);
};

/**
 * For a wiki, TechDocs, or Company Hub page, whose pictures also come from the wiki itself, where
 * its proxy sends the browser for one it can't fetch.
 */
export const pagePictures: UrlTransform = (url, key) =>
  key === "src" && PAGE_IMAGE_DOMAINS.allows(unsizedImageUrl(url))
    ? url
    : writtenPictures(url, key);
