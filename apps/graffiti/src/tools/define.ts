import type { Permission } from "@graffiti/shared/constants/permissions.ts";
import type { ToolColor } from "@graffiti/shared/theme/color.ts";
import type { Icon } from "@phosphor-icons/react";

/**
 * One of the app's tools, as everything that lists tools reads it.
 */
export type Tool = {
  name: string;

  /**
   * Its home. Every page under it belongs to the tool.
   */
  href: string;
  icon: Icon;
  color: ToolColor;
  description: string;

  /**
   * What a person must hold to see the tool. Its pages and data check for themselves; this only decides who is shown it.
   */
  permission: Permission;

  /**
   * The keys that open its home, as `react-hotkeys-hook` reads them.
   */
  shortcut?: string;

  /**
   * Places inside the tool that the command menu offers beside its home.
   */
  links?: ReadonlyArray<ToolLink>;
};

type ToolLink = {
  label: string;
  href: string;
};

/**
 * Type-checks a tool in `src/tools/<tool>/tool.ts`.
 */
export const defineTool = (tool: Tool): Tool => tool;
