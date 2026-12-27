import type { ToolColor } from "@graffiti/shared/theme/color.ts";
import type { Icon } from "@phosphor-icons/react";
import {
  CheckSquareIcon,
  ClockIcon,
  FolderIcon,
  GavelIcon,
  GearSixIcon,
  HouseIcon,
  ListChecksIcon,
  MapTrifoldIcon,
  SignatureIcon,
  StorefrontIcon,
  ToolboxIcon,
  UserIcon,
} from "@phosphor-icons/react";

export type Tool = {
  slug: string;
  name: string;
  /** Its home. Every page under it belongs to the tool. */
  href: string;
  icon: Icon;
  color: ToolColor;
  description: string;
  /** In the phone's tab bar, which fits five. */
  isTab: boolean;
};

/**
 * The estate app's tools, from `.agents/plans/0018_estate-app-architecture.md`. All of them are here, built or
 * not, because this app is where they are drawn first; the real app lists only the ones it has.
 * Settings isn't one of them: it's here so its pages, and the admin's, have a place to be sketched.
 *
 * They sit under `/tools`, not at `/files` as in the real app: a page at `/[tool]/[sketch]` would also answer
 * for `/pages/layout.tsx`, which is how the dev server hands the browser this app's own code.
 */
export const TOOLS: ReadonlyArray<Tool> = [
  {
    slug: "feed",
    name: "Home",
    href: "/tools/feed",
    icon: HouseIcon,
    color: "pink",
    description: "What is waiting for you, and what happened across the estate.",
    isTab: true,
  },
  {
    slug: "tasks",
    name: "Tasks",
    href: "/tools/tasks",
    icon: CheckSquareIcon,
    color: "blue",
    description: "What is waiting on you.",
    isTab: false,
  },
  {
    slug: "issues",
    name: "Issues",
    href: "/tools/issues",
    icon: ListChecksIcon,
    color: "indigo",
    description: "Everything that needs following up, and what has gone quiet.",
    isTab: true,
  },
  {
    slug: "equipment",
    name: "Equipment",
    href: "/tools/equipment",
    icon: ToolboxIcon,
    color: "green",
    description: "Everything the estate looks after, from lifts to lounge chairs.",
    isTab: false,
  },
  {
    slug: "esignature",
    name: "eSignature",
    href: "/tools/esignature",
    icon: SignatureIcon,
    color: "violet",
    description: "Contracts to send and sign.",
    isTab: true,
  },
  {
    slug: "files",
    name: "Files",
    href: "/tools/files",
    icon: FolderIcon,
    color: "orange",
    description: "The estate’s filed records.",
    isTab: true,
  },
  {
    slug: "tenders",
    name: "Tenders",
    href: "/tools/tenders",
    icon: GavelIcon,
    color: "teal",
    description: "Bids from vendors and the council’s votes.",
    isTab: true,
  },
  {
    slug: "vendors",
    name: "Vendors",
    href: "/tools/vendors",
    icon: StorefrontIcon,
    color: "grape",
    description: "The companies the estate deals with, and what each has done.",
    isTab: false,
  },
  {
    slug: "attendance",
    name: "Attendance",
    href: "/tools/attendance",
    icon: ClockIcon,
    color: "cyan",
    description: "When the agent’s employees clocked in and out.",
    isTab: false,
  },
  {
    slug: "map",
    name: "Map",
    href: "/tools/map",
    icon: MapTrifoldIcon,
    color: "green",
    description: "The estate’s plan, with what is going on at each place.",
    isTab: false,
  },
  {
    slug: "people",
    name: "People",
    href: "/tools/people",
    icon: UserIcon,
    color: "blue",
    description: "Who’s who on the estate, and what each person is working on.",
    isTab: false,
  },
  {
    slug: "settings",
    name: "Settings",
    href: "/tools/settings",
    icon: GearSixIcon,
    color: "grape",
    description: "Your account, the team and the site.",
    isTab: false,
  },
];

export const findTool = (slug: string) => TOOLS.find((tool) => tool.slug === slug) ?? null;

/** The tool a path belongs to, or null for a page of the app's own. */
export const findToolForPath = (path: string) =>
  TOOLS.find((tool) => path === tool.href || path.startsWith(`${tool.href}/`)) ?? null;
