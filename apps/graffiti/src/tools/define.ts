import type { Permission } from "@graffiti/shared/constants/permissions.ts";
import type { Shortcut } from "@graffiti/shared/shortcuts/define.ts";
import type { ToolColor } from "@graffiti/shared/theme/color.ts";
import type { Icon } from "@phosphor-icons/react";
import type { LinkProps } from "@void/react";

/**
 * One of the app's tools, as everything that lists tools reads it.
 */
export type Tool = {
  name: string;

  /**
   * Its home. Every page under it belongs to the tool.
   */
  href: LinkProps["href"];

  icon: Icon;
  color: ToolColor;
  description: string;

  /**
   * What a person must hold to see the tool, or a list to hold any one of. Its pages and data check for themselves; this only decides who is shown it.
   */
  permission: Permission | ReadonlyArray<Permission>;

  /**
   * What the estate's settings have to have first. Until then the tool is listed with a lock, and says so when it's
   * opened.
   */
  needs?: "map";

  /**
   * Works, but isn't finished: marked Alpha beside its name in the navigation, the header and search.
   */
  alpha?: true;

  /**
   * What opens its home from any page: `defineGoToShortcut`.
   */
  shortcut?: Shortcut;

  /**
   * What works on its own pages, for Help's list. The pages bind them.
   */
  pageShortcuts?: ReadonlyArray<Shortcut>;

  /**
   * More of them, which only work for whoever holds the permission.
   */
  limitedShortcuts?: {
    permission: Permission;
    shortcuts: ReadonlyArray<Shortcut>;
  };
};

/**
 * Type-checks a tool in `src/tools/<tool>/tool.ts`.
 */
export const defineTool = (tool: Tool): Tool => tool;
