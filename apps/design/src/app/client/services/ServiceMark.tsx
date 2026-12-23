import { toolColorVars } from "@graffiti/shared/theme/color.ts";

import type { ServiceId } from "../../shared/services/index.generated.ts";
import { serviceLook } from "./serviceLook.ts";

/**
 * A service's icon in its color, saying where something came from: a source beside a line, a
 * panel's heading, a header mark. Named for screen readers and on hover, unless `decorative`
 * because its name is written beside it. Integrations passes `unavailable` for a service Graffiti
 * can't use here, drawn dimmed; its row says why in one line. Nowhere else mentions such a service.
 */
export function ServiceMark({
  service,
  size = 14,
  decorative = false,
  unavailable,
  className,
}: {
  service: ServiceId;
  size?: number;
  decorative?: boolean;
  /** Not available here, so it's drawn dimmed. */
  unavailable?: boolean;
  className?: string;
}) {
  const { name, icon: ServiceIcon, color } = serviceLook(service);
  return (
    <ServiceIcon
      size={size}
      color={unavailable ? "var(--mantine-color-dimmed)" : "var(--tool-color)"}
      style={{ ...toolColorVars(color), flex: "none" }}
      className={className}
      data-unavailable={unavailable ? true : undefined}
      aria-hidden={decorative || undefined}
      aria-label={decorative ? undefined : name}
      role={decorative ? undefined : "img"}
    >
      {decorative ? null : <title>{name}</title>}
    </ServiceIcon>
  );
}
