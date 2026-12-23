import type { EntityPageAction } from "@graffiti/shell/layouts/index.ts";
import { openInLabel } from "@graffiti/ui/OpenInButton";
import type { Icon } from "@phosphor-icons/react";

import type { ServiceId } from "../../shared/services/index.generated.ts";
import { serviceForUrl } from "./serviceForUrl.ts";
import { serviceLook } from "./serviceLook.ts";
import { ServiceMark } from "./ServiceMark.tsx";

/**
 * Opens what a page is about in the service it comes from, among an `EntityPage`'s actions: "Open
 * in Backstage" in its right-click menu, and the service's mark and name on its button, or in the
 * Open in button's menu beside the page's other apps. While `href` isn't known (`undefined`), the
 * button holds its place.
 */
export function openInAction(service: ServiceId, href: string | undefined): EntityPageAction {
  const { name, icon } = serviceLook(service);
  return {
    label: openInLabel(name),
    short: name,
    icon,
    mark: <ServiceMark service={service} size={14} decorative />,
    group: "open",
    elsewhere: true,
    href,
  };
}

/**
 * A link a page's owners gave it, like a dashboard or a chat space, among its other apps
 * (`openInAction`): its name, led by the mark of the service it opens, or `icon` when that's
 * nowhere Graffiti knows.
 */
export function openLinkAction({
  name,
  href,
  icon,
  service = serviceForUrl(href),
}: {
  name: string;
  href: string;
  icon: Icon;
  service?: ServiceId | null | undefined;
}): EntityPageAction {
  return {
    label: name,
    icon: service ? serviceLook(service).icon : icon,
    mark: service && <ServiceMark service={service} size={14} decorative />,
    group: "open",
    elsewhere: true,
    href,
  };
}
