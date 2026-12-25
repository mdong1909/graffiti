import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import type { TeamMemberRole } from "@graffiti/shared/records/enums.ts";

import type { Tool } from "./define";

const TOOLS: ReadonlyArray<Tool> = Object.values(
  import.meta.glob<Tool>("./*/tool.ts", {
    eager: true,
    import: "default",
  }),
).sort((a, b) => Number(b.href === "/") - Number(a.href === "/") || a.name.localeCompare(b.name));

/**
 * Every tool, home first and the rest by name. A folder in `src/tools/` with a `tool.ts` is one; there is no list to add it to.
 */
export const getTools = () => TOOLS;

/**
 * The tools a role may see. Null is someone with no membership now, who sees none.
 */
export const getVisibleTools = (role: TeamMemberRole | null): ReadonlyArray<Tool> =>
  role === null ? [] : TOOLS.filter((tool) => hasPermission(role, tool.permission));

/**
 * The tool a path belongs to, or null for a page of the app's own.
 */
export const getToolForPath = (path: string): Tool | null =>
  TOOLS.find(({ href }) => path === href || path.startsWith(`${href}/`)) ?? null;
