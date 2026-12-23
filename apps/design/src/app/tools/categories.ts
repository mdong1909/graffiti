import type { CatalogCategory } from "@graffiti/ui/Catalog";
import {
  BriefcaseIcon,
  HandWavingIcon,
  HardDrivesIcon,
  LightbulbIcon,
  LockKeyIcon,
} from "@phosphor-icons/react";
import { fbs } from "fbtee";

/** The All tools section a tool is listed under, set in its `tool.ts`. */
export type ToolCategoryId = "work" | "people" | "production" | "knowledge" | "access";

/** All tools' categories, in the order its rail lists them, worded when they're shown. */
export function toolCategories(): ReadonlyArray<CatalogCategory & { id: ToolCategoryId }> {
  return [
    {
      id: "work",
      label: fbs("Your work", "All tools category for tools about the viewer's own tasks and code"),
      icon: BriefcaseIcon,
      color: "blue",
    },
    {
      id: "people",
      label: fbs("People", "All tools category for tools about colleagues, teams, and news"),
      icon: HandWavingIcon,
      color: "pink",
    },
    {
      id: "production",
      label: fbs("Production", "All tools category for tools about services, deploys, and alerts"),
      icon: HardDrivesIcon,
      color: "orange",
    },
    {
      id: "knowledge",
      label: fbs("Knowledge", "All tools category for documentation, search, and help"),
      icon: LightbulbIcon,
      color: "cyan",
    },
    {
      id: "access",
      label: fbs("Access", "All tools category for connections, permissions, and admin tools"),
      icon: LockKeyIcon,
      color: "indigo",
    },
  ];
}
