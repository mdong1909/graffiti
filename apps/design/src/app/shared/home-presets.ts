import { DEFAULT_HOME_COLUMNS } from "./home-layout.ts";
import type { HomeColumns } from "./home-layout.ts";

/**
 * Starting homepages someone can pick, in the tour and from Customize homepage. Picking one isn't
 * the role-based default: Default stays the one adaptive layout for anyone who doesn't pick, and
 * someone's first days adapt whichever they have rather than being a preset of their own. Plain
 * data shared by the browser and the server.
 */

export const PRESET_IDS = ["engineer", "manager", "leader"] as const;

export type PresetId = (typeof PRESET_IDS)[number];

export interface HomePreset {
  id: PresetId;
  name: string;
  description: string;
  columns: HomeColumns;
}

export const HOME_PRESETS: ReadonlyArray<HomePreset> = [
  {
    id: "engineer",
    name: "Engineer",
    description: "Focused on your active work, incidents, and team services.",
    columns: {
      top: ["recent", "pinned"],
      main: ["waiting", "sprint", "incidents", "services", "news"],
      side: ["team", "watched", "timeZones", "you"],
    },
  },
  {
    id: "manager",
    name: "Manager",
    description: "Focused on your direct reports, org changes, and active work.",
    columns: {
      top: ["recent", "pinned"],
      main: ["waiting", "incidents", "services", "news"],
      side: ["reports", "newPeople", "team", "timeZones"],
    },
  },
  {
    id: "leader",
    name: "Leader",
    description: "Focused on incidents, company news, and your org.",
    columns: {
      top: ["pinned", "recent"],
      main: ["incidents", "news", "waiting"],
      side: ["reports", "newPeople", "team"],
    },
  },
];

/** The layout offered beside the presets as Default: the homepage for anyone who hasn't changed it. */
export const DEFAULT_COLUMNS: HomeColumns = DEFAULT_HOME_COLUMNS;

/** Each preset's columns, keyed by preset: the shape of the `home.presets` setting. */
export type PresetColumns = Readonly<Record<PresetId, HomeColumns>>;

const columnsOf = (id: PresetId): HomeColumns =>
  HOME_PRESETS.find((preset) => preset.id === id)?.columns ?? DEFAULT_HOME_COLUMNS;

/** The presets' columns as written in code, the `home.presets` setting's default. */
export const PRESET_COLUMNS: PresetColumns = {
  engineer: columnsOf("engineer"),
  manager: columnsOf("manager"),
  leader: columnsOf("leader"),
};

export const isPresetId = (value: unknown): value is PresetId =>
  HOME_PRESETS.some((preset) => preset.id === value);

/**
 * The preset to start the picker on, from People: Leader for someone who manages managers,
 * Manager for anyone else with reports, and otherwise null, keeping Default. Engineer is never
 * suggested, since People's titles don't reliably say who's an engineer.
 */
export function suggestedPreset(facts: {
  directReports: number;
  managesManagers: boolean;
}): PresetId | null {
  if (facts.managesManagers) {
    return "leader";
  }
  return facts.directReports > 0 ? "manager" : null;
}
