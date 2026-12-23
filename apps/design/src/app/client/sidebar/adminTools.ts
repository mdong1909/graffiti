import { navTools } from "../../tools/registry.ts";
import type { NavTool } from "../../tools/registry.ts";

/**
 * Admin-only tools, in the order the sidebar shows them to admins: above their pinned tools,
 * outside the pinned list, so they're never pinned, recent or saved, and nobody else's sidebar
 * changes.
 */
export const ADMIN_TOOL_HREFS = ["/admin", "/audit"] as const;

/** The admin tools a viewer's sidebar shows: all of them for an admin, none for anyone else. */
export function adminSidebarTools(
  isAdmin: boolean,
  tools: ReadonlyArray<NavTool> = navTools(),
): Array<NavTool> {
  if (!isAdmin) {
    return [];
  }
  return ADMIN_TOOL_HREFS.flatMap((href) => tools.find((tool) => tool.href === href) ?? []);
}
