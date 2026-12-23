import { EXTERNAL_LINK, inAppUrl, isExternalHref } from "@graffiti/shared/links.ts";
import { useRouter } from "@void/react";
import type { AnchorHTMLAttributes, MouseEvent } from "react";

import { InsideLink } from "./InsideLink.tsx";

/**
 * A link that opens where its href says (`./links.ts`): another site in a new tab, the app's own
 * page in place through the router, and an `/api/` file as a plain link. It takes a plain string,
 * which the router's typed `Link` can't, so it suits hrefs that arrive as data: search results,
 * notifications, rows. Modified clicks (a new tab, a new window) behave as links normally do.
 */
export function AppLink({
  href,
  onClick: onClickProp,
  children,
  ...props
}: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  const router = useRouter();
  if (isExternalHref(href)) {
    return (
      <a {...props} href={href} {...EXTERNAL_LINK} onClick={onClickProp}>
        <InsideLink>{children}</InsideLink>
      </a>
    );
  }
  const onClick = (event: MouseEvent<HTMLAnchorElement>) => {
    onClickProp?.(event);
    const url = inAppUrl(href, window.location.origin);
    if (
      !url ||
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
  return (
    <a {...props} href={href} onClick={onClick}>
      <InsideLink>{children}</InsideLink>
    </a>
  );
}
