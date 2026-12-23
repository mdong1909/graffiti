import type { ToolColor } from "@graffiti/shared/theme/color.ts";
/**
 * Help's topics, what Help's search finds, and where each opens: one list that the Help panel
 * (`src/client/help/`) and the /help pages both read. Topic bodies are built from the lists the
 * app itself reads (`GRAFFITI_SHORTCUTS`, `REFERENCE_KINDS`, the editor's blocks, the services people
 * connect), so they change when those do.
 */
import {
  AppWindowIcon,
  BrowserIcon,
  KeyboardIcon,
  LockKeyIcon,
  MagnifyingGlassIcon,
  PaletteIcon,
  ChatCenteredTextIcon,
  PencilSimpleLineIcon,
  PlugIcon,
  RocketLaunchIcon,
  SparkleIcon,
  UserCircleIcon,
  UsersThreeIcon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";

import { CONCEPTS } from "../../client/concepts.ts";

export const HELP_TOPIC_SLUGS = [
  "start",
  "whats-new",
  "customize",
  "appearance",
  "search",
  "writing",
  "references",
  "availability",
  "profile",
  "shortcuts",
  "connections",
  "access",
  "apps",
  "new-tab",
  "feedback",
] as const;

export type HelpTopicSlug = (typeof HELP_TOPIC_SLUGS)[number];

export type HelpTopic = {
  slug: HelpTopicSlug;
  title: string;
  description: string;
  icon: Icon;
  /**
   * Its icon's color, from the palette tools use, meaning something where it can (Search is the
   * Search tool's violet, Connecting services Integrations' indigo). Neighbors in the list differ.
   * Cyan, teal, and lime stay out: their icons fall under 3:1 on a light tint.
   */
  color: ToolColor;
  /** Its parts' headings, for search. */
  sections: ReadonlyArray<string>;
};

/** Every topic, in the order Help lists them. */
export const HELP_TOPICS: ReadonlyArray<HelpTopic> = [
  {
    slug: "start",
    title: "Getting started",
    description: "What Graffiti is, and a tour of it.",
    icon: RocketLaunchIcon,
    color: "blue",
    sections: ["What Graffiti is", "Your setup", "Take the tour"],
  },
  {
    slug: "whats-new",
    title: "What’s new",
    description: "The newest changes to Graffiti.",
    icon: SparkleIcon,
    color: "violet",
    sections: [],
  },
  {
    slug: "customize",
    title: "Sidebar and homepage",
    description: "Pin the tools you use, and choose the homepage’s panels.",
    icon: CONCEPTS.customize.icon,
    // Customize is plum, the accent, which Help keeps off its topics.
    color: "orange",
    sections: ["Pin tools", "Customize the homepage"],
  },
  {
    slug: "appearance",
    title: "Appearance",
    description: "Change colors, code, region formats, and accessibility settings.",
    icon: PaletteIcon,
    color: "grape",
    sections: ["Open Appearance", "Colors", "Code", "Region", "Accessibility", "Reset a setting"],
  },
  {
    slug: "search",
    title: "Search",
    description: "Search across Graffiti, or inside one tool.",
    icon: MagnifyingGlassIcon,
    color: "violet",
    sections: ["Open search", "Go to a key or link", "Search one tool", "From a terminal"],
  },
  {
    slug: "writing",
    title: "Writing",
    description: "Formatting, blocks, mentions, links, images, and reactions.",
    icon: PencilSimpleLineIcon,
    color: "pink",
    sections: ["Insert", "Blocks", "Text", "Links and images", "Reactions"],
  },
  {
    slug: "references",
    title: "Mentions and references",
    description: "Mention someone or link to something, and Graffiti shows what it is.",
    icon: UsersThreeIcon,
    color: "blue",
    sections: [
      "Add one",
      "What you can reference",
      "Change one",
      "When a reference shows less",
      "Limitations",
      "Keep it as text",
    ],
  },
  {
    slug: "availability",
    title: "Availability",
    description: "Set your working hours, and plan a time with someone or a team.",
    icon: CONCEPTS.availability.icon,
    color: CONCEPTS.availability.color,
    sections: ["Your working hours", "Plan a time", "Plan with a team", "Calendars"],
  },
  {
    slug: "profile",
    title: "Your profile",
    description: "When you were last online, and how many people visit your profile.",
    icon: UserCircleIcon,
    color: "violet",
    sections: ["Last online", "Profile views"],
  },
  {
    slug: "shortcuts",
    title: "Keyboard shortcuts",
    description: "Every shortcut in Graffiti.",
    icon: KeyboardIcon,
    color: "grape",
    sections: [],
  },
  {
    slug: "connections",
    title: "Connecting services",
    description: "What each service shows once connected, and why you reconnect.",
    icon: PlugIcon,
    color: "indigo",
    sections: ["What each one shows", "Every 12 hours"],
  },
  {
    slug: "feedback",
    title: "Sending feedback",
    description: "Report a bug or suggest an idea, with a screenshot of the page.",
    icon: ChatCenteredTextIcon,
    color: "pink",
    sections: ["Send feedback", "What’s sent with it", "After you send it"],
  },
  {
    slug: "access",
    title: "Managing access",
    description: "Choose the people and teams who own a record, or who can see your Wall.",
    icon: LockKeyIcon,
    color: "blue",
    sections: ["Add or remove an owner", "Your Wall", "Who’s listed", "Teams", "Changes"],
  },
  {
    slug: "apps",
    title: "Listing an app",
    description: "Add an app to the directory, and let it open inside Graffiti.",
    icon: AppWindowIcon,
    color: "violet",
    sections: [
      "Add your app",
      "Link to it from a deploy",
      "Open inside Graffiti",
      "After it’s listed",
    ],
  },
  {
    slug: "new-tab",
    title: "New tab page",
    description: "Open the homepage without the sidebar in new tabs or when your browser starts.",
    icon: BrowserIcon,
    color: "orange",
    sections: ["Open new tabs on Graffiti", "Open Graffiti when Chrome starts"],
  },
];

export function isHelpTopic(value: string): value is HelpTopicSlug {
  return HELP_TOPIC_SLUGS.some((slug) => slug === value);
}

export function helpTopic(slug: HelpTopicSlug): HelpTopic {
  const found = HELP_TOPICS.find((topic) => topic.slug === slug);
  if (!found) {
    throw new Error(`No Help topic named ${slug}`);
  }
  return found;
}

/** A topic's page, or Help's own with none. */
export function helpHref(slug?: HelpTopicSlug | null): "/help" | `/help/${HelpTopicSlug}` {
  return slug ? `/help/${slug}` : "/help";
}

/** Questions people ask, each answered by a topic: what Help's search finds first. */
export const HELP_ANSWERS: ReadonlyArray<{ title: string; topic: HelpTopicSlug; words: string }> = [
  { title: "Paste a Jira link", topic: "references", words: "jira issue key link paste" },
  { title: "Show a link as a reference", topic: "references", words: "link card preview" },
  { title: "Turn a reference back into text", topic: "references", words: "plain text undo" },
  { title: "Keep a reference as a link, not a card", topic: "references", words: "card inline" },
  { title: "Change where a link goes", topic: "writing", words: "edit link url unlink" },
  { title: "Add an image", topic: "writing", words: "image picture paste drop upload" },
  {
    title: "Link to a comment, post, or reply",
    topic: "writing",
    words: "permalink link comment post reply wall share copy time",
  },
  {
    title: "React to a post or story",
    topic: "writing",
    words: "reaction react emoji post story wall news activity who reacted",
  },
  {
    title: "Why you reconnect every 12 hours",
    topic: "connections",
    words: "connect access 12 hours expired signed out",
  },
  { title: "Pin a tool to the sidebar", topic: "customize", words: "pin sidebar customize" },
  { title: "Reorder the sidebar", topic: "customize", words: "drag move order sidebar pins" },
  {
    title: "Choose the homepage’s panels",
    topic: "customize",
    words: "homepage panels add remove customize rows",
  },
  { title: "Switch to dark mode", topic: "appearance", words: "dark light mode theme night" },
  { title: "Use your own color", topic: "appearance", words: "accent color custom theme base" },
  {
    title: "Show times in 24-hour format",
    topic: "appearance",
    words: "24 hour clock time format",
  },
  { title: "Make text larger", topic: "appearance", words: "text size font bigger zoom" },
  { title: "Turn off animations", topic: "appearance", words: "motion animation reduce" },
  { title: "Search inside one tool", topic: "search", words: "scope filter tool" },
  {
    title: "Open a ticket or page by its key or link",
    topic: "search",
    words: "go to key link url paste jump open",
  },
  {
    title: "Set your working hours",
    topic: "availability",
    words: "working hours availability schedule time zone",
  },
  {
    title: "Find a time to meet",
    topic: "availability",
    words: "meeting plan schedule calendar free busy",
  },
  {
    title: "Hide when you’re online",
    topic: "profile",
    words: "online away last seen active status presence hide privacy",
  },
  {
    title: "Count visits to your profile",
    topic: "profile",
    words: "profile views visits visitors viewed count",
  },
  {
    title: "Find a time for a team",
    topic: "availability",
    words: "team group meeting plan schedule everyone",
  },
  {
    title: "Add your app to the directory",
    topic: "apps",
    words: "app list submit directory launcher review deploy",
  },
  {
    title: "Open an app inside Graffiti",
    topic: "apps",
    words: "app embed frame iframe frame-ancestors hello new tab",
  },
  {
    title: "Add an owner to an app",
    topic: "access",
    words: "manage access owner share permission team remove",
  },
  {
    title: "Choose who can see or comment on your Wall",
    topic: "access",
    words: "wall comment reply lock hide private visibility who can see",
  },
  { title: "Report a bug", topic: "feedback", words: "bug feedback screenshot report idea" },
  {
    title: "Use Graffiti as your new tab page",
    topic: "new-tab",
    words: "new tab chrome safari browser startup extension",
  },
];

/** A shortcut as search reads it: what it does. */
export type SearchableShortcut = { does: string };

/** A reference kind as search reads it. */
export type SearchableKind = { label: string; typed?: string | undefined };

export type HelpHit<S extends SearchableShortcut = SearchableShortcut> =
  | { kind: "shortcut"; shortcut: S }
  | { kind: "topic"; topic: HelpTopicSlug; title: string };

/**
 * What Help's search finds for `query`: shortcuts by what they do, then answers, reference kinds
 * (by name or what to type), and topics and their parts' headings, each topic part listed once.
 */
export function searchHelp<S extends SearchableShortcut>(
  query: string,
  shortcuts: ReadonlyArray<S>,
  kinds: ReadonlyArray<SearchableKind>,
): Array<HelpHit<S>> {
  const q = query.trim().toLowerCase();
  if (!q) {
    return [];
  }
  const matches = (text: string) => text.toLowerCase().includes(q);
  const hits: Array<HelpHit<S>> = shortcuts.flatMap((shortcut) =>
    matches(shortcut.does) ? [{ kind: "shortcut" as const, shortcut }] : [],
  );
  const seen = new Set<string>();
  const add = (topic: HelpTopicSlug, title: string) => {
    if (!seen.has(title)) {
      seen.add(title);
      hits.push({ kind: "topic", topic, title });
    }
  };
  for (const answer of HELP_ANSWERS) {
    if (matches(`${answer.title} ${answer.words}`)) {
      add(answer.topic, answer.title);
    }
  }
  for (const kind of kinds) {
    if (matches(kind.label) || (kind.typed !== undefined && matches(kind.typed))) {
      add("references", kind.label);
    }
  }
  for (const topic of HELP_TOPICS) {
    for (const title of [topic.title, ...topic.sections]) {
      if (matches(title)) {
        add(topic.slug, title);
      }
    }
  }
  return hits;
}

/**
 * The topics Help suggests first for the page someone is on: connecting when a service they need
 * isn't connected, writing and references where people write, and getting started elsewhere.
 */
export function suggestedTopics(path: string, unconnected: number): Array<HelpTopicSlug> {
  const topics: Array<HelpTopicSlug> = [];
  if (unconnected > 0) {
    topics.push("connections");
  }
  if (/^\/(?:wiki|chat|~|\+)/.test(path)) {
    topics.push("writing", "references");
  } else if (path.startsWith("/search")) {
    topics.push("search");
  } else {
    topics.push("start", "shortcuts");
  }
  return topics.slice(0, 3);
}
