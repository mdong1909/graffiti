import type { ListDateRange } from "@graffiti/shared/listDates.ts";
import { tintText } from "@graffiti/shared/theme/color.ts";
import type { ToolColor } from "@graffiti/shared/theme/color.ts";
import { ListFilters } from "@graffiti/ui/ListFilters";
import { ScopeSwitch } from "@graffiti/ui/ScopeSwitch";
import type { ListScope } from "@graffiti/ui/ScopeSwitch";
import {
  BugIcon,
  CloudIcon,
  DesktopIcon,
  LightbulbIcon,
  QuestionIcon,
  TerminalWindowIcon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { useState } from "react";

import { Entry, Variant } from "../Reference.tsx";

/** The row that narrows a page's list: search, dates, and one button for everything else. */
export function ListFiltersEntry() {
  return (
    <Entry
      name="ListFilters"
      from="@graffiti/ui/ListFilters"
      purpose="How a page narrows its list, in one row and one order: whose and which sources, text search, dates, then one button for every other choice. What’s applied follows as chips, each removed with its ×. On a phone the dates move into the button’s sheet. A list column’s header is a ListHeader, with the same panel and chips."
      props={[
        ["lead", "a ScopeSwitch, then SourceToggles, before the rest"],
        ["search", "only when the app’s own search can’t look through the list"],
        ["dates", "its presets and the one it opens on; onDays offers a first and last day too"],
        ["choices", "a list for any number, or a string with initial for one"],
        ["onClear", "puts the dates and choices back in one change"],
      ]}
      insteadOf="a TimeWindow and a menu for each facet, spaced by hand"
      wide
    >
      <Variant label="Search, dates, and two choices applied">
        <SessionsDemo />
      </Variant>
      <Variant label="After whose, with nothing applied">
        <FeedbackDemo />
      </Variant>
    </Entry>
  );
}

function demoMark(Mark: Icon, color?: ToolColor) {
  return <Mark size={14} color={color ? tintText(color) : "currentColor"} />;
}

const FOLDERS = [
  "edge-router",
  "storefront",
  "payments-client",
  "health-checks",
  "release-notes",
  "design-tokens",
  "docs",
  "image-resizer",
  "queue-worker",
  "status-page",
  "traffic-map",
  "wiki-sync",
];

const SESSION_WINDOWS = ["7d", "30d", "90d", "any"] as const;

function SessionsDemo() {
  const [words, setWords] = useState("");
  const [dates, setDates] = useState<(typeof SESSION_WINDOWS)[number] | ListDateRange>("30d");
  const [apps, setApps] = useState<Array<string>>(["terminal"]);
  const [folders, setFolders] = useState<Array<string>>(["storefront"]);
  return (
    <ListFilters
      title="Filter sessions"
      search={{ label: "Search sessions", value: words, onChange: setWords }}
      dates={{
        presets: SESSION_WINDOWS,
        initial: "30d",
        value: dates,
        onChange: setDates,
        onDays: setDates,
      }}
      choices={[
        {
          title: "Started from",
          value: apps,
          onChange: setApps,
          options: [
            {
              value: "terminal",
              label: "Terminal",
              color: "blue",
              mark: demoMark(TerminalWindowIcon, "blue"),
              count: 31,
            },
            {
              value: "desktop",
              label: "Desktop",
              color: "grape",
              mark: demoMark(DesktopIcon, "grape"),
              count: 12,
            },
            {
              value: "cloud",
              label: "Cloud",
              color: "orange",
              mark: demoMark(CloudIcon, "orange"),
              count: 4,
            },
          ],
        },
        {
          title: "Folder",
          value: folders,
          onChange: setFolders,
          options: FOLDERS.map((folder, index) => ({
            value: folder,
            label: folder,
            count: FOLDERS.length - index,
          })),
        },
      ]}
      onClear={() => {
        setDates("30d");
        setApps([]);
        setFolders([]);
      }}
    />
  );
}

function FeedbackDemo() {
  const [scope, setScope] = useState<ListScope>("team");
  const [window, setWindow] = useState<"1d" | "7d" | "30d">("1d");
  const [kind, setKind] = useState<string | null>(null);
  return (
    <ListFilters
      title="Filter feedback"
      lead={<ScopeSwitch choices={["you", "team", "all"]} value={scope} onChange={setScope} />}
      dates={{ presets: ["1d", "7d", "30d"], initial: "1d", value: window, onChange: setWindow }}
      choices={[
        {
          title: "Kind",
          value: kind,
          initial: null,
          onChange: setKind,
          options: [
            { value: "bug", label: "Bug", color: "red", mark: demoMark(BugIcon, "red") },
            {
              value: "idea",
              label: "Idea",
              color: "yellow",
              mark: demoMark(LightbulbIcon, "yellow"),
            },
            {
              value: "question",
              label: "Question",
              color: "blue",
              mark: demoMark(QuestionIcon, "blue"),
            },
          ],
        },
      ]}
      onClear={() => {
        setWindow("1d");
        setKind(null);
      }}
    />
  );
}
