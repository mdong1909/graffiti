import {
  defineScopes,
  defineSetting,
  defineSettings,
  narrow,
} from "@graffiti/shared/admin/define.ts";
import type {
  SettingDecision,
  SettingSource,
  SettingUsageReport,
} from "@graffiti/shared/admin/define.ts";
import {
  AdminUsage,
  LimitExplanation,
  ScopedSettings,
  SettingsPanel,
} from "@graffiti/shell/admin/index.ts";
import type {
  AdminSetting,
  AdminSettingLevel,
  CustomEditor,
  ScopedSetting,
  SettingsActions,
} from "@graffiti/shell/admin/index.ts";
import { Badge } from "@graffiti/ui/Badge";
import { useNow } from "@graffiti/ui/TimeProvider";
import { Group, Stack, Text, Textarea } from "@mantine/core";
import {
  CloudIcon,
  GaugeIcon,
  HourglassIcon,
  PackageIcon,
  ProhibitIcon,
} from "@phosphor-icons/react";
import { z } from "zod";

import { Entry, SectionHeader, Variant } from "../Reference.tsx";

const DAY = 24 * 60 * 60_000;

/** A team's level with a note and an end, and Everyone's below it, as `settings.check` gives. */
function teamAndEveryone(now: number): SettingDecision {
  return {
    allowed: false,
    blockedBy: [
      {
        key: "compute.cloudLimits",
        label: "Cloud limits",
        scope: "team",
        id: "example-team",
        name: "Example Team",
        icon: "UsersThree",
        color: "orange",
        value: { atOnce: 10 },
        setAt: now - 6 * DAY,
        note: "Release week: leave room for everyone else.",
        expiresAt: now + 8 * DAY,
      },
      {
        key: "compute.cloudLimits",
        label: "Cloud limits",
        scope: "everyone",
        id: null,
        name: "Everyone",
        icon: "Buildings",
        color: "teal",
        value: { atOnce: 40 },
        setAt: now - 40 * DAY,
        note: null,
        expiresAt: null,
      },
    ],
  };
}

function level(over: Partial<SettingSource>): SettingSource {
  return {
    key: "compute.cloudLimits",
    label: "Cloud limits",
    scope: "everyone",
    id: null,
    name: "Everyone",
    icon: "Buildings",
    color: "teal",
    value: null,
    setAt: null,
    note: null,
    expiresAt: null,
    ...over,
  };
}

/**
 * What `settings.usage` gives: Everyone's use, a team's own, each person's own, a limit in dollars
 * (`unit: "usd"`), and a counter that failed.
 */
const USAGE: Array<SettingUsageReport> = [
  {
    key: "compute.cloudLimits",
    label: "Cloud limits",
    levels: [
      {
        source: level({}),
        subject: null,
        meters: [
          { field: "atOnce", label: "At once", used: 31, limit: 40, unit: null, state: null },
          {
            field: "hours",
            label: "Hours a month",
            used: 1710,
            limit: 2000,
            unit: null,
            state: "near",
          },
        ],
      },
      {
        source: level({
          scope: "team",
          id: "example-team",
          name: "Example Team",
          icon: "UsersThree",
          color: "orange",
          note: "Release week: leave room for everyone else.",
        }),
        subject: null,
        meters: [
          { field: "atOnce", label: "At once", used: 10, limit: 10, unit: null, state: "at" },
        ],
      },
      {
        source: level({
          scope: "person",
          id: "*",
          name: "Each person",
          icon: "User",
          color: "blue",
        }),
        subject: { id: "namey@example.com", name: "Namey McFakerson" },
        meters: [{ field: "atOnce", label: "At once", used: 1, limit: 3, unit: null, state: null }],
      },
    ],
  },
  {
    key: "models.monthlySpend",
    label: "Model spend a month",
    levels: [
      {
        source: level({ key: "models.monthlySpend", label: "Model spend a month" }),
        subject: null,
        meters: [
          {
            field: "spend",
            label: "This month",
            used: 7412.5,
            limit: 12_000,
            unit: "usd",
            state: null,
          },
        ],
      },
      {
        source: level({
          key: "models.monthlySpend",
          label: "Model spend a month",
          scope: "project",
          id: "example-project",
          name: "Example Project",
          icon: "Folder",
          color: "violet",
          note: "Raised for the release. Ask before the 20th for more.",
        }),
        subject: null,
        meters: [
          {
            field: "spend",
            label: "This month",
            used: 1730.2,
            limit: 2000,
            unit: "usd",
            state: "near",
          },
        ],
      },
    ],
  },
  { key: "cache.toolBytes", label: "Tool cache", levels: null },
];

const SCOPES = defineScopes({
  team: { label: "Team", each: "Each team", icon: "UsersThree", color: "orange" },
  project: { label: "Project", each: "Each project", icon: "Folder", color: "violet" },
  person: { label: "Person", each: "Each person", icon: "User", color: "blue" },
});

/** Three settings with levels, as an app defines them. */
const SCOPED = defineSettings(
  {
    "compute.cloudLimits": defineSetting({
      section: "cloud",
      label: "Cloud limits",
      description:
        "Containers running at once and hours a month. The tightest level that applies wins.",
      schema: z.object({
        atOnce: z.number().int().min(0).nullable(),
        hoursPerMonth: z.number().int().min(0).nullable(),
      }),
      default: { atOnce: 40, hoursPerMonth: 2000 },
      each: { person: { atOnce: 3, hoursPerMonth: null } },
      tier: "two-admin",
      scopes: ["team", "project", "person"],
      narrow: narrow.fields({ atOnce: narrow.lowest, hoursPerMonth: narrow.lowest }),
      usage: { atOnce: "At once", hoursPerMonth: "Hours a month" },
    }),
    "registry.releaseAge": defineSetting({
      section: "registry",
      label: "Release age",
      description: "How old a package version must be before installs take it.",
      schema: z.object({ days: z.number().int().min(0).describe("Days") }),
      default: { days: 3 },
      tier: "careful",
      scopes: ["project"],
      narrow: narrow.fields({ days: narrow.highest }),
    }),
    "toolCache.caps": defineSetting({
      section: "cache",
      label: "Tool cache",
      description: "How much each project’s tool cache keeps.",
      schema: z.object({ gigabytes: z.number().int().min(0).describe("GB") }),
      default: { gigabytes: 200 },
      each: { project: { gigabytes: 20 } },
      tier: "standard",
      narrow: narrow.fields({ gigabytes: narrow.lowest }),
    }),
    "packages.blocked": defineSetting({
      section: "registry",
      label: "Blocked packages",
      description: "Packages installs refuse. A project can only block more.",
      schema: z.array(z.string().min(1)),
      default: [],
      tier: "two-admin",
      scopes: ["project"],
      narrow: "each",
    }),
  },
  { scopes: SCOPES },
);

const PackageNames = z.array(z.string());

/** A setting the app draws and changes itself: here, one name a line. */
const BLOCKED_PACKAGES_EDITOR: CustomEditor = {
  icon: PackageIcon,
  Value: ({ value }) => (
    <Group gap={6}>
      {PackageNames.parse(value).map((name) => (
        <Badge key={name} tone="danger" icon={<ProhibitIcon />}>
          {name}
        </Badge>
      ))}
    </Group>
  ),
  Editor: ({ text, onChange, error }) => (
    <Textarea
      autosize
      aria-label="Packages, one per line"
      value={PackageNames.parse(JSON.parse(text)).join("\n")}
      error={error}
      onChange={(event) => onChange(JSON.stringify(event.currentTarget.value.split("\n")))}
    />
  ),
};

const NO_ACTIONS: SettingsActions = {
  change: async () => null,
  reset: async () => null,
  propose: async () => null,
  approve: async () => null,
  reject: async () => null,
};

function adminLevel(over: Partial<AdminSettingLevel>): AdminSettingLevel {
  return {
    scope: "everyone",
    id: null,
    name: "Everyone",
    icon: "Buildings",
    color: "teal",
    value: null,
    setAt: null,
    setByEmail: null,
    note: null,
    expiresAt: null,
    href: null,
    noEffect: false,
    meters: [],
    ...over,
  };
}

/** What `settings.adminResult` gives for a setting with levels. */
function cloudLimits(now: number): AdminSetting {
  return {
    key: "compute.cloudLimits",
    section: "cloud",
    label: "Cloud limits",
    description:
      "Containers running at once and hours a month. The tightest level that applies wins.",
    tier: "two-admin",
    public: false,
    value: { atOnce: 40, hoursPerMonth: 2000 },
    default: { atOnce: 40, hoursPerMonth: 2000 },
    state: "override",
    override: null,
    problem: null,
    maxExpiryMs: null,
    levels: [
      adminLevel({
        value: { atOnce: 40, hoursPerMonth: 2000 },
        setAt: now - 30 * DAY,
        setByEmail: "namey@example.com",
        meters: [
          { field: "atOnce", label: "At once", used: 31, limit: 40, unit: null, state: null },
          {
            field: "hoursPerMonth",
            label: "Hours a month",
            used: 1210,
            limit: 2000,
            unit: null,
            state: null,
          },
        ],
      }),
      adminLevel({
        scope: "person",
        id: "*",
        name: "Each person",
        icon: "User",
        color: "blue",
        value: { atOnce: 3, hoursPerMonth: null },
      }),
      adminLevel({
        scope: "team",
        id: "example-team",
        name: "Example Team",
        icon: "UsersThree",
        color: "orange",
        value: { atOnce: 10, hoursPerMonth: null },
        setAt: now - 6 * DAY,
        setByEmail: "namey@example.com",
        note: "Release week: leave room for everyone else.",
        expiresAt: now + 8 * DAY,
        meters: [
          { field: "atOnce", label: "At once", used: 10, limit: 10, unit: null, state: "at" },
        ],
      }),
      adminLevel({
        scope: "project",
        id: "example-app",
        name: "example-app",
        icon: "Folder",
        color: "violet",
        value: { atOnce: 6, hoursPerMonth: 300 },
        setAt: now - 3 * DAY,
        setByEmail: "fakey@example.com",
        note: "Benchmarks need quiet machines this sprint.",
        href: "#limits",
      }),
      adminLevel({
        scope: "project",
        id: "example-lib",
        name: "example-lib",
        icon: "Folder",
        color: "violet",
        value: { atOnce: 50, hoursPerMonth: null },
        setAt: now - DAY,
        setByEmail: "fakey@example.com",
        href: "#limits",
        noEffect: true,
      }),
    ],
    scopes: [
      { scope: "team", each: "Each team", icon: "UsersThree", color: "orange", heading: null },
      {
        scope: "project",
        each: "Each project",
        icon: "Folder",
        color: "violet",
        heading: "Set by projects’ owners",
      },
      { scope: "person", each: "Each person", icon: "User", color: "blue", heading: null },
    ],
  };
}

/** What `settings.adminResult` gives for a setting with levels whose value the app draws. */
function blockedPackages(now: number): AdminSetting {
  return {
    ...cloudLimits(now),
    key: "packages.blocked",
    section: "registry",
    label: "Blocked packages",
    description: "Packages installs refuse. A project can only block more.",
    value: ["left-pad", "event-stream"],
    default: [],
    levels: [
      adminLevel({
        value: ["left-pad", "event-stream"],
        setAt: now - 12 * DAY,
        setByEmail: "namey@example.com",
        note: "Neither has a maintainer.",
      }),
      adminLevel({
        scope: "project",
        id: "example-app",
        name: "example-app",
        icon: "Folder",
        color: "violet",
        value: ["example-lib"],
        setAt: now - 2 * DAY,
        setByEmail: "fakey@example.com",
        href: "#limits",
      }),
    ],
  };
}

/** What `settings.scopeResult` gives for one project, read by its owner. */
function projectLimits(now: number): Array<ScopedSetting> {
  return [
    {
      key: "compute.cloudLimits",
      label: "Cloud limits",
      description: "Containers running at once and hours a month.",
      value: { atOnce: 6, hoursPerMonth: 2000 },
      from: {
        scope: "project",
        id: "example-app",
        name: "example-app",
        icon: "Folder",
        color: "violet",
        setAt: now - 2 * DAY,
        setBy: { kind: "editor", email: "fakey@example.com" },
        note: "Leave room for example-lib’s benchmarks.",
        expiresAt: null,
      },
      own: {
        value: { atOnce: 6, hoursPerMonth: null },
        setAt: now - 2 * DAY,
        note: "Leave room for example-lib’s benchmarks.",
        expiresAt: null,
        noEffect: false,
      },
      editable: true,
      maxExpiryMs: null,
    },
    {
      key: "registry.releaseAge",
      label: "Release age",
      description: "How old a package version must be before installs take it.",
      value: { days: 7 },
      from: {
        scope: "everyone",
        id: null,
        name: "Everyone",
        icon: "Buildings",
        color: "teal",
        setAt: now - 20 * DAY,
        setBy: { kind: "admin", email: null },
        note: null,
        expiresAt: null,
      },
      own: null,
      editable: true,
      maxExpiryMs: null,
    },
    {
      key: "toolCache.caps",
      label: "Tool cache",
      description: "How much each project’s tool cache keeps.",
      value: { gigabytes: 20 },
      from: {
        scope: "project",
        id: "*",
        name: "Each project",
        icon: "Folder",
        color: "violet",
        setAt: null,
        setBy: { kind: "code" },
        note: null,
        expiresAt: null,
      },
      own: null,
      editable: false,
      maxExpiryMs: null,
    },
  ];
}

export function Limits() {
  const now = useNow() ?? 0;
  const decision = teamAndEveryone(now);
  return (
    <Stack gap={48}>
      <SectionHeader
        title="Limits and usage"
        description="How an app built on @graffiti/shared/admin/define.ts explains a limit to the person it stops, and shows admins what’s in use against each. Say the rule and why, never who set it; admins follow a link to the audit log for that."
      />

      <Entry
        name="LimitExplanation"
        from="@graffiti/shell/admin/index.ts"
        purpose="Why something hit a limit, from settings.check: each level that stopped it, narrowest first, with its mark, when it was set, the note saying why, and when it ends. The app says what’s blocked above it in its own words. It draws its own card, so it sits on the page."
        props={[
          ["decision", "from settings.check; nothing is drawn when it’s allowed"],
          [
            "historyHref",
            "admins only: a setting’s history in the audit log, linked as Who changed it",
          ],
        ]}
      >
        <Variant label="What anyone it stops sees: the app’s sentence, then the levels">
          <Stack gap="var(--graffiti-section-gap)">
            <Group gap={8} wrap="nowrap">
              <HourglassIcon size={14} />
              <Text size="sm" c="dimmed">
                Example Team’s limit is 10 containers at once. Your thread starts when one finishes.
              </Text>
            </Group>
            <LimitExplanation decision={decision} />
          </Stack>
        </Variant>
        <Variant label="What an admin sees: a link to who changed each level">
          <LimitExplanation
            decision={decision}
            historyHref={(key) => `/admin/audit?object=setting/${key}`}
          />
        </Variant>
      </Entry>

      <Entry
        name="AdminUsage"
        from="@graffiti/shell/admin/index.ts"
        purpose="The admin Usage page’s body, from settings.usage: the levels at 80% or more of a limit first, then each limit with every level’s meters against its own use. Usage is for admins alone, so only their pages draw it."
        props={[
          ["reports", "from settings.usage, which refuses anyone but an admin"],
          ["historyHref", "a setting’s history in the audit log, as each row’s Who changed it"],
        ]}
        wide
      >
        <Variant label="A team at its limit, Everyone near one, a project near a dollar limit, and a counter that couldn’t be read">
          <Stack gap="var(--graffiti-section-gap)">
            <AdminUsage
              reports={USAGE}
              historyHref={(key) => `/admin/audit?object=setting/${key}`}
            />
          </Stack>
        </Variant>
      </Entry>

      <Entry
        name="SettingsPanel, a setting with levels"
        from="@graffiti/shell/admin/index.ts"
        purpose="A setting with scopes is a section of its own on the admin page, from settings.adminResult: Everyone with its use, each scope’s each row, the levels admins set, then the levels set on each thing’s own page read-only and linked there. Add override picks an each row; a level that changes nothing shows why in its summary."
        props={[
          ["result", "from settings.adminResult; a setting’s levels and scopes come with it"],
          ["definitions", "the app’s defineSettings(...), with its scopes"],
          ["actions", "the app’s writes; each takes the level as scope and id"],
          ["editors", "how the app draws and changes a setting of its own, by key"],
        ]}
        wide
      >
        <Variant label="Cloud limits, with a team at its limit and a project’s level that has no effect">
          <SettingsPanel
            result={{
              allowed: true,
              viewerEmail: "namey@example.com",
              settings: [cloudLimits(now)],
              proposals: [],
              fixed: [],
            }}
            sections={[{ id: "cloud", label: "Cloud", icon: CloudIcon }]}
            appName="Example"
            definitions={SCOPED}
            actions={NO_ACTIONS}
          />
        </Variant>
        <Variant label="A setting the app draws itself: each level’s value goes under its name, at full width">
          <SettingsPanel
            result={{
              allowed: true,
              viewerEmail: "namey@example.com",
              settings: [blockedPackages(now)],
              proposals: [],
              fixed: [],
            }}
            sections={[{ id: "registry", label: "Registry", icon: PackageIcon }]}
            appName="Example"
            definitions={SCOPED}
            actions={NO_ACTIONS}
            editors={{ "packages.blocked": BLOCKED_PACKAGES_EDITOR }}
          />
        </Variant>
      </Entry>

      <Entry
        name="ScopedSettings"
        from="@graffiti/shell/admin/index.ts"
        purpose="One thing’s own settings, like a project’s Limits, from settings.scopeResult: every setting its scope can narrow, with the value in force, the level it comes from, who set it as the viewer may read it, and why. Its owners change one or go back to the admins’ value from the row’s menu. It draws nothing when no setting names the scope."
        props={[
          ["result", "from settings.scopeResult"],
          ["write", "the app’s mutation for this one’s own level"],
          ["marks", "each setting’s icon and color in the list"],
        ]}
        wide
      >
        <Variant label="A project’s owner: its own Cloud limit, an admin’s release age, and a cap only admins set">
          <ScopedSettings
            result={{
              scope: "project",
              id: "example-app",
              name: "example-app",
              viewerEmail: "fakey@example.com",
              settings: projectLimits(now),
            }}
            definitions={SCOPED}
            write={async () => null}
            appName="Example"
            id="limits"
            title="Limits"
            icon={GaugeIcon}
            description="example-app’s owners can tighten what admins allow. Everyone it stops sees who set it and why."
            marks={{
              "compute.cloudLimits": { icon: CloudIcon, color: "blue" },
              "registry.releaseAge": { icon: HourglassIcon, color: "yellow" },
              "toolCache.caps": { icon: PackageIcon, color: "teal" },
            }}
          />
        </Variant>
      </Entry>
    </Stack>
  );
}
