import type { Icon } from "@phosphor-icons/react";
import type { SimpleIcon } from "simple-icons";

import { brandIcon } from "./brandIcon.tsx";

/**
 * A brand mark from Simple Icons (`import { siJira } from "simple-icons"`) as a Phosphor-style
 * icon, for services Phosphor has no logo for. It takes the same props, so a tool can use it as
 * its `icon`, and draws in the current color, so it picks up the tool's color like any other.
 * Like Phosphor's own icons it reads `IconContext`, so a `Mark` or any other provider sizes it,
 * with its own props winning. `weight` does nothing: a brand mark is one filled path.
 */
export function simpleIcon(icon: SimpleIcon): Icon {
  return brandIcon({ name: icon.title, paths: [{ d: icon.path }] });
}
