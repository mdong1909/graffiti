import { isLinkActive, useNavigation, useRouter } from "@void/react";
import type { RouterPage } from "@void/react";

type ActiveMatch = "exact" | "prefix";
type Href = Parameters<typeof isLinkActive>[1];

/**
 * The page the chrome should point at: the one on its way while a link is loading, otherwise the
 * one shown. The header and sidebar follow a click at once, so a slow page still reads as heard.
 * Form submissions keep the current page, since they usually come back to it.
 */
export function useShownUrl(): URL {
  return useShownRouter().url;
}

/**
 * The page Void matched for `useShownUrl()`, with its route `pattern` and page file `id`, or null
 * when no page serves it. Find the tool it belongs to with `pageTool(tools, page.pattern)`.
 */
export function useShownPage(): RouterPage | null {
  const router = useRouter();
  const navigation = useNavigation();
  return navigation.state === "loading" && navigation.location
    ? (navigation.page ?? null)
    : router.page;
}

function useShownRouter() {
  const router = useRouter();
  const navigation = useNavigation();
  // isLinkActive only reads the URL, so a copy with the destination's stands in for the router.
  // VOID-WORKAROUND(current-href): Void reads the router's own `_currentHref` before its `url`, so the copy goes without it; drop that once isLinkActive reads `url`.
  return navigation.state === "loading" && navigation.location
    ? { ...router, url: navigation.location, _currentHref: undefined }
    : router;
}

/** Whether a link points at the shown page, the way `useLinkStatus().active` does for the current one. */
export function useShownLinkActive(
  href: Href,
  { activeMatch }: { activeMatch?: ActiveMatch | undefined } = {},
) {
  return isLinkActive(useShownRouter(), href, {
    // VOID-WORKAROUND(exact-optional-props): Void types this option without undefined; pass it plainly once Void types optional props `?: T | undefined`.
    ...(activeMatch !== undefined && { activeMatch }),
  });
}
