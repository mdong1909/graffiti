import { BlogPostIcon } from "@graffiti/ui/conceptIcons";
import { defineConcepts, ownedConcept, SHARED_CONCEPTS } from "@graffiti/ui/concepts";
import {
  CompassIcon,
  GitPullRequestIcon,
  HouseIcon,
  PushPinIcon,
  SlidersHorizontalIcon,
} from "@phosphor-icons/react";

import adminTool from "../tools/admin/tool.ts";
import alertsTool from "../tools/alerts/tool.ts";
import appsTool from "../tools/apps/tool.ts";
import auditTool from "../tools/audit/tool.ts";
import changesTool from "../tools/changes/tool.ts";
import codeTool from "../tools/code/tool.ts";
import emojiTool from "../tools/emoji/tool.ts";
import feedTool from "../tools/feed/tool.ts";
import feedbackTool from "../tools/feedback/tool.ts";
import inboxTool from "../tools/inbox/tool.ts";
import integrationsTool from "../tools/integrations/tool.ts";
import incidentsSource from "../tools/jira/incidents.feed-source.ts";
import { SOURCE_LOOKS } from "../tools/news/looks.ts";
import newsTool from "../tools/news/tool.ts";
import newPeopleSource from "../tools/people/feed-source.ts";
import peopleTool from "../tools/people/tool.ts";
import permissionsTool from "../tools/permissions/tool.ts";
import searchTool from "../tools/search/tool.ts";
import servicesTool from "../tools/services/tool.ts";
import teamsTool from "../tools/teams/tool.ts";
import ticketsTool from "../tools/tickets/tool.ts";
import wikiTool from "../tools/wiki/tool.ts";
import { serviceLook } from "./services/serviceLook.ts";

const GOOGLE_CHAT = serviceLook("google-chat");

/**
 * Every idea Graffiti names in more than one place, with the one icon and color its marks, lines,
 * and chips draw. A concept a tool or feed source owns reads that definition, so changing a tool's
 * look changes it everywhere. Spruce is only for Graffiti itself. Families of kinds keep their own
 * tables: issue types (`IssueTypeMark`), change kinds (`KIND_LOOKS`), and news sources
 * (`SOURCE_LOOKS`). The icons skill says how to add one.
 */
export const CONCEPTS = defineConcepts({
  ...SHARED_CONCEPTS,

  graffiti: {
    label: "Graffiti",
    icon: SOURCE_LOOKS.graffiti.icon,
    color: "spruce",
    use: "Log, toggle",
  },
  home: { label: "Homepage", icon: HouseIcon, color: "spruce", use: "Sidebar, rail" },
  pin: { label: "Pin", icon: PushPinIcon, color: "spruce", use: "Pinned panel" },
  customize: {
    label: "Customize",
    icon: SlidersHorizontalIcon,
    color: "spruce",
    use: "Sidebar, homepage",
  },
  tour: { label: "Tour", icon: CompassIcon, color: "spruce", use: "Tour, hints" },
  admin: { label: "Admin", ...ownedConcept(adminTool, "Admin tool"), use: "Admin, rail" },

  person: {
    label: "Person",
    ...ownedConcept(peopleTool, "People tool"),
    use: "Profiles, mentions",
  },
  newPerson: {
    label: "New person",
    ...ownedConcept(newPeopleSource, "New people source"),
    use: "New people",
  },
  team: { label: "Team", ...ownedConcept(teamsTool, "Teams tool"), use: "Teams, mentions" },

  ticket: { label: "Ticket", ...ownedConcept(ticketsTool, "Tickets tool"), use: "Jira, sprint" },
  service: {
    label: "Service",
    ...ownedConcept(servicesTool, "Services tool"),
    use: "Your services",
  },
  mergeRequest: {
    label: "Merge request",
    icon: GitPullRequestIcon,
    color: codeTool.color,
    from: "Code tool’s color",
    use: "Every list",
  },
  deploy: { label: "Deploy", ...ownedConcept(changesTool, "Changes tool"), use: "Deploy panels" },
  alert: { label: "Alert", ...ownedConcept(alertsTool, "Alerts tool"), use: "Alerts, lines" },
  incident: {
    label: "Incident",
    ...ownedConcept(incidentsSource, "Incidents source"),
    use: "Incidents, lines",
  },
  inbox: { label: "Inbox", ...ownedConcept(inboxTool, "Inbox tool"), use: "Waiting on you" },

  wiki: { label: "Wiki page", ...ownedConcept(wikiTool, "Wiki tool"), use: "Links, lines" },
  wikiBlog: {
    label: "Wiki blog post",
    icon: BlogPostIcon,
    color: wikiTool.color,
    from: "Wiki tool’s color",
    use: "Wiki blogs",
  },
  news: { label: "News", ...ownedConcept(newsTool, "News tool"), use: "News, lines" },
  emoji: { label: "Emoji", ...ownedConcept(emojiTool, "Emoji tool"), use: "Emoji, lines" },
  app: { label: "App", ...ownedConcept(appsTool, "Apps tool"), use: "Reviews, lines" },
  feedback: {
    label: "Feedback",
    ...ownedConcept(feedbackTool, "Feedback tool"),
    use: "Help, lines",
  },
  activity: { label: "Activity", ...ownedConcept(feedTool, "Feed tool"), use: "Activity panel" },
  search: { label: "Search", ...ownedConcept(searchTool, "Search tool"), use: "Search everywhere" },
  chatSpace: {
    label: "Chat space",
    icon: GOOGLE_CHAT.icon,
    color: GOOGLE_CHAT.color,
    from: GOOGLE_CHAT.name,
    use: "Help panel",
  },

  access: {
    label: "Access",
    ...ownedConcept(permissionsTool, "Permissions tool"),
    use: "Access requests",
  },
  audit: { label: "Audit", ...ownedConcept(auditTool, "Audit log tool"), use: "Audit log" },
  integration: {
    label: "Integration",
    ...ownedConcept(integrationsTool, "Integrations tool"),
    use: "Connect prompts",
  },
});

/** A concept's ID in Graffiti's list. */
export type GraffitiConceptId = keyof typeof CONCEPTS;
