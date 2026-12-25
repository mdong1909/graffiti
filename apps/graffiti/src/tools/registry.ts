import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import type { MemberAccess } from "@graffiti/shared/constants/permissions.ts";
import type { TeamSession } from "@graffiti/shared/types/team/team-session.ts";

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
export const getVisibleTools = (access: MemberAccess | null): ReadonlyArray<Tool> =>
  access === null ? [] : TOOLS.filter((tool) => hasPermission(access, tool.permission));

/**
 * Whether a tool waits for something the estate hasn't added yet.
 */
export const isToolLocked = ({ needs }: Tool, team: Pick<TeamSession, "hasMap"> | null) =>
  needs === "map" && !team?.hasMap;

/**
 * The tool a path belongs to, or null for a page of the app's own.
 */
export const getToolForPath = (path: string): Tool | null =>
  TOOLS.find(({ href }) => path === href || path.startsWith(`${href}/`)) ?? null;
