import { defineSetting, defineSettings } from "@graffiti/shared/admin/define.ts";
import type { AnySettingDefinition, SettingDefinitions } from "@graffiti/shared/admin/define.ts";
import { isExternalHref } from "@graffiti/shared/links.ts";
import { embedDomainsProblem, hostListProblem } from "@graffiti/shared/review/checks/index.ts";
import { z } from "zod";

import { BANNER_LINKS } from "../../shared/banner.ts";
import { tourAgainFrom } from "../../shared/first-run.ts";
import {
  DEFAULT_HOME_COLUMNS,
  startingColumnsSchema,
  startingColumnsProblem,
} from "../../shared/home-layout.ts";
import { HOME_PRESETS, PRESET_COLUMNS } from "../../shared/home-presets.ts";
import type { PresetColumns } from "../../shared/home-presets.ts";
import { PAUSABLE_FEATURES } from "../../shared/paused-features.ts";
import { FIXED_TOOL_HREFS, MAX_PINNED, currentToolHref } from "../../shared/sidebar.ts";
import { COMPANY_ZONES, OPEN_HOSTING } from "../apps/rules.ts";
import { NEWS_SOURCES } from "../news/item.ts";
import { seriesSettingProblem, seriesSettingSchema } from "../news/series.ts";
import { outsideApp } from "../outside-apps.ts";
import { navTools } from "../registry.ts";
import type { NavTool } from "../registry.ts";

/**
 * Every admin setting (`@graffiti/shared/admin/define.ts`), shown on `/admin` and read on the server with
 * `settings.value(key)` or in a fate resolver with `ctx.load.settings()`. A setting joins this
 * list with the code that reads it, keyed `<area>.<name>`, and its default is the constant it
 * replaces. Values that should only change with a code review stay in code and are listed in
 * `fixed.server.ts` instead. `defineSettings` adds the site banner (`site.banner`), whose links go
 * where `BANNER_LINKS` says.
 */
export const SETTINGS = defineSettings(
  {
    "firstRun.expectationsNotice": defineSetting({
      section: "general",
      label: "First-run notice",
      description:
        "Shows new people a short note before they connect services: Graffiti is an experiment, and they connect each service themselves.",
      schema: z.boolean(),
      default: true,
      tier: "standard",
      public: true,
    }),
    "firstRun.tourAgain": defineSetting({
      section: "general",
      label: "Show the tour again",
      description:
        "Anyone who finished or skipped the welcome and tour before this day sees them once more on the homepage. A date as YYYY-MM-DD; empty shows them to new people only.",
      schema: z.string().trim(),
      default: "",
      tier: "careful",
      check: tourAgainProblem,
    }),
    "features.paused": defineSetting({
      section: "general",
      label: "Paused features",
      description:
        "Turns these writes off until they’re removed from the list, and tells anyone who tries who paused it and why: emoji.upload, emoji.report, and profile.photo.",
      schema: z
        .array(z.enum(PAUSABLE_FEATURES))
        .refine(
          (features) => new Set(features).size === features.length,
          "List each feature once.",
        ),
      default: [],
      tier: "careful",
      storedSchema: storedList((names) => PAUSABLE_FEATURES.filter((name) => names.includes(name))),
    }),
    "sidebar.defaultPins": defineSetting({
      section: "general",
      label: "Default pins",
      description:
        "The tools pinned in the sidebar, in order, for anyone who hasn’t changed theirs. A tool added here is also pinned once in sidebars people have customized. One tool’s path per line, such as /wiki.",
      schema: z.array(z.string().trim()).min(1).max(MAX_PINNED),
      // Most useful first: what everyone reads and talks in every day (what's happening and
      // what's come in for you first), then finding people, teams, and services; tools added
      // later go at the end. Every tool a sidebar can pin, whatever its stage, so a test in
      // `registry.test.ts` fails when a new tool is left out; other Void apps wait to be pinned.
      default: [
        "/feed",
        "/inbox",
        "/wiki",
        "/news",
        "/people",
        "/teams",
        "/services",
        "/status",
        "/changes",
        "/alerts",
        "/chat",
        "/code",
        "/tickets",
        "/permissions",
        "/help",
        "/integrations",
        "/apps",
        "/emoji",
        "/cfi",
      ],
      tier: "careful",
      public: true,
      check: defaultPinsProblem,
      storedSchema: storedList((hrefs) => currentTools(hrefs, isPinnable)).pipe(
        z.array(z.string()).min(1),
      ),
    }),
    "tools.hidden": defineSetting({
      section: "general",
      label: "Hidden tools",
      description:
        "Removes these tools from the sidebar, search, and the homepage. Their pages show who hid them and why. One path per line, such as /chat. Set an end date to show them again automatically.",
      schema: z.array(z.string().trim()).max(50),
      default: [],
      tier: "careful",
      public: true,
      check: hiddenToolsProblem,
      storedSchema: storedList((hrefs) => currentTools(hrefs, isHideable)),
    }),
    "home.default": defineSetting({
      section: "home",
      label: "Default homepage",
      description:
        "The panels people see until they pick a preset or customize their homepage. A panel added here also appears once on homepages customized from the default.",
      schema: startingColumnsSchema,
      default: DEFAULT_HOME_COLUMNS,
      tier: "careful",
      public: true,
      check: startingColumnsProblem,
    }),
    "home.presets": defineSetting({
      section: "home",
      label: "Homepage presets",
      description:
        "The panels in each preset people can start their homepage from. A panel added to a preset also appears once on homepages customized from it.",
      schema: z.object({
        engineer: startingColumnsSchema,
        manager: startingColumnsSchema,
        leader: startingColumnsSchema,
      }),
      default: PRESET_COLUMNS,
      tier: "careful",
      public: true,
      check: (presets) => presetsProblem(presets),
    }),
    "emoji.dailyUploads": defineSetting({
      section: "emoji",
      label: "Daily uploads",
      description: "The most emoji one person can add in a day.",
      schema: z.number().int().min(1).max(1000),
      default: 20,
      tier: "standard",
      public: true,
    }),
    "emoji.dailyNameChanges": defineSetting({
      section: "emoji",
      label: "Daily name changes",
      description: "The most times one person can rename an emoji or edit its aliases in a day.",
      schema: z.number().int().min(1).max(1000),
      default: 30,
      tier: "standard",
      public: true,
    }),
    "emoji.reportsToHide": defineSetting({
      section: "emoji",
      label: "Reports to hide an emoji",
      description: "Once this many people report an emoji, it’s hidden until an admin reviews it.",
      schema: z.number().int().min(1).max(100),
      default: 3,
      tier: "careful",
    }),
    "news.sourcesOff": defineSetting({
      section: "news",
      label: "Disabled sources",
      description: "People stop seeing news from these sources anywhere in Graffiti.",
      schema: z
        .array(z.enum(NEWS_SOURCES))
        .refine((sources) => new Set(sources).size === sources.length, "List each source once."),
      default: [],
      tier: "careful",
      storedSchema: storedList((names) => NEWS_SOURCES.filter((name) => names.includes(name))),
    }),
    "news.series": defineSetting({
      section: "news",
      label: "Blog series",
      description:
        "Fixes how News groups a blog series, like Birthday Week, when its tags get it wrong. Each entry names one tag, and a year narrows it to one edition.",
      schema: seriesSettingSchema,
      default: [],
      tier: "standard",
      check: (entries) => seriesSettingProblem(entries),
    }),
    "links.previewDomains": defineSetting({
      section: "domains",
      label: "Link preview domains",
      description:
        "Links to these domains show a title, summary, and image, such as an article added to News. example.com is that domain alone; *.example.com is every subdomain under it.",
      schema: z.array(z.string().trim().toLowerCase()).max(200),
      default: ["cloudflare.com", "*.cloudflare.com"],
      tier: "two-admin",
      check: (hosts) => hostListProblem(hosts, { openHosting: OPEN_HOSTING }),
    }),
    "apps.embedReportsToClear": defineSetting({
      section: "apps",
      label: "Reports to stop embedding an app",
      description:
        "Once this many people report that an app an admin chose to embed didn’t load, it opens in a new tab again. An app that supports embedding itself still opens inside Graffiti.",
      schema: z.number().int().min(1).max(100),
      default: 3,
      tier: "careful",
    }),
    "feedback.triagers": defineSetting({
      section: "feedback",
      label: "Feedback team",
      description:
        "Besides admins, these people triage feedback in the Feedback tool: they change its status, rename, merge, and delete it, and see what was sent with it. Each is an email address.",
      schema: z.array(z.string().trim().toLowerCase().email()).max(50),
      default: [],
      tier: "two-admin",
    }),
    "feedback.appTriagers": defineSetting({
      section: "feedback",
      label: "Feedback teams for other apps",
      description:
        "People who triage feedback sent from another internal app, by the app’s ID, besides admins and the Feedback team. They change its status, rename, merge, and delete it, and see what was sent with it, for that app’s feedback only. Each is an email address.",
      schema: z.record(
        z.string().refine((id) => outsideApp(id) !== null, "That’s not an app Graffiti lists."),
        z.array(z.string().trim().toLowerCase().email()).max(50),
      ),
      default: { bastion: ["sitamet@example.com", "leelorem@example.com"] },
      tier: "two-admin",
      storedSchema: z
        .record(z.string(), z.array(z.string()))
        .transform((teams) =>
          Object.fromEntries(Object.entries(teams).filter(([id]) => outsideApp(id) !== null)),
        ),
    }),
    "apps.embedDomains": defineSetting({
      section: "domains",
      label: "App embed domains",
      description:
        "Apps on these domains can open inside Graffiti; apps anywhere else open in a new tab. *.example.com covers direct subdomains, and only under a company domain.",
      schema: z.array(z.string().trim().toLowerCase()).max(100),
      default: ["*.apps.example.com"],
      tier: "two-admin",
      check: (hosts) => embedDomainsProblem(hosts, COMPANY_ZONES),
    }),
  },
  { banner: BANNER_LINKS },
);

/** What's wrong with the day the tour shows again from, or null for none or a day that's passed. */
function tourAgainProblem(day: string): string | null {
  if (day === "") {
    return null;
  }
  if (!z.iso.date().safeParse(day).success) {
    return "Enter a date as YYYY-MM-DD.";
  }
  return tourAgainFrom(day) > Date.now()
    ? "Pick today or an earlier day: until that day, the tour would show on every visit."
    : null;
}

/** Whether a sidebar can pin `tool`, and it's one of Graffiti's own. */
function isPinnable(tool: NavTool): boolean {
  return isHideable(tool) && !isExternalHref(tool.href);
}

/**
 * Whether All tools lists `tool`, so it can be hidden. That leaves out the admin pages, where
 * admins would show tools again, and Search.
 */
function isHideable(tool: NavTool): boolean {
  return tool.sidebar !== "hidden" && !FIXED_TOOL_HREFS.has(tool.href);
}

/** The first default pin that isn't a Graffiti tool a sidebar can pin, or listed twice. */
function defaultPinsProblem(hrefs: ReadonlyArray<string>): string | null {
  return toolListProblem(
    hrefs,
    isPinnable,
    (href) => `${href} isn’t a Graffiti tool a sidebar can pin.`,
  );
}

/** The first hidden tool that isn't one All tools lists, or listed twice. */
function hiddenToolsProblem(hrefs: ReadonlyArray<string>): string | null {
  return toolListProblem(
    hrefs,
    isHideable,
    (href) => `${href} isn’t a tool All tools lists, so it can’t be hidden.`,
  );
}

/** A list as it was stored, with `known` picking the entries the code still has. */
function storedList<Entry>(known: (stored: ReadonlyArray<string>) => Array<Entry>) {
  return z.array(z.string()).transform(known);
}

/** The tools of `hrefs` that `allowed` accepts, ones that moved at their new address, each once. */
function currentTools(
  hrefs: ReadonlyArray<string>,
  allowed: (tool: NavTool) => boolean,
): Array<string> {
  const known = new Set<string>(
    navTools()
      .filter(allowed)
      .map((tool) => tool.href),
  );
  return [...new Set(hrefs.map(currentToolHref))].filter((href) => known.has(href));
}

/** The first of `hrefs` that isn't a tool `allowed` accepts, or is listed twice. */
function toolListProblem(
  hrefs: ReadonlyArray<string>,
  allowed: (tool: NavTool) => boolean,
  notAllowed: (href: string) => string,
): string | null {
  const allowedHrefs = new Set<string>(
    navTools()
      .filter(allowed)
      .map((tool) => tool.href),
  );
  const seen = new Set<string>();
  for (const href of hrefs) {
    if (!allowedHrefs.has(href)) {
      return notAllowed(href);
    }
    if (seen.has(href)) {
      return `List ${href} once.`;
    }
    seen.add(href);
  }
  return null;
}

/** The first preset whose columns can't start a homepage, and why. */
function presetsProblem(presets: PresetColumns): string | null {
  for (const preset of HOME_PRESETS) {
    const problem = startingColumnsProblem(presets[preset.id]);
    if (problem) {
      return `${preset.name}: ${problem}`;
    }
  }
  return null;
}

export type SettingKey = keyof typeof SETTINGS & string;

const registry: SettingDefinitions = SETTINGS;

/** The setting called `key`, or null when nothing defines it. */
export function settingDefinition(key: string): AnySettingDefinition | null {
  return Object.hasOwn(registry, key) ? (registry[key] ?? null) : null;
}
