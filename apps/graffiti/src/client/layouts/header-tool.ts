import type { AppHeaderTool } from "@graffiti/shell/AppHeader.tsx";

import { getToolForPath } from "~/tools/registry";

import { getPlaceForPath } from "../navigation/app-places";
import { shouldHideAppFrame } from "./layout-mode";

/** The tool or place the header names on a page, or null for a page of neither and one that hides the header. */
export const getHeaderTool = (path: string): AppHeaderTool | null => {
  if (shouldHideAppFrame(path)) {
    return null;
  }

  const tool = getToolForPath(path);

  if (tool) {
    return {
      name: () => tool.name,
      description: () => tool.description,
      icon: tool.icon,
      color: tool.color,
      href: tool.href,
      back: path !== tool.href,
    };
  }

  const place = getPlaceForPath(path);

  if (place) {
    return {
      name: () => place.name,
      icon: place.icon,
      color: place.color,
      href: place.href,
      back: path !== place.href && !place.switchesTo?.includes(path),
    };
  }

  return null;
};
