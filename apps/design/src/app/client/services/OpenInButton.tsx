import { OpenInButton as ServiceButton } from "@graffiti/ui/OpenInButton";

import type { ServiceId } from "../../shared/services/index.generated.ts";
import { serviceLook } from "./serviceLook.ts";
import { ServiceMark } from "./ServiceMark.tsx";

/**
 * Opens the thing a page or row is about in the service it comes from: its mark, "Open in
 * {Service}", and an outbound arrow. Every link out to a service draws this, or `SourceLink` at
 * the end of a section's heading; a test flags "Open in" written anywhere else. An `href` of
 * `undefined`, not known yet, draws it disabled in its place.
 */
export function OpenInButton({
  service,
  href,
  verb,
  iconOnly,
}: {
  service: ServiceId;
  href: string | undefined;
  /** `"Reply"` where a reply box would be, for a conversation only the service can add to. */
  verb?: "Reply";
  /** Just the mark, with the words as its tooltip, for rows with no room for them. */
  iconOnly?: boolean;
}) {
  return (
    <ServiceButton
      href={href}
      name={serviceLook(service).name}
      verb={verb}
      mark={<ServiceMark service={service} size={14} decorative />}
      iconOnly={iconOnly}
    />
  );
}
