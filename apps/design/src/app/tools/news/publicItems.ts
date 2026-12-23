import { NEWS_IMAGE_DOMAINS, ORIGINS, PAGE_IMAGE_DOMAINS } from "../../shared/origins.ts";
import { decodeEntities } from "../wiki/storage.ts";
import { htmlToMarkdown } from "../wiki/techdocsMarkdown.ts";
import { cutSummary } from "./companyHub.ts";
import { newsArticlePath, newsItemId, parseNewsItemId } from "./item.ts";
import type { NewsItemData, NewsSourceId } from "./item.ts";
import type { RssItem } from "./rss.ts";

/*
 * Cloudflare's public feeds as news items: the blog (blog.cloudflare.com) and the developer
 * docs' changelog (developers.cloudflare.com/changelog). Each item's key is the last part of
 * its address there, so `/news/blog/pq-your-domain` names the post at `/pq-your-domain/`.
 */

/** A picture's address when it's on a site posts may load pictures from (`NEWS_IMAGE_DOMAINS`); null otherwise. */
export function postImage(url: string): string | null {
  if (!URL.canParse(url)) {
    return null;
  }
  const parsed = new URL(url);
  return NEWS_IMAGE_DOMAINS.allows(parsed) ? parsed.href : null;
}

/**
 * A picture's address when Graffiti's pages load it: Graffiti's own copy of one, or one on a host the
 * content policy allows (`PAGE_IMAGE_DOMAINS`); null otherwise, so its story looks like any without.
 */
export function pageImage(url: string): string | null {
  return /^\/(?!\/)/.test(url) || PAGE_IMAGE_DOMAINS.allows(url) ? url : null;
}

/** HTML as one line of plain text: tags dropped, entities decoded, spaces collapsed. */
export function htmlText(html: string): string {
  return decodeEntities(
    html.replaceAll(/<(script|style|svg)\b[\s\S]*?<\/\1>/gi, " ").replaceAll(/<[^>]*>/g, " "),
  )
    .replaceAll(/\s+/g, " ")
    .trim();
}

/** The last part of a post's path on `origin`, as an item key; null for anywhere else. */
export function postKey(link: string, origin: string, prefix = "/"): string | null {
  if (!URL.canParse(link)) {
    return null;
  }
  const url = new URL(link);
  if (url.origin !== origin || !url.pathname.startsWith(prefix)) {
    return null;
  }
  const key = url.pathname.slice(prefix.length).replaceAll(/^\/+|\/+$/g, "");
  return key && parseNewsItemId(newsItemId("blog", key)) ? key : null;
}

function item(
  source: NewsSourceId,
  key: string,
  fields: Omit<NewsItemData, "id" | "source" | "href">,
) {
  const id = newsItemId(source, key);
  return { id, source, href: newsArticlePath(source, key), ...fields };
}

/** A blog post from the blog's feed; null when its link isn't a post on the blog. */
export function blogItem(rss: RssItem): NewsItemData | null {
  const key = postKey(rss.link, ORIGINS.blog);
  if (!key || !rss.title) {
    return null;
  }
  return item("blog", key, {
    title: rss.title,
    summary: cutSummary(htmlText(rss.description)),
    originalUrl: rss.link,
    imageUrl: rss.image ? postImage(rss.image) : null,
    publishedAt: rss.publishedAt,
    authors: rss.creators.map((name) => ({ name, username: null })),
    tags: rss.categories,
    outlet: null,
  });
}

/** "Workers AI - Introducing Clef 2" is the product, then the entry's own title. */
function changelogTitle(title: string, product: string): string {
  const prefix = `${product} - `;
  return product && title.startsWith(prefix) ? title.slice(prefix.length) : title;
}

/** A changelog entry; null when its link isn't an entry in the changelog. */
export function changelogItem(rss: RssItem): NewsItemData | null {
  const key = postKey(rss.link, ORIGINS.developers, "/changelog/post/");
  if (!key || !rss.title) {
    return null;
  }
  const product = rss.product || rss.categories[0] || "";
  return item("changelog", key, {
    title: changelogTitle(rss.title, product),
    summary: cutSummary(htmlText(rss.description)),
    originalUrl: rss.link,
    imageUrl: null,
    publishedAt: rss.publishedAt,
    authors: [],
    tags: product ? [product] : [],
    outlet: null,
  });
}

/**
 * A post's HTML as Markdown, converted as a TechDocs page is (`htmlToMarkdown`), so it renders
 * through `<Markdown>` with no HTML of its own. Links keep pointing at the site they're on, and
 * pictures load only from the blog and the docs (`postImage`). A link to a part of the post
 * keeps only its text, since Graffiti names the post's headings its own way.
 */
export function articleMarkdown(html: string, base: string): string {
  return htmlToMarkdown(html, (href, kind) => {
    if (href.trim().startsWith("#") || !URL.canParse(href, base)) {
      return null;
    }
    const url = new URL(href, base);
    if (kind === "image") {
      return postImage(url.href);
    }
    return WEB_LINKS.has(url.protocol) ? url.href : null;
  });
}

/** Schemes a post's links may use. */
const WEB_LINKS = new Set(["https:", "http:", "mailto:"]);
