import type { BrandColor, ToolColor } from "@graffiti/shared/theme/color.ts";
import {
  BuildingsIcon,
  CalendarBlankIcon,
  CalendarPlusIcon,
  ChatTeardropDotsIcon,
  ClockCounterClockwiseIcon,
  ClockIcon,
  EyeIcon,
  GearSixIcon,
  GitMergeIcon,
  GlobeHemisphereWestIcon,
  GlobeIcon,
  HourglassIcon,
  KeyIcon,
  KeyboardIcon,
  LinkSimpleIcon,
  LockSimpleIcon,
  MegaphoneIcon,
  NotebookIcon,
  PencilRulerIcon,
  PencilSimpleLineIcon,
  ScrollIcon,
  SealCheckIcon,
  SignInIcon,
  TableIcon,
  TimerIcon,
  TreeStructureIcon,
  UserPlusIcon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";

import { LimitIcon, PagerIcon, RemovedSecretIcon, ReviewIcon } from "./conceptIcons.tsx";

/** What a concept draws: one icon and one palette color, or gray for a fact every row has. */
export interface ConceptLook {
  icon: Icon;
  color: ToolColor | BrandColor | "gray";
}

/**
 * An idea the app names in many places (a person, a ticket, a deploy, time), with the one look
 * every mark, line, and chip about it draws instead of picking its own.
 */
export interface Concept extends ConceptLook {
  label: string;
  /** Where it shows, in a few words. */
  use: string;
  /** The definition it reads, when a tool, source, or service owns its look. */
  from?: string | undefined;
}

/** Something that owns its own look: a tool, a feed source, or a service. */
interface ConceptOwner {
  icon: Icon;
  color: ToolColor | "gray";
}

/**
 * A concept whose look a tool or source already owns, so it reads that definition rather than
 * repeating it. `change` is a product decision on top (Alerts take the bell).
 */
export function ownedConcept(
  owner: ConceptOwner,
  from: string,
  change?: Partial<ConceptOwner>,
): ConceptOwner & { from: string } {
  return { icon: change?.icon ?? owner.icon, color: change?.color ?? owner.color, from };
}

/**
 * An app's concept list, keeping each look's literal color, so a concept's look fits wherever a
 * tool color is required.
 */
export function defineConcepts<const List extends Record<string, Concept>>(list: List): List {
  return list;
}

/**
 * The concepts every app shares. An app spreads these into its own list beside the concepts its
 * tools and sources own, and the app's own color (spruce, in Graffiti) stays out of them.
 */
export const SHARED_CONCEPTS = defineConcepts({
  orgChart: { label: "Org chart", icon: TreeStructureIcon, color: "blue", use: "Your reports" },
  availability: {
    label: "Availability",
    icon: CalendarPlusIcon,
    color: "teal",
    use: "Planning a time",
  },
  timeZone: {
    label: "Time zone",
    icon: GlobeHemisphereWestIcon,
    color: "teal",
    use: "Time zones",
  },
  merged: { label: "Merged", icon: GitMergeIcon, color: "grape", use: "Every list" },
  review: { label: "Review", icon: ReviewIcon, color: "violet", use: "Reviews panel" },
  onCall: { label: "On call", icon: PagerIcon, color: "orange", use: "On call" },
  watching: { label: "Watching", icon: EyeIcon, color: "blue", use: "Watched pages" },
  writing: { label: "Writing", icon: PencilSimpleLineIcon, color: "pink", use: "Editor" },
  sketch: { label: "Sketch", icon: PencilRulerIcon, color: "pink", use: "Sketch shortcuts" },

  time: { label: "Time", icon: ClockIcon, color: "gray", use: "When something happened" },
  duration: {
    label: "How long it took",
    icon: TimerIcon,
    color: "gray",
    use: "How long an agent’s turn took",
  },
  date: { label: "Date", icon: CalendarBlankIcon, color: "gray", use: "Due dates" },
  recent: { label: "Recent", icon: ClockCounterClockwiseIcon, color: "blue", use: "Recent panel" },
  throwback: { label: "Throwback", icon: ScrollIcon, color: "cyan", use: "History panel" },
  waiting: { label: "Waiting", icon: HourglassIcon, color: "yellow", use: "Waiting panel" },
  approval: { label: "Approval", icon: SealCheckIcon, color: "teal", use: "Approved, ready" },
  link: { label: "Link", icon: LinkSimpleIcon, color: "gray", use: "Copy link" },
  private: { label: "Private", icon: LockSimpleIcon, color: "gray", use: "Only you" },

  secret: { label: "Secret", icon: KeyIcon, color: "yellow", use: "A project’s secrets" },
  removedSecret: {
    label: "Removed secret",
    icon: RemovedSecretIcon,
    color: "gray",
    use: "Secrets taken out of threads",
  },

  join: { label: "Join", icon: UserPlusIcon, color: "cyan", use: "Projects to ask to join" },
  company: {
    label: "Company",
    icon: BuildingsIcon,
    color: "indigo",
    use: "What admins set for everyone",
  },
  required: {
    label: "Required",
    icon: NotebookIcon,
    color: "yellow",
    use: "Instructions that win",
  },
  setting: { label: "Setting", icon: GearSixIcon, color: "blue", use: "Settings" },
  announcement: { label: "Announcement", icon: MegaphoneIcon, color: "orange", use: "Site banner" },
  proposal: { label: "Proposal", icon: ScrollIcon, color: "blue", use: "Proposed changes" },
  proposedMessage: {
    label: "Proposed message",
    icon: ChatTeardropDotsIcon,
    color: "teal",
    use: "Proposals in a thread",
  },
  signIn: { label: "Sign-in", icon: SignInIcon, color: "indigo", use: "Sign-in settings" },
  domain: { label: "Domain", icon: GlobeIcon, color: "teal", use: "Domains" },
  limit: { label: "Limit", icon: LimitIcon, color: "grape", use: "Limits, retention" },
  schema: { label: "Schema", icon: TableIcon, color: "gray", use: "Schema" },
  shortcuts: { label: "Shortcuts", icon: KeyboardIcon, color: "grape", use: "Anywhere shortcuts" },
});
