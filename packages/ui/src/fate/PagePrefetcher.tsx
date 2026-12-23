import { useRouter } from "@void/react";
import { useEffect } from "react";

import { LINK_HOVER_DELAY_MS } from "../hoverDelay.ts";

/** Where the link an event happened on goes, if it was on one (or inside one). */
function linkIn(event: Event): string | null {
  for (const node of event.composedPath()) {
    if (
      "tagName" in node &&
      node.tagName === "A" &&
      "href" in node &&
      typeof node.href === "string"
    ) {
      return node.href;
    }
  }
  return null;
}

/** Chromium's data saver, which Void's prefetching respects too. */
function savingData(): boolean {
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  return connection?.saveData === true;
}

/**
 * Prefetches the page a link goes to when someone shows they're about to open it: the pointer
 * resting on it or pressing it, focus reaching it, or a finger landing on it. Void's `Link`
 * prefetches its own links; this covers the ones it doesn't render, like links in Markdown and
 * search results, through `router.prefetch`, which runs the page's loader and its `prefetch`
 * export and ignores addresses that aren't pages. A link to the page it's on, as every section
 * heading is, prefetches nothing. Render it once, inside `VoidFateClient`.
 */
export function PagePrefetcher() {
  const router = useRouter();
  useEffect(() => {
    let hover: ReturnType<typeof setTimeout> | null = null;

    const prefetch = (href: string) => {
      const { origin, pathname, search } = window.location;
      const url = new URL(href, window.location.href);
      if (url.origin !== origin || savingData()) {
        return;
      }
      if (url.pathname === pathname && url.search === search) {
        return;
      }
      // A page's data doesn't depend on its hash, so `#section` links share one prefetch.
      url.hash = "";
      void router.prefetch(url).catch(() => {});
    };
    const cancelHover = () => {
      if (hover) {
        clearTimeout(hover);
        hover = null;
      }
    };
    const onPointerOver = (event: PointerEvent) => {
      const link = linkIn(event);
      if (link && event.pointerType === "mouse") {
        cancelHover();
        hover = setTimeout(() => prefetch(link), LINK_HOVER_DELAY_MS);
      }
    };
    const onPointerOut = (event: PointerEvent) => {
      if (linkIn(event)) {
        cancelHover();
      }
    };
    const onIntent = (event: Event) => {
      const link = linkIn(event);
      if (link) {
        prefetch(link);
      }
    };

    document.addEventListener("pointerover", onPointerOver);
    document.addEventListener("pointerout", onPointerOut);
    document.addEventListener("focusin", onIntent);
    // A click quicker than the hover delay, and Safari's, which doesn't focus links it clicks.
    document.addEventListener("pointerdown", onIntent);
    document.addEventListener("touchstart", onIntent, { passive: true });
    return () => {
      cancelHover();
      document.removeEventListener("pointerover", onPointerOver);
      document.removeEventListener("pointerout", onPointerOut);
      document.removeEventListener("focusin", onIntent);
      document.removeEventListener("pointerdown", onIntent);
      document.removeEventListener("touchstart", onIntent);
    };
  }, [router]);
  return null;
}
