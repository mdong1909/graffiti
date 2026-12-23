import type { ToolColor } from "@graffiti/shared/theme/color.ts";
import { Badge } from "@graffiti/ui/Badge";
import { Catalog } from "@graffiti/ui/Catalog";
import type { CatalogCategory } from "@graffiti/ui/Catalog";
import { Dialog } from "@graffiti/ui/Dialog";
import { Mark } from "@graffiti/ui/Mark";
import { Tile } from "@graffiti/ui/Tile";
import { Button, SegmentedControl, Stack, Text } from "@mantine/core";
import {
  BriefcaseIcon,
  CalendarDotsIcon,
  ChartLineUpIcon,
  CodeIcon,
  GitBranchIcon,
  KanbanIcon,
  PlusIcon,
  ReceiptIcon,
  SquaresFourIcon,
  UsersThreeIcon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { useState } from "react";

import { Entry, SectionHeader, Variant } from "../Reference.tsx";

/** A made-up app in a made-up directory, for the demo. */
interface DemoApp {
  id: string;
  name: string;
  line: string;
  category: string;
  icon: Icon;
  teams: number;
  /** Its own page; without one it opens in a dialog. */
  href?: string;
  yours?: boolean;
  beta?: boolean;
}

const CATEGORIES: ReadonlyArray<CatalogCategory> = [
  { id: "engineering", label: "Engineering", icon: CodeIcon, color: "blue" },
  { id: "planning", label: "Planning", icon: KanbanIcon, color: "violet" },
  { id: "people", label: "People", icon: UsersThreeIcon, color: "green" },
  { id: "finance", label: "Finance", icon: ReceiptIcon, color: "orange" },
];

const APPS: ReadonlyArray<DemoApp> = [
  {
    id: "deploys",
    name: "Deploy board",
    line: "Every release in flight, with who started it and what it changes.",
    category: "engineering",
    icon: GitBranchIcon,
    teams: 42,
    href: "/ui/catalog",
    yours: true,
  },
  {
    id: "metrics",
    name: "Service metrics",
    line: "Latency and error rates for a service, beside its recent deploys.",
    category: "engineering",
    icon: ChartLineUpIcon,
    teams: 31,
  },
  {
    id: "roadmap",
    name: "Roadmap",
    line: "What each team plans this quarter and what it depends on.",
    category: "planning",
    icon: KanbanIcon,
    teams: 18,
    yours: true,
  },
  {
    id: "offsites",
    name: "Offsite planner",
    line: "Rooms, travel, and agendas for a team’s time together.",
    category: "planning",
    icon: CalendarDotsIcon,
    teams: 7,
    beta: true,
  },
  {
    id: "onboarding",
    name: "Onboarding",
    line: "A new hire’s first weeks: accounts, buddies, and reading.",
    category: "people",
    icon: BriefcaseIcon,
    teams: 25,
  },
  {
    id: "expenses",
    name: "Expenses",
    line: "Receipts in, approvals out, paid within the week.",
    category: "finance",
    icon: ReceiptIcon,
    teams: 60,
  },
];

function colorOf(app: DemoApp): ToolColor {
  return CATEGORIES.find((category) => category.id === app.category)?.color ?? "blue";
}

function AppCard({ app, onOpen }: { app: DemoApp; onOpen: (app: DemoApp) => void }) {
  return (
    <Tile
      href={app.href}
      onClick={app.href ? undefined : () => onOpen(app)}
      mark={<Mark color={colorOf(app)} icon={app.icon} size="sm" />}
      name={app.name}
      badge={
        app.beta ? (
          <Badge size="xs" tone="warning">
            Beta
          </Badge>
        ) : undefined
      }
      meta={app.line}
      metaLines={2}
      footer={
        <Text size="xs" c="dimmed">
          Used by {app.teams} teams
        </Text>
      }
    />
  );
}

/** The catalog layout, filled with a made-up app directory. */
function AppDirectory() {
  const [whose, setWhose] = useState("all");
  const [open, setOpen] = useState<DemoApp | null>(null);
  const listed = APPS.filter((app) => whose === "all" || app.yours === true);
  return (
    <>
      <Catalog
        noun="apps"
        categories={CATEGORIES}
        entries={listed}
        categoryOf={(app) => app.category}
        searchText={(app) => `${app.name} ${app.line}`}
        entryKey={(app) => app.id}
        renderEntry={(app) => <AppCard app={app} onOpen={setOpen} />}
        allIcon={SquaresFourIcon}
        allColor="cyan"
        filters={
          <SegmentedControl
            value={whose}
            onChange={setWhose}
            data={[
              { value: "all", label: "All" },
              { value: "yours", label: "Your team’s" },
            ]}
          />
        }
        actions={<Button leftSection={<PlusIcon size={14} />}>Add an app</Button>}
      />
      <Dialog
        opened={open !== null}
        onClose={() => setOpen(null)}
        icon={open?.icon ?? SquaresFourIcon}
        title={open?.name}
        footer={<Button onClick={() => setOpen(null)}>Open</Button>}
      >
        <Text size="sm">{open?.line}</Text>
      </Dialog>
    </>
  );
}

export function Catalogs() {
  return (
    <Stack gap="xl">
      <SectionHeader
        title="Catalog"
        description="A page of things to browse by category: skills, roles, tools, apps."
      />
      <Entry
        name="Catalog"
        from="@graffiti/ui/Catalog"
        wide
        purpose="Categories as a rail with each one’s mark and count, chips when the layout is narrow, and a section of cards each under All, under a search box, the page’s filters, and its actions. Each entry is a Tile: one with a page of its own links to it (a DetailPage), and one without opens a Dialog from the tile’s onClick, as Service metrics does here."
        props={[
          ["noun", "what it lists, plural: “skills” makes All skills and Search skills"],
          ["categories", "id, label, icon, and color each, in the rail’s order"],
          ["renderEntry", "a Tile with metaLines={2} and a footer of facts"],
          ["filters", "a SegmentedControl or FilterMenu beside the search box"],
        ]}
        insteadOf="a page drawing its own category list, chips, and card grid"
      >
        <Variant label="an app directory; narrow the window for the chips">
          <AppDirectory />
        </Variant>
      </Entry>
    </Stack>
  );
}
