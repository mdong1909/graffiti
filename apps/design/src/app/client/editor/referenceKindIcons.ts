import { FileCodeIcon, FileTextIcon, UserIcon, UsersThreeIcon } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";

import { serviceLook } from "../services/serviceLook.ts";

/**
 * Each reference kind's icon (`REFERENCE_KINDS`' names): the `@` picker's rows for what a typed
 * key or pasted link names, and Help's list of what can be referenced.
 */
export const REFERENCE_KIND_ICONS: ReadonlyMap<string, Icon> = new Map<string, Icon>([
  ["person", UserIcon],
  ["team", UsersThreeIcon],
  ["github", serviceLook("github").icon],
  ["gitlab", serviceLook("gitlab").icon],
  ["code", FileCodeIcon],
  ["wiki", FileTextIcon],
  ["jira", serviceLook("jira").icon],
]);
