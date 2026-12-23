import { Section as ShellSection } from "@graffiti/shell/layouts/index.ts";
import type { ComponentProps } from "react";
import type { RouteUrl } from "void/routes";

import { SourceLink } from "./services/SourceLink.tsx";
import type { SectionSource } from "./services/SourceLink.tsx";

/**
 * The shell's `Section` (`@graffiti/shell/layouts/index.ts`), which fails in place, with Graffiti's typed
 * routes for `href` and `source` naming the outside service its content comes from, drawn as a
 * `SourceLink` at the heading's far end.
 */
export function Section({
  source,
  ...props
}: Omit<ComponentProps<typeof ShellSection>, "href" | "source"> & {
  href?: RouteUrl | undefined;
  source?: SectionSource | undefined;
}) {
  return <ShellSection {...props} source={source && <SourceLink {...source} />} />;
}
