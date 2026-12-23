import { inAppUrl } from "@graffiti/shared/links.ts";
import { useRouter } from "@void/react";
import type { MouseEvent } from "react";

/**
 * A click handler for a container of rendered HTML (Markdown, a docs article): plain clicks
 * on links to the app's own pages go through the router instead of reloading the page. Links to
 * `/api/` files, other sites, and modified clicks behave as links normally do.
 */
export function useRouterLinks() {
  const router = useRouter();
  return (event: MouseEvent<HTMLElement>) => {
    const link = (event.target as Partial<Element>).closest?.("a");
    const url = inAppUrl(link?.getAttribute("href") ?? "", window.location.origin);
    if (
      !url ||
      link?.hasAttribute("download") ||
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }
    event.preventDefault();
    void router.visit(url);
  };
}
