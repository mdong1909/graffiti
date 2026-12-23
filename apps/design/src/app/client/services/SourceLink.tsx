import { linkAttributes } from "@graffiti/shared/links.ts";
import { openInLabel } from "@graffiti/ui/OpenInButton";
import { Tooltip } from "@mantine/core";
import { ArrowUpRightIcon } from "@phosphor-icons/react";

import type { ServiceId } from "../../shared/services/index.generated.ts";
import { serviceLook } from "./serviceLook.ts";
import { ServiceMark } from "./ServiceMark.tsx";

import classes from "./SourceLink.module.css";

/**
 * Where a section's content comes from, as a link to the original: the Jira filter, the
 * Confluence space, the team's Backstage page. A source shows only when it opens something the
 * reader would go to for more, so `href` is required. A bare service name with nothing to open
 * says where the data was fetched, which isn't the reader's concern, so it's left out.
 */
export type SectionSource = {
  service: ServiceId;
  /** The original in that service, opened by the caption. */
  href: string;
};

/** A section's source when there's an original to open, and none without one. */
export function sourceAt(
  service: ServiceId,
  href: string | null | undefined,
): SectionSource | undefined {
  return href ? { service, href } : undefined;
}

/**
 * Says where something Graffiti shows comes from, at the end of a section's heading: the
 * service's mark and name, opening the original in a new tab. Sections take it as `source`
 * rather than placing it themselves.
 */
export function SourceLink({ service, href }: SectionSource) {
  const { name } = serviceLook(service);
  const content = (
    <>
      <ServiceMark service={service} size={12} decorative />
      {name}
    </>
  );
  return (
    <Tooltip label={openInLabel(name)}>
      <a
        className={classes.source}
        href={href}
        {...linkAttributes(href)}
        aria-label={`From ${name}. ${openInLabel(name)}`}
      >
        {content}
        <ArrowUpRightIcon size={10} weight="bold" className={classes.arrow} aria-hidden />
      </a>
    </Tooltip>
  );
}
