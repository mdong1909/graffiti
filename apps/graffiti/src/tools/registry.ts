import { hasSomePermission } from "@graffiti/shared/constants/permissions.ts";
import type { MemberAccess } from "@graffiti/shared/constants/permissions.ts";
import type { TeamSession } from "@graffiti/shared/types/team/team-session.ts";

import type { Tool } from "./define";
import { FILES_PATH } from "./files/paths";
import { ISSUES_PATH } from "./issues/paths";

/** The tools listed before the rest, in this order. */
const FIRST_HREFS: ReadonlyArray<Tool["href"]> = ["/", FILES_PATH];

const getRank = ({ href }: Tool) => {
  const index = FIRST_HREFS.indexOf(href);

  return index === -1 ? FIRST_HREFS.length : index;
};

const TOOLS: ReadonlyArray<Tool> = Object.values(
  import.meta.glob<Tool>("./*/tool.ts", {
    eager: true,
    import: "default",
  }),
).sort((a, b) => getRank(a) - getRank(b) || a.name.localeCompare(b.name));

/**
 * Every tool: home, files, then the rest by name. A folder in `src/tools/` with a `tool.ts` is one; there is no list to add it to.
 */
export const getTools = () => TOOLS;

/**
 * The tools a role may see. Null is someone with no membership now, who sees none.
 */
export const getVisibleTools = (access: MemberAccess | null): ReadonlyArray<Tool> =>
  access === null ? [] : TOOLS.filter((tool) => hasSomePermission(access, tool.permission));

/**
 * Where the logo leads. `/` sends a contractor to their issues, but only a request to the server follows that.
 */
export const getHomePath = (access: MemberAccess | null) =>
  access === null || getVisibleTools(access).some(({ href }) => href === "/") ? "/" : ISSUES_PATH;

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
