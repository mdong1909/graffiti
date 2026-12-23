import { ToolHomeToolbar } from "@graffiti/shell/layouts/index.ts";
import { ChoiceCards } from "@graffiti/ui/ChoiceCards";
import type { ChoiceCard } from "@graffiti/ui/ChoiceCards";
import { FilterMenu } from "@graffiti/ui/FilterMenu";
import type { FilterMenuOption } from "@graffiti/ui/FilterMenu";
import { openingScope } from "@graffiti/ui/listScope";
import { ScopeSwitch } from "@graffiti/ui/ScopeSwitch";
import type { ListScope } from "@graffiti/ui/ScopeSwitch";
import { SourceToggles } from "@graffiti/ui/SourceToggles";
import type { SourceToggleOption } from "@graffiti/ui/SourceToggles";
import { TimeWindow } from "@graffiti/ui/TimeWindow";
import type { ListWindow } from "@graffiti/ui/TimeWindow";
import { Checkbox, Group, SegmentedControl, Stack, Switch } from "@mantine/core";
import {
  BellRingingIcon,
  BookmarkSimpleIcon,
  BookOpenTextIcon,
  BugIcon,
  CalendarIcon,
  ChatsCircleIcon,
  FileTextIcon,
  FolderSimpleIcon,
  GitBranchIcon,
  HandWavingIcon,
  KanbanIcon,
  LinkSimpleIcon,
  MegaphoneIcon,
  NewspaperIcon,
  RocketLaunchIcon,
  SirenIcon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { useState } from "react";

import { Entry, SectionHeader, Variant } from "../Reference.tsx";
import { FilterButtonsEntry } from "./FilterButtonsEntry.tsx";
import { ListFiltersEntry } from "./ListFiltersEntry.tsx";
import { ListHeaderEntry } from "./ListHeaderEntry.tsx";
import { SettingChoices } from "./SettingChoices.tsx";

/** Picking among a few things you can see at once, and how a tool page narrows a list. */
export function Choices() {
  return (
    <Stack gap={48}>
      <SectionHeader
        title="Choices"
        description="Picking among a few options you can see at once, and how a tool page narrows a list."
        entries={[
          "Checkbox",
          "Switch",
          "SegmentedControl",
          "ChoiceCards",
          "ChoiceField",
          "ChoiceTiles",
          "ChoiceSegments",
          "ChoiceSelect",
          "ResetToDefaults",
          "ScopeSwitch",
          "SourceToggles",
          "TimeWindow",
          "FilterMenu",
          "ListFilters",
          "FilterButtons",
          "ListHeader",
        ]}
      />

      <Entry
        name="Checkbox"
        from="@mantine/core"
        purpose="One of several things to include, applied when the form is saved. The theme gives it a small corner and a label that isn’t selected by a double-click."
        props={[
          ["label", "what it includes"],
          ["indeterminate", "for a group only partly checked"],
        ]}
      >
        <Variant label="Checked and not">
          <Stack gap="xs">
            <Checkbox label="Include comments" defaultChecked />
            <Checkbox label="Include attachments" />
          </Stack>
        </Variant>
        <Variant label="Partly checked">
          <Checkbox label="All sources" indeterminate />
        </Variant>
        <Variant label="Disabled">
          <Checkbox label="Include drafts" disabled />
        </Variant>
      </Entry>

      <Entry
        name="Switch"
        from="@mantine/core"
        purpose="A setting that takes effect as it’s flipped. In a settings row it sits at the end, labeled by the row (FormRow, under Forms)."
        props={[
          ["label", "what it turns on"],
          ["description", "a line on what that means"],
        ]}
        insteadOf="a Checkbox for something that applies at once"
      >
        <Variant label="On">
          <Switch label="Show when online" defaultChecked />
        </Variant>
        <Variant label="Off, with a description">
          <Switch
            label="Email me a weekly summary"
            description="Sent on Monday mornings in your time zone."
          />
        </Variant>
        <Variant label="Set by an admin">
          <Group gap="lg">
            <Switch label="On" defaultChecked disabled />
            <Switch label="Off" disabled />
          </Group>
        </Variant>
      </Entry>

      <Entry
        name="SegmentedControl"
        from="@mantine/core"
        purpose="One of two to four short options that tweak a value. More, or longer, is a Select."
        props={[
          ["data", "two to four short labels"],
          ["size", "xs in a settings row, sm elsewhere"],
        ]}
      >
        <Variant label="Three options">
          <SegmentedDemo />
        </Variant>
      </Entry>

      <Entry
        name="ChoiceCards"
        from="@graffiti/ui/ChoiceCards"
        purpose="Picks one of two to four kinds, as radio cards with an icon and a line each, when the choice decides what the form is. One column on phones."
        props={[
          ["options", "value, label, description, and icon"],
          ["label", "what’s being picked, read out"],
        ]}
        insteadOf="a SegmentedControl that changes the fields under it"
        wide
      >
        <Variant label="Two kinds">
          <ChoiceDemo options={KINDS} initial="press" />
        </Variant>
        <Variant label="Three kinds">
          <ChoiceDemo options={PINS} initial="bookmark" />
        </Variant>
      </Entry>

      <SettingChoices />

      <ListControls />

      <Entry
        name="FilterMenu"
        from="@graffiti/ui/FilterMenu"
        purpose="Picks any number of a list’s sources or kinds when there are too many for a row of toggles: a button saying how many are picked, grouped checkboxes with Only beside each, and a sheet on phones. A search box appears past ten options, and an option that can’t be picked right now says why."
        props={[
          ["options", "value, label, icon, group, and unavailable"],
          ["allLabel", "what picking none means"],
        ]}
        insteadOf="a MultiSelect, or pills built by hand"
      >
        <Variant label="Two of twelve picked">
          <ToolHomeToolbar>
            <FilterMenuDemo />
          </ToolHomeToolbar>
        </Variant>
      </Entry>

      <ListFiltersEntry />

      <FilterButtonsEntry />

      <ListHeaderEntry />
    </Stack>
  );
}

function SegmentedDemo() {
  const [value, setValue] = useState("week");
  return (
    <SegmentedControl
      value={value}
      onChange={setValue}
      data={[
        { label: "Day", value: "day" },
        { label: "Week", value: "week" },
        { label: "Month", value: "month" },
      ]}
    />
  );
}

type Kind = "press" | "announcement";

const KINDS: ReadonlyArray<ChoiceCard<Kind>> = [
  {
    value: "press",
    label: "Press coverage",
    description: "A story about Example Corp on another site.",
    icon: NewspaperIcon,
  },
  {
    value: "announcement",
    label: "Announcement",
    description: "News that isn’t in a feed.",
    icon: MegaphoneIcon,
  },
];

type Pin = "link" | "bookmark" | "folder";

const PINS: ReadonlyArray<ChoiceCard<Pin>> = [
  { value: "link", label: "Link", description: "Any page, by its address.", icon: LinkSimpleIcon },
  {
    value: "bookmark",
    label: "Bookmark",
    description: "A page you’ve saved.",
    icon: BookmarkSimpleIcon,
  },
  { value: "folder", label: "Folder", description: "Groups other pins.", icon: FolderSimpleIcon },
];

function ChoiceDemo<T extends string>({
  options,
  initial,
}: {
  options: ReadonlyArray<ChoiceCard<T>>;
  initial: T;
}) {
  const [value, setValue] = useState(initial);
  return <ChoiceCards label="Kind" value={value} onChange={setValue} options={options} />;
}

const DEMO_SOURCES: ReadonlyArray<SourceToggleOption> = [
  { value: "news", label: "News", icon: NewspaperIcon, color: "yellow", group: "Company" },
  { value: "wiki", label: "Wiki", icon: BookOpenTextIcon, color: "cyan", group: "Work" },
  { value: "jira", label: "Jira", icon: KanbanIcon, color: "blue", group: "Work" },
  { value: "code", label: "GitLab", icon: GitBranchIcon, color: "orange", group: "Work" },
  {
    value: "deploys",
    label: "Deploys",
    icon: RocketLaunchIcon,
    color: "grape",
    group: "Production",
  },
  { value: "alerts", label: "Alerts", icon: SirenIcon, color: "red", group: "Production" },
];

/**
 * ScopeSwitch, SourceToggles, and TimeWindow: how a tool page narrows a list, in its
 * ToolHomeToolbar, always in that order.
 */
function ListControls() {
  const [scope, setScope] = useState<ListScope>("all");
  const [other, setOther] = useState(true);
  const [chosen, setChosen] = useState<ListScope | null>(null);
  const opening = openingScope({ chosen, fallback: "team", defaultEmpty: true });
  const [sources, setSources] = useState<Array<string>>([]);
  const [picked, setPicked] = useState<Array<string>>(["wiki", "alerts"]);
  const [window, setWindow] = useState<ListWindow>("1d");
  return (
    <>
      <Entry
        name="ScopeSwitch"
        from="@graffiti/ui/ScopeSwitch"
        purpose="Whose list it is: You, Your team, or Everyone, in those words, first in a tool page’s ToolHomeToolbar, then sources, then how far back. Someone else’s list shows them as a pill after it. A list whose default scope has nothing opens wider, with a note saying why (openingScope); a scope someone picked holds even when it’s empty."
        props={[
          ["choices", "the scopes this list offers"],
          ["value", "the scope shown, or null while it isn’t known yet"],
          ["other", "someone else whose list it is"],
          ["note", "why it shows a scope no one asked for"],
        ]}
        insteadOf="a text box to narrow a list, since the header’s search is scoped to the tool"
      >
        <Variant label="Your own list">
          <ScopeSwitch choices={["you", "team", "all"]} value={scope} onChange={setScope} />
        </Variant>
        <Variant label="Someone else’s list">
          <ScopeSwitch
            choices={["you", "team", "all"]}
            value="all"
            onChange={() => setOther(false)}
            other={other ? { name: "Fakey McFakeface", onClear: () => setOther(false) } : null}
          />
        </Variant>
        <Variant label="Before its scope is known">
          <ScopeSwitch choices={["you", "team", "all"]} value={null} onChange={setScope} />
        </Variant>
        <Variant label="Opened wider, with a note">
          <ScopeSwitch
            choices={["team", "all"]}
            value={opening.scope}
            onChange={setChosen}
            note={
              opening.widened ? "Your team has no firing alerts, so this shows everyone’s." : null
            }
          />
        </Variant>
      </Entry>

      <Entry
        name="SourceToggles"
        from="@graffiti/ui/SourceToggles"
        purpose="Which sources a list shows: each source’s mark in its color, the same mark its lines carry, with its name as a tooltip. None picked shows everything. It’s one Tab stop: the arrow keys move between marks and Space picks one."
        insteadOf="a row of ActionIcons, each its own Tab stop"
        props={[
          ["options", "value, label, icon, color, and group"],
          ["label", "what they pick, read out"],
        ]}
      >
        <Variant label="None picked, so all show">
          <SourceToggles
            label="Sources"
            options={DEMO_SOURCES}
            value={sources}
            onChange={setSources}
          />
        </Variant>
        <Variant label="Two picked">
          <SourceToggles
            label="Sources"
            options={DEMO_SOURCES}
            value={picked}
            onChange={setPicked}
          />
        </Variant>
      </Entry>

      <Entry
        name="TimeWindow"
        from="@graffiti/ui/TimeWindow"
        purpose="How far back a list goes, at the end of the toolbar. A list with one window says it as a phrase."
        props={[
          ["choices", "the windows this list offers"],
          ["onChange", "left out with one window"],
        ]}
      >
        <Variant label="Several windows">
          <TimeWindow choices={["1h", "6h", "1d", "3d"]} value={window} onChange={setWindow} />
        </Variant>
        <Variant label="One window">
          <TimeWindow choices={["2w"]} value="2w" />
        </Variant>
        <Variant label="All three in a toolbar">
          <ToolHomeToolbar>
            <ScopeSwitch choices={["you", "team", "all"]} value={scope} onChange={setScope} />
            <SourceToggles
              label="Sources"
              options={DEMO_SOURCES.slice(0, 3)}
              value={sources}
              onChange={setSources}
            />
            <TimeWindow
              choices={["1d", "3d"]}
              value={window === "3d" ? "3d" : "1d"}
              onChange={setWindow}
            />
          </ToolHomeToolbar>
        </Variant>
      </Entry>
    </>
  );
}

function demoIcon(Mark: Icon, color: string) {
  return <Mark size={16} weight="bold" color={`var(--mantine-color-${color}-text)`} />;
}

const FILTER_OPTIONS: ReadonlyArray<FilterMenuOption> = [
  { value: "news", label: "News", icon: demoIcon(NewspaperIcon, "yellow"), group: "Company" },
  { value: "hires", label: "New people", icon: demoIcon(HandWavingIcon, "teal"), group: "Company" },
  {
    value: "chat",
    label: "Chat spaces",
    icon: demoIcon(ChatsCircleIcon, "cyan"),
    group: "Company",
  },
  { value: "events", label: "Events", icon: demoIcon(CalendarIcon, "pink"), group: "Company" },
  { value: "wiki", label: "Wiki", icon: demoIcon(BookOpenTextIcon, "blue"), group: "Work" },
  { value: "jira", label: "Jira", icon: demoIcon(KanbanIcon, "indigo"), group: "Work" },
  {
    value: "docs",
    label: "Docs",
    icon: demoIcon(FileTextIcon, "blue"),
    group: "Work",
    unavailable: "Pick a person or team",
  },
  { value: "bugs", label: "Bugs", icon: demoIcon(BugIcon, "red"), group: "Work" },
  { value: "incidents", label: "Incidents", icon: demoIcon(SirenIcon, "red"), group: "Production" },
  {
    value: "deploys",
    label: "Deploys",
    icon: demoIcon(RocketLaunchIcon, "violet"),
    group: "Production",
  },
  {
    value: "changes",
    label: "Changes",
    icon: demoIcon(GitBranchIcon, "grape"),
    group: "Production",
  },
  {
    value: "pages",
    label: "Pages",
    icon: demoIcon(BellRingingIcon, "orange"),
    group: "Production",
  },
];

function FilterMenuDemo() {
  const [value, setValue] = useState<Array<string>>(["news", "incidents"]);
  return (
    <FilterMenu
      label="Sources"
      allLabel="All sources"
      searchPlaceholder="Find a source"
      options={FILTER_OPTIONS}
      value={value}
      onChange={setValue}
    />
  );
}
