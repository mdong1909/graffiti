import { isPublicHost } from "@graffiti/shared/vendors/website.ts";

import { listIconLinks, readIcon } from "./site-icon.ts";

type Fetch = (url: string, init: RequestInit) => Promise<Response>;

/**
 * The icon a company's site has for itself, as a picture `transformImage` can read. Null when the site has none that's
 * big enough. Throws when the site doesn't answer, which may pass.
 */
export const findSiteIcon = async (
  domain: string,
  fetcher: Fetch = async (url, init) => await fetch(url, init),
): Promise<Uint8Array | null> => {
  const page =
    (await fetchPublic(fetcher, `https://${domain}/`, PAGE_MAX_BYTES)) ??
    (await fetchPublic(fetcher, `https://www.${domain}/`, PAGE_MAX_BYTES));

  if (!page) {
    throw new Error("The site didn't answer");
  }

  const links = listIconLinks(new TextDecoder().decode(page.bytes), page.url);

  for (const link of links.slice(0, MAX_ICONS)) {
    const file = await fetchPublic(fetcher, link, ICON_MAX_BYTES);
    const icon = file && !file.isCut ? readIcon(file.bytes) : null;

    if (icon) {
      return icon;
    }
  }

  return null;
};

const PAGE_MAX_BYTES = 512 * 1024;
const ICON_MAX_BYTES = 1024 * 1024;
const MAX_ICONS = 6;
const MAX_REDIRECTS = 4;
const TIMEOUT_MS = 8000;

/**
 * Fetches from a site nobody has vouched for: only over https, only from public names, each redirect checked the same
 * way, and never more than `maxBytes`. Null when it doesn't answer with something.
 */
const fetchPublic = async (fetcher: Fetch, address: string, maxBytes: number) => {
  let url = toPublicUrl(address);

  try {
    for (let hop = 0; url && hop <= MAX_REDIRECTS; hop += 1) {
      const response = await fetcher(url.href, {
        redirect: "manual",
        signal: AbortSignal.timeout(TIMEOUT_MS),
        headers: {
          "user-agent": "Mozilla/5.0 (compatible; SiteIconFetcher/1.0)",
        },
      });

      if (response.status >= 300 && response.status < 400) {
        await response.body?.cancel();
        url = toPublicUrl(response.headers.get("location") ?? "", url);
      } else if (response.ok) {
        return { url: url.href, ...(await readUpTo(response, maxBytes)) };
      } else {
        await response.body?.cancel();

        return null;
      }
    }
  } catch {
    // It timed out, or nothing is there.
  }

  return null;
};

const toPublicUrl = (address: string, base?: URL) => {
  if (address === "" || !URL.canParse(address, base)) {
    return null;
  }

  const url = new URL(address, base);

  // Many small sites still redirect to http first, and answer on https all the same.
  if (url.protocol === "http:") {
    url.protocol = "https:";
  }

  const isPlain = url.port === "" && url.username === "" && url.password === "";

  return url.protocol === "https:" && isPlain && isPublicHost(url.hostname) ? url : null;
};

const readUpTo = async (response: Response, maxBytes: number) => {
  const reader = response.body?.getReader();
  const bytes = new Uint8Array(maxBytes);
  let size = 0;

  while (reader) {
    const { done, value } = await reader.read();

    if (done) {
      break;
    }

    const fits = value.subarray(0, maxBytes - size);

    bytes.set(fits, size);
    size += fits.length;

    if (fits.length < value.length) {
      await reader.cancel();

      return { bytes, isCut: true };
    }
  }

  return { bytes: bytes.subarray(0, size), isCut: false };
};
