import { defaultProfileColor } from "@graffiti/shared/people/profile-color.ts";
import { permalinkHref } from "@graffiti/shared/permalinks.ts";
import type { SketchEntry } from "@graffiti/shared/sketches/sketch.ts";
import { AccountMenu } from "@graffiti/shell/AccountMenu.tsx";
import { AppearanceSettings, openAppearance } from "@graffiti/shell/appearance/index.ts";
import { AppHeader } from "@graffiti/shell/AppHeader.tsx";
import { BellFace } from "@graffiti/shell/BellFace.tsx";
import { ColorSchemeControl } from "@graffiti/shell/ColorSchemeControl.tsx";
import { CompanyCobrand } from "@graffiti/shell/CompanyCobrand.tsx";
import { EnvironmentMark, environmentTip } from "@graffiti/shell/EnvironmentMark.tsx";
import type { AppEnvironment } from "@graffiti/shell/EnvironmentMark.tsx";
import {
  DebugDetailsButton,
  ErrorView,
  failureMessage,
  QuietErrorBoundary,
  SectionError,
} from "@graffiti/shell/errors/index.ts";
import { HeaderPath } from "@graffiti/shell/HeaderPath.tsx";
import type { HeaderPathPart } from "@graffiti/shell/HeaderPath.tsx";
import { OPEN_HELP } from "@graffiti/shell/help/index.ts";
import {
  DetailPage,
  EntityPage,
  PageHeadingChip,
  PAGE_ACCENT_WASH_CLASS,
  pageAccentWashStyle,
  Section as ShellSection,
  ToolHomeEmpty,
} from "@graffiti/shell/layouts/index.ts";
import type { EntityPageAction } from "@graffiti/shell/layouts/index.ts";
import { StatusPage } from "@graffiti/shell/layouts/StatusPage.tsx";
import { NotificationsBell } from "@graffiti/shell/notifications/NotificationsBell.tsx";
import { PagePart } from "@graffiti/shell/PagePart.tsx";
import { PersonProfile } from "@graffiti/shell/people/PersonProfile.tsx";
import { PhoneMenu } from "@graffiti/shell/PhoneMenu.tsx";
import { GO_TO_ANYTHING } from "@graffiti/shell/search/SearchDialog.tsx";
import {
  Sidebar,
  SidebarButton,
  SidebarGroupLabel,
  SidebarLink,
  SidebarRow,
} from "@graffiti/shell/Sidebar.tsx";
import { SidebarFoot, SidebarFootSection } from "@graffiti/shell/SidebarFoot.tsx";
import { TabBar, TabBarLink } from "@graffiti/shell/TabBar.tsx";
import { AccountAvatar } from "@graffiti/ui/AccountAvatar";
import type { Action } from "@graffiti/ui/actions";
import { ActionsButton } from "@graffiti/ui/ActionsButton";
import { SectionLinks } from "@graffiti/ui/AnchorHeading";
import { Badge } from "@graffiti/ui/Badge";
import { CompanyProvider } from "@graffiti/ui/company";
import { DoneButton } from "@graffiti/ui/DoneButton";
import { Editable, EditableFrame } from "@graffiti/ui/Editable";
import { EditSurface } from "@graffiti/ui/EditSurface";
import { EditVeil } from "@graffiti/ui/EditVeil";
import { FactDetail } from "@graffiti/ui/FactDetail";
import { FactGrid } from "@graffiti/ui/FactGrid";
import type { FactGroup } from "@graffiti/ui/FactGrid";
import { HeaderFact } from "@graffiti/ui/HeaderFact";
import { Placeholder } from "@graffiti/ui/loading/Placeholder";
import { Mark } from "@graffiti/ui/Mark";
import { OpenInButton } from "@graffiti/ui/OpenInButton";
import { PageAccent } from "@graffiti/ui/PageAccent";
import { PageFact } from "@graffiti/ui/PageFact";
import { PersonName } from "@graffiti/ui/people/PersonName";
import { PersonPlaceLine } from "@graffiti/ui/people/PersonPlaceLine";
import { PersonTimeLine } from "@graffiti/ui/people/PersonTimeLine";
import { TeamMark } from "@graffiti/ui/people/TeamMark";
import { TeamName } from "@graffiti/ui/people/TeamName";
import { RelativeTime } from "@graffiti/ui/RelativeTime";
import { SectionButton } from "@graffiti/ui/SectionButton";
import { SectionModeAction } from "@graffiti/ui/SectionModeAction";
import { SettingsGroup } from "@graffiti/ui/SettingsGroup";
import { SettingsRow } from "@graffiti/ui/SettingsRow";
import { SideColumnLayout } from "@graffiti/ui/SideColumnLayout";
import { simpleIcon } from "@graffiti/ui/simpleIcon";
import { SketchIndex } from "@graffiti/ui/sketches/SketchIndex";
import { StatusDot } from "@graffiti/ui/StatusDot";
import { useNow } from "@graffiti/ui/TimeProvider";
import { ToolHomeToolbar } from "@graffiti/ui/ToolHomeToolbar";
import {
  ActionIcon,
  Anchor,
  Avatar,
  Box,
  Button,
  Group,
  Menu,
  RingProgress,
  SegmentedControl,
  Stack,
  Switch,
  Text,
  TextInput,
  Tooltip,
} from "@mantine/core";
import {
  ArchiveIcon,
  BugIcon,
  CalendarPlusIcon,
  ChatCircleTextIcon,
  ChatsIcon,
  ClockIcon,
  CalendarBlankIcon,
  CopyIcon,
  CubeIcon,
  MapPinIcon,
  UsersIcon,
  FolderSimpleIcon,
  HardDrivesIcon,
  GearSixIcon,
  HouseIcon,
  LaptopIcon,
  QuestionIcon,
  MagnifyingGlassIcon,
  RobotIcon,
  DesktopTowerIcon,
  PencilSimpleIcon,
  PlusIcon,
  ShareNetworkIcon,
  SlidersHorizontalIcon,
  TagIcon,
  UsersThreeIcon,
} from "@phosphor-icons/react";
import { useState } from "react";
import type { ComponentProps, ReactNode } from "react";
import { siClaude } from "simple-icons";

import { DEMO_COMPANY } from "../../app/client/company.ts";
import { CONCEPTS } from "../../app/client/concepts.ts";
import { Section } from "../../app/client/Section.tsx";
import { openInAction, openLinkAction } from "../../app/client/services/openInAction.tsx";
import { FINISH_PLANNING } from "../../app/client/shortcuts.ts";
import { ORIGINS } from "../../app/shared/origins.ts";
import { EstateBell } from "../../sketches/feed/parts/estate-bell";
import { Entry, SectionHeader, Variant } from "../Reference.tsx";

import classes from "../playground.module.css";

const ClaudeMark = simpleIcon(siClaude);

const DEMO_TOOL = {
  name: () => "Widgets",
  description: () => "Widgets Namey McFakerson’s team ships.",
  icon: CubeIcon,
  color: "grape" as const,
};

/** When the demo sketches were committed, fixed so the demo never reads the clock. */
const DEMO_COMMIT_AT = Date.UTC(2026, 11, 14, 15);
const HOUR = 60 * 60 * 1000;

/** What a reader has seen of the demo sketches: the widget board is new, the gizmo planner changed. */
const DEMO_SKETCH_MARKS = {
  "gizmo-planner": DEMO_COMMIT_AT,
  "gadget-search": DEMO_COMMIT_AT,
  "doohickey-wall": DEMO_COMMIT_AT,
  "sprocket-timeline": DEMO_COMMIT_AT,
  "whatsit-tray": DEMO_COMMIT_AT,
};

/** One made-up sketch of each status, for `SketchIndex`'s demo. */
const DEMO_SKETCHES: ReadonlyArray<SketchEntry> = [
  {
    kind: "sketch",
    name: "widget-board",
    href: "/sketches/widget-board",
    file: "src/sketches/widget-board.tsx",
    commits: [{ at: DEMO_COMMIT_AT + 2 * HOUR, subject: "Widget board: group by owner" }],
    title: "Widget board",
    summary: "Every widget a team ships, grouped by who owns it.",
    status: "draft",
    date: "2026-12-15",
    icon: "Kanban",
    color: "blue",
  },
  {
    kind: "sketch",
    name: "gizmo-planner",
    href: "/sketches/gizmo-planner",
    file: "src/sketches/gizmo-planner.tsx",
    commits: [
      { at: DEMO_COMMIT_AT + HOUR, subject: "Gizmo planner: show the quarter’s end" },
      { at: DEMO_COMMIT_AT, subject: "Gizmo planner: one timeline" },
    ],
    title: "Gizmo planner",
    summary: "Next quarter’s gizmos on one timeline.",
    status: "proposed",
    date: "2026-12-14",
    icon: "Calendar",
    color: "orange",
  },
  {
    kind: "sketch",
    name: "gadget-search",
    href: "/sketches/gadget-search",
    file: "src/sketches/gadget-search.tsx",
    commits: [{ at: DEMO_COMMIT_AT, subject: "Gadget search: owners’ faces" }],
    title: "Gadget search",
    summary: "Gadgets in the header’s search, with their owners’ faces.",
    status: "approved",
    date: "2026-12-10",
    icon: "Target",
    color: "teal",
    approval: { by: "namey", quote: "Looks good, build it.", date: "2026-12-11" },
  },
  {
    kind: "sketch",
    name: "whatsit-tray",
    href: "/sketches/whatsit-tray",
    file: "src/sketches/whatsit-tray.tsx",
    commits: [{ at: DEMO_COMMIT_AT, subject: "Whatsit tray: offline state" }],
    title: "Whatsit tray",
    summary: "Every whatsit you follow, in the menu bar.",
    status: "building",
    date: "2026-12-08",
    icon: "Bell",
    color: "cyan",
    approval: { by: "namey", quote: "Ship it.", date: "2026-12-09" },
    building: { left: "The offline state and the phone layout." },
  },
  {
    kind: "sketch",
    name: "doohickey-wall",
    href: "/sketches/doohickey-wall",
    file: "src/sketches/doohickey-wall.tsx",
    commits: [{ at: DEMO_COMMIT_AT, subject: "Doohickey wall: tiles" }],
    title: "Doohickey wall",
    summary: "A wall of every doohickey, as tiles.",
    status: "declined",
    date: "2026-11-02",
    icon: "Image",
    color: "grape",
  },
  {
    kind: "sketch",
    name: "sprocket-timeline",
    href: "/sketches/sprocket-timeline",
    file: "src/sketches/sprocket-timeline.tsx",
    commits: [{ at: DEMO_COMMIT_AT, subject: "Sprocket timeline: by day" }],
    title: "Sprocket timeline",
    summary: "What changed on a sprocket, by day.",
    status: "deferred",
    deferred: {
      why: "Waits on the sprocket feed.",
      returnsWhen: "The sprocket feed reports changes by day.",
    },
    date: "2026-11-20",
    icon: "ChartLine",
    color: "yellow",
  },
];

/** A header whose title is a long path, as an app of threads under projects draws it. */
/** A worker thread's path: its project, whose it is, and the coordinator that started it. */
const DEMO_PATH: ReadonlyArray<HeaderPathPart> = [
  {
    name: "checkout-service",
    href: "/ui/pages",
    mark: <Mark icon={CubeIcon} color="orange" size="xs" />,
  },
  { name: "Maya", keep: true, mark: <Avatar name="Maya Chen" color="initials" size={18} /> },
  { name: "Migrate session store", href: "/ui/pages" },
];

/** The thread's path in a header of `width`, with its badge, washed with `accent` when given. */
function DemoHeaderPath({
  width,
  accent,
}: {
  width: number | string;
  accent?: string | undefined;
}) {
  return (
    <Box
      w={width}
      style={{
        isolation: "isolate",
        overflow: "hidden",
        border: "1px solid var(--mantine-color-default-border)",
        borderRadius: "var(--mantine-radius-md)",
      }}
    >
      <AppHeader
        wideTitle
        accent={accent}
        app={DEMO_APP}
        brand={<CubeIcon size={20} />}
        title={
          <HeaderPath
            label="Where this thread is"
            parts={DEMO_PATH}
            title="Backfill existing sessions"
            aside={<Badge>Worker</Badge>}
          />
        }
        end={
          <Button size="xs" variant="default" leftSection={<ShareNetworkIcon size={14} />}>
            Share
          </Button>
        }
      />
    </Box>
  );
}

function DemoBreadcrumbHeader({ wideTitle }: { wideTitle: boolean }) {
  return (
    <Box
      style={{
        isolation: "isolate",
        overflow: "hidden",
        border: "1px solid var(--mantine-color-default-border)",
        borderRadius: "var(--mantine-radius-md)",
      }}
    >
      <AppHeader
        wideTitle={wideTitle}
        app={DEMO_APP}
        brand={<CubeIcon size={20} />}
        title={
          <HeaderPath
            label="Where this thread is"
            parts={DEMO_PATH}
            title="Move the session store to the new database and backfill"
          />
        }
        center={
          <TextInput
            size="xs"
            w="100%"
            placeholder="Go to anything…"
            leftSection={<MagnifyingGlassIcon size={14} />}
          />
        }
        end={<Avatar name="Namey McFakerson" color="initials" size={30} />}
      />
    </Box>
  );
}

/** A sidebar with an app's entries, expanded or as the rail. */
/**
 * A sidebar with an app's own sizes: names that wrap to a second line, a row with a second line,
 * 32px entries, a 40px icon column, and a 14px indent, set as the app would on `:root`.
 */
function DemoWrappingSidebar({ expanded }: { expanded: boolean }) {
  return (
    <Box
      style={{
        display: "flex",
        height: 360,
        overflow: "hidden",
        border: "1px solid var(--mantine-color-default-border)",
        borderRadius: "var(--mantine-radius-md)",
        "--graffiti-rail-expanded": "280px",
        "--graffiti-sidebar-entry-height": "32px",
        "--graffiti-sidebar-icon-column": "40px",
        "--graffiti-sidebar-indent": "14px",
      }}
    >
      <Sidebar
        expanded={expanded}
        wrap
        aria-label="Demo navigation that wraps"
        style={{ display: "flex" }}
      >
        <SidebarGroupLabel expanded={expanded}>Projects</SidebarGroupLabel>
        <SidebarLink
          href="/ui/pages"
          name="Rocket"
          icon={FolderSimpleIcon}
          color="grape"
          expanded={expanded}
        />
        <SidebarLink
          href="/ui/motion"
          name="Make the deploy pipeline retry flaky integration tests before it pages anyone"
          icon={RobotIcon}
          depth={1}
          expanded={expanded}
          end={3}
        />
        <SidebarLink
          href="/ui/color"
          name="Find which tests flake on cold starts"
          icon={RobotIcon}
          depth={2}
          expanded={expanded}
        />
        <SidebarGroupLabel expanded={expanded}>Hosts</SidebarGroupLabel>
        <SidebarRow
          name="Mac mini"
          icon={HardDrivesIcon}
          expanded={expanded}
          detail="M4 Pro, 48 GB"
          end={<StatusDot color="teal" size={7} label="Online" />}
        />
        <SidebarRow
          name="MacBook Pro"
          icon={<AccountAvatar name="Namey McFakerson" size={20} />}
          nameIcon={<LaptopIcon size={14} />}
          expanded={expanded}
          detail="M3 Max, 36 GB"
          end={<StatusDot color="gray" size={7} label="Offline" />}
        />
      </Sidebar>
    </Box>
  );
}

/** A demo app for the header: its mark links to its homepage, which isn't this page. */
const DEMO_APP = { name: "Widgets", home: "/" };

/** A header on the app's homepage, which this page stands in for, so the brand is the current page. */
function DemoHomeHeader({ brand }: { brand: ReactNode }) {
  return (
    <Box
      style={{
        overflow: "hidden",
        border: "1px solid var(--mantine-color-default-border)",
        borderRadius: "var(--mantine-radius-md)",
      }}
    >
      <AppHeader app={{ name: "Widgets", home: "/ui/pages" }} brand={brand} />
    </Box>
  );
}

/** An app's mark and name, as the header draws them where the app runs. */
function DemoMarkedApp({ environment }: { environment: AppEnvironment | null }) {
  return (
    <Group gap={10} pos="relative" style={{ anchorScope: "--graffiti-logomark" }}>
      <Tooltip
        label={environment && environmentTip(environment)}
        disabled={environment === null}
        multiline
        maw={280}
      >
        <CubeIcon size={24} weight="duotone" style={{ anchorName: "--graffiti-logomark" }} />
      </Tooltip>
      {environment && <EnvironmentMark environment={environment} />}
      <Text fw={600}>Widgets</Text>
    </Group>
  );
}

/** The header over the rail, as an app's frame stacks them, with a narrow 20px mark and its name. */
function DemoHeaderOverRail() {
  return (
    <Box
      style={{
        display: "flex",
        flexDirection: "column",
        height: 180,
        overflow: "hidden",
        border: "1px solid var(--mantine-color-default-border)",
        borderRadius: "var(--mantine-radius-md)",
      }}
    >
      <AppHeader
        app={DEMO_APP}
        brand={
          <>
            <CubeIcon size={20} />
            <Text span fw={600}>
              Widgets
            </Text>
          </>
        }
      />
      <Box style={{ display: "flex", flex: 1, minHeight: 0 }}>
        <Sidebar expanded={false} aria-label="Demo navigation under the header">
          <SidebarLink href="/" name="Home" icon={HouseIcon} expanded={false} activeMatch="exact" />
          <SidebarLink
            href="/ui/pages"
            name="Widgets"
            icon={CubeIcon}
            color="grape"
            expanded={false}
          />
        </Sidebar>
      </Box>
    </Box>
  );
}

/** The demo foot's actions: Go to anything first, as `lead`, then icons. */
const FOOT_LEAD: Action = {
  label: "Go to anything",
  icon: MagnifyingGlassIcon,
  group: "primary",
  shortcut: GO_TO_ANYTHING,
  onSelect: () => {},
};
const FOOT_ACTIONS: ReadonlyArray<Action> = [
  { label: "Archived", icon: ArchiveIcon, group: "other", href: "/ui/pages" },
  { label: "Settings", icon: GearSixIcon, group: "other", href: "/ui/pages" },
];

/** A host as a foot row: its device, its system, and whether it's online. */
function DemoHostRow({
  name,
  online,
  expanded,
}: {
  name: string;
  online: boolean;
  expanded: boolean;
}) {
  // Times are offsets from the page's own clock, so the server and the browser agree.
  const now = useNow();
  return (
    <SidebarRow
      name={name}
      icon={name.startsWith("MacBook") ? LaptopIcon : DesktopTowerIcon}
      expanded={expanded}
      tone={online ? undefined : "warning"}
      detail={
        online ? (
          "2 working"
        ) : (
          <>
            Offline, seen{" "}
            <RelativeTime at={now === null ? undefined : now - 4 * 60_000} verb="Seen" sentence />
          </>
        )
      }
      end={
        <StatusDot
          color={online ? "teal" : "gray"}
          size={7}
          label={online ? "Online" : "Offline"}
        />
      }
    />
  );
}

/** The foot an app fills: one host or several, the bell, Go to anything, and a usage ring. */
function DemoFoot({ expanded, several }: { expanded: boolean; several: boolean }) {
  return (
    <SidebarFoot
      expanded={expanded}
      person={{
        name: "Namey McFakerson",
        email: "namey@example.com",
        avatar: <Avatar name="Namey McFakerson" color="initials" size={32} />,
      }}
      bell={
        <ActionIcon variant="subtle" color="gray" size={30}>
          <BellFace count={3} opened={false} />
        </ActionIcon>
      }
      unread={3}
      lead={FOOT_LEAD}
      actions={FOOT_ACTIONS}
      actionsEnd={
        <ActionIcon
          variant="subtle"
          color="gray"
          size={28}
          aria-label="Usage, 42% of the fullest limit"
        >
          <RingProgress
            size={22}
            thickness={3}
            roundCaps
            sections={[{ value: 42, color: "indigo" }]}
          />
        </ActionIcon>
      }
    >
      {several ? (
        <SidebarFootSection
          id="demo-hosts"
          title="Hosts"
          summary="1 of 2 online"
          defaultOpen
          attention
        >
          <DemoHostRow name="Mac mini" online expanded />
          <DemoHostRow name="MacBook Pro" online={false} expanded />
        </SidebarFootSection>
      ) : (
        <DemoHostRow name="MacBook Pro" online expanded />
      )}
    </SidebarFoot>
  );
}

/** A 280px sidebar ending in the foot, open or as the rail. */
function DemoFootSidebar({ expanded, several = false }: { expanded: boolean; several?: boolean }) {
  return (
    <Box
      style={{
        display: "flex",
        height: 480,
        overflow: "hidden",
        border: "1px solid var(--mantine-color-default-border)",
        borderRadius: "var(--mantine-radius-md)",
        // As an app sets it on :root.
        "--graffiti-rail-expanded": "280px",
      }}
    >
      <Sidebar
        expanded={expanded}
        aria-label={several ? "Demo navigation with several hosts" : "Demo navigation with a foot"}
        style={{ display: "flex" }}
        foot={<DemoFoot expanded={expanded} several={several} />}
      >
        <SidebarLink
          href="/"
          name="Home"
          icon={HouseIcon}
          expanded={expanded}
          activeMatch="exact"
        />
        <SidebarLink href="/ui/color" name="Team" icon={UsersThreeIcon} expanded={expanded} />
      </Sidebar>
    </Box>
  );
}

/** A sidebar whose foot ends in the account, as an app without one in its header has it. */
function DemoAccountSidebar({ expanded }: { expanded: boolean }) {
  return (
    <Box
      style={{
        display: "flex",
        height: 300,
        overflow: "hidden",
        border: "1px solid var(--mantine-color-default-border)",
        borderRadius: "var(--mantine-radius-md)",
      }}
    >
      <Sidebar
        expanded={expanded}
        aria-label="Demo navigation with the account"
        style={{ display: "flex" }}
        bottom={
          <>
            <SidebarLink href="/ui/pages" name="Settings" icon={GearSixIcon} expanded={expanded} />
            <AccountMenu
              placement="sidebar"
              expanded={expanded}
              user={{ name: "Namey McFakerson", email: "namey@example.com" }}
              avatar={<Avatar name="Namey McFakerson" color="initials" size={28} />}
              profileHref="/ui/pages"
              footer={<Menu.Item leftSection={<QuestionIcon size={15} />}>Help</Menu.Item>}
            />
          </>
        }
      >
        <SidebarLink
          href="/"
          name="Home"
          icon={HouseIcon}
          expanded={expanded}
          activeMatch="exact"
        />
      </Sidebar>
    </Box>
  );
}

function DemoSidebar({ expanded }: { expanded: boolean }) {
  return (
    <Box
      style={{
        display: "flex",
        height: 300,
        overflow: "hidden",
        border: "1px solid var(--mantine-color-default-border)",
        borderRadius: "var(--mantine-radius-md)",
      }}
    >
      <Sidebar
        expanded={expanded}
        aria-label="Demo navigation"
        // The sidebar hides itself on phones, where TabBar replaces it; the demo keeps it on.
        style={{ display: "flex" }}
        top={
          <SidebarLink
            href="/"
            name="Home"
            icon={HouseIcon}
            expanded={expanded}
            activeMatch="exact"
          />
        }
        bottom={
          <>
            <SidebarButton
              name="Help"
              icon={QuestionIcon}
              expanded={expanded}
              shortcut={OPEN_HELP}
            />
            <SidebarButton name="Customize" icon={SlidersHorizontalIcon} expanded={expanded} />
          </>
        }
      >
        <SidebarLink
          href="/ui/pages"
          name="Widgets"
          icon={CubeIcon}
          color="grape"
          expanded={expanded}
        />
        <SidebarLink
          href="/ui/motion"
          name="Archived"
          icon={ArchiveIcon}
          color="orange"
          expanded={expanded}
        />
      </Sidebar>
    </Box>
  );
}

/**
 * A sidebar with a tree of entries three levels deep: teams, their leads, and the workers under
 * a lead. Idle and finished ones are muted, the page shown included, and the rail keeps only the
 * teams.
 */
function DemoTreeSidebar({ expanded }: { expanded: boolean }) {
  return (
    <Box
      style={{
        display: "flex",
        height: 420,
        overflow: "hidden",
        border: "1px solid var(--mantine-color-default-border)",
        borderRadius: "var(--mantine-radius-md)",
      }}
    >
      <Sidebar
        expanded={expanded}
        aria-label="Demo navigation with a tree"
        style={{ display: "flex" }}
        top={
          <SidebarLink
            href="/"
            name="Home"
            icon={HouseIcon}
            expanded={expanded}
            activeMatch="exact"
          />
        }
      >
        <SidebarGroupLabel expanded={expanded}>Teams</SidebarGroupLabel>
        <SidebarLink
          href="/ui/demo/teams/checkout"
          name="Checkout redesign"
          icon={UsersThreeIcon}
          expanded={expanded}
          end={<StatusDot color="blue" size={7} label="Working" />}
        />
        <SidebarLink
          href="/ui/demo/teams/checkout/lead"
          name="Lead"
          icon={RobotIcon}
          expanded={expanded}
          depth={1}
          end={<StatusDot color="blue" size={7} label="Working" />}
        />
        <SidebarLink
          href="/ui/demo/teams/checkout/copy"
          name="Copy pass"
          icon={RobotIcon}
          expanded={expanded}
          depth={2}
          end={<StatusDot color="yellow" pulse size={7} label="Needs you" />}
        />
        <SidebarLink
          href="/ui/demo/teams/checkout/layout"
          name="Layout fixes"
          icon={RobotIcon}
          expanded={expanded}
          depth={2}
          muted
          end={<StatusDot color="gray" size={7} label="Idle" />}
        />
        <SidebarLink
          href="/ui/pages"
          activeMatch="exact"
          name="Reviewer"
          icon={RobotIcon}
          color="grape"
          expanded={expanded}
          depth={1}
          muted
          end={<StatusDot color="gray" size={7} label="Finished" />}
        />
        <SidebarLink
          href="/ui/demo/teams/search"
          name="Search tuning"
          icon={UsersThreeIcon}
          expanded={expanded}
          muted
        />
        <SidebarLink
          href="/ui/demo/teams/search/lead"
          name="Lead"
          icon={RobotIcon}
          expanded={expanded}
          depth={1}
          muted
          end={<StatusDot color="gray" size={7} label="Finished" />}
        />
      </Sidebar>
    </Box>
  );
}

/**
 * A sidebar with its entries in named groups, one of which folds: counts and status dots at the
 * right of an entry, an avatar for a repository's owner in place of an icon, and rows that show
 * something without opening it.
 */
function DemoGroupedSidebar({ expanded }: { expanded: boolean }) {
  const [hostsOpen, setHostsOpen] = useState(true);
  return (
    <Box
      style={{
        display: "flex",
        height: 420,
        overflow: "hidden",
        border: "1px solid var(--mantine-color-default-border)",
        borderRadius: "var(--mantine-radius-md)",
      }}
    >
      <Sidebar
        expanded={expanded}
        aria-label="Demo navigation with groups"
        style={{ display: "flex" }}
        top={
          <SidebarLink
            href="/"
            name="Home"
            icon={HouseIcon}
            expanded={expanded}
            activeMatch="exact"
            end={2}
          />
        }
      >
        <SidebarGroupLabel expanded={expanded}>Projects</SidebarGroupLabel>
        <SidebarLink
          href="/ui/pages"
          name="namey/widget-service"
          icon={<AccountAvatar name="Namey McFakerson" size={20} />}
          expanded={expanded}
          end={<StatusDot color="yellow" pulse size={7} label="Needs you" />}
        />
        <SidebarLink
          href="/ui/motion"
          name="gizmo-dashboard-with-a-long-name"
          icon={FolderSimpleIcon}
          expanded={expanded}
          end={<StatusDot color="blue" size={7} label="Working" />}
        />
        <SidebarGroupLabel
          expanded={expanded}
          open={hostsOpen}
          onToggle={() => setHostsOpen(!hostsOpen)}
        >
          Hosts
        </SidebarGroupLabel>
        {hostsOpen && (
          <>
            <SidebarRow
              name="mac-mini"
              icon={HardDrivesIcon}
              expanded={expanded}
              end={<StatusDot color="teal" size={7} label="Online" />}
            />
            <SidebarRow
              name="build-box"
              icon={HardDrivesIcon}
              expanded={expanded}
              end={<StatusDot color="gray" size={7} label="Offline" />}
            />
          </>
        )}
      </Sidebar>
    </Box>
  );
}

/** A bordered frame the size of a small page, so a full-page view can be seen in place. */
/** A part of a page that fails while its data can't be read, and loads on Retry once it can. */
function PagePartDemo() {
  const [readable, setReadable] = useState(true);
  return (
    <Stack gap="sm">
      <Switch
        size="xs"
        label="Its data can be read"
        checked={readable}
        onChange={(event) => setReadable(event.currentTarget.checked)}
      />
      <Box w="100%" maw={560}>
        <PagePart name="Reactions" missing="Reactions" request={null} fallback={null}>
          <FailsWhen broken={!readable}>
            <Text size="sm">12 people reacted.</Text>
          </FailsWhen>
        </PagePart>
      </Box>
    </Stack>
  );
}

/** Two of the shell's sections, one of which fails when asked while the other stays. */
function ShellSectionDemo() {
  const [broken, setBroken] = useState(false);
  return (
    <Stack gap="sm" align="flex-start">
      <Button size="xs" variant="default" onClick={() => setBroken((b) => !b)}>
        {broken ? "Fix the first section" : "Break the first section"}
      </Button>
      <Box w="100%" maw={560}>
        <ShellSection title="Projects">
          <FailsWhen broken={broken}>
            <Text size="sm">4 projects on 2 hosts.</Text>
          </FailsWhen>
        </ShellSection>
        <ShellSection title="Running">
          <Text size="sm">2 threads running.</Text>
        </ShellSection>
      </Box>
    </Stack>
  );
}

/** A mention that fails when asked, to show QuietErrorBoundary. */
function QuietBoundaryDemo() {
  const [broken, setBroken] = useState(false);
  return (
    <Stack gap="sm">
      <Group>
        <Button size="xs" variant="default" onClick={() => setBroken((b) => !b)}>
          {broken ? "Fix the mention" : "Break the mention"}
        </Button>
      </Group>
      <Text size="sm">
        Reviewed by{" "}
        <QuietErrorBoundary
          name="PersonMention"
          fallback={<b>Jane Doe</b>}
          resetKey={String(broken)}
        >
          <FailsWhen broken={broken}>
            <Anchor size="sm">Jane Doe</Anchor>
          </FailsWhen>
        </QuietErrorBoundary>{" "}
        yesterday.
      </Text>
    </Stack>
  );
}

function FailsWhen({ broken, children }: { broken: boolean; children: ReactNode }) {
  if (broken) {
    throw new Error("Demo failure");
  }
  return children;
}

function Frame({ children }: { children: ReactNode }) {
  return (
    <Box
      style={{
        display: "flex",
        flexDirection: "column",
        minHeight: 300,
        border: "1px solid var(--mantine-color-default-border)",
        borderRadius: "var(--mantine-radius-md)",
      }}
    >
      {children}
    </Box>
  );
}

const DEMO_LISBON_TIME = {
  iana: "Europe/Lisbon",
  name: "Western European Time",
  offset: "GMT+0",
  offsetMinutes: 0,
};

const DEMO_TEAM = { id: "widget-platform", name: "Widget Platform" };

const DEMO_TEAM_FACTS: ReadonlyArray<FactGroup> = [
  [
    {
      label: "Lead",
      value: <PersonName person={{ id: "namey", name: "Namey McFakerson", photo: null }} />,
    },
    { label: "Members", value: <PageFact icon={UsersIcon}>12 people</PageFact> },
    { label: "Part of", value: <TeamName team={{ id: "widgets", name: "Widgets" }} mark /> },
  ],
  [
    { label: "Based in", value: <PersonPlaceLine location="Lisbon - Rua Augusta 1" /> },
    {
      label: "Local time",
      value: <PersonTimeLine timeZone={DEMO_LISBON_TIME} compare="detail" />,
    },
  ],
  [
    {
      label: "On call",
      value: (
        <>
          <PersonName person={{ id: "testy", name: "Testy McTestface", photo: null }} />
          <FactDetail below>Until Friday</FactDetail>
        </>
      ),
    },
  ],
];

const DEMO_ENTITY_ACTIONS: ReadonlyArray<EntityPageAction> = [
  { group: "primary", label: "Edit team", icon: PencilSimpleIcon, onSelect: () => {} },
  openInAction("backstage", "https://backstage.example.com/widget-platform"),
  openInAction("jira", "https://jira.example.com/browse/WIDGET"),
  openLinkAction({
    name: "Widget Platform space",
    href: "https://chat.example.com/widget-platform",
    icon: ChatsIcon,
    service: "google-chat",
  }),
  { group: "copy", label: "Copy handle", icon: CopyIcon, copy: "+widget-platform" },
];

/** A bordered box standing in for the page's frame. */
function DemoEntityFrame({ children }: { children: ReactNode }) {
  return (
    <Box
      style={{
        overflow: "hidden",
        isolation: "isolate",
        border: "1px solid var(--mantine-color-default-border)",
        borderRadius: "var(--mantine-radius-md)",
      }}
    >
      {children}
    </Box>
  );
}

export function Pages() {
  return (
    <Stack gap={48}>
      <SectionHeader
        title="Shell and pages"
        description="The frame every app shares, from @graffiti/shell/index.ts: the header, sidebar, and tab bar, its controls, a tool’s home, and the views for pages that fail."
      />

      <Entry
        name="AppHeader"
        from="@graffiti/shell/AppHeader.tsx"
        wide
        purpose="The bar across the top of every page: the app’s mark and the tool the page is in (its icon in its color and its name, linking home) on the left, search in the middle, and the app’s buttons on the right, with a sweep along its edge while a page loads (shown under Loading). On phones the middle hides unless it’s marked wide. An app whose titles are long paths sets wideTitle once in its layout, so the title takes the room the middle doesn’t use."
      >
        <Variant label="mark, tool, search, and buttons">
          <Box
            style={{
              isolation: "isolate",
              overflow: "hidden",
              border: "1px solid var(--mantine-color-default-border)",
              borderRadius: "var(--mantine-radius-md)",
            }}
          >
            <AppHeader
              app={DEMO_APP}
              brand={<CubeIcon size={20} />}
              tool={{
                name: () => "Widgets",
                icon: CubeIcon,
                color: "grape",
                href: "/ui/pages",
                description: DEMO_TOOL.description,
              }}
              center={
                <TextInput
                  size="xs"
                  w="100%"
                  placeholder="Search widgets…"
                  leftSection={<MagnifyingGlassIcon size={14} />}
                />
              }
              end={<Avatar name="Namey McFakerson" color="initials" size={30} />}
            />
          </Box>
        </Variant>
        <Variant label="on another page of the tool: an arrow before its mark makes the name the way back, to the list as it was left, so a page draws no back link of its own">
          <Box
            style={{
              isolation: "isolate",
              overflow: "hidden",
              border: "1px solid var(--mantine-color-default-border)",
              borderRadius: "var(--mantine-radius-md)",
            }}
          >
            <AppHeader
              app={DEMO_APP}
              brand={<CubeIcon size={20} />}
              tool={{ name: () => "Graffiti UI", icon: CubeIcon, color: "grape", href: "/ui" }}
              end={<Avatar name="Namey McFakerson" color="initials" size={30} />}
            />
          </Box>
        </Variant>
        <Variant label="back: false, on a page the tool’s home switches to and from, like Settings’ You and Estate: no arrow">
          <Box
            style={{
              isolation: "isolate",
              overflow: "hidden",
              border: "1px solid var(--mantine-color-default-border)",
              borderRadius: "var(--mantine-radius-md)",
            }}
          >
            <AppHeader
              app={DEMO_APP}
              brand={<CubeIcon size={20} />}
              tool={{
                name: () => "Graffiti UI",
                icon: CubeIcon,
                color: "grape",
                href: "/ui",
                back: false,
              }}
              end={<Avatar name="Namey McFakerson" color="initials" size={30} />}
            />
          </Box>
        </Variant>
        <Variant label="on the app’s homepage, with no title: the mark (and name) link home with no fill, and an app with a company gets the cobrand, × and the company’s mark 8px past them; the app draws nothing for it, and no other page shows it">
          <CompanyProvider company={DEMO_COMPANY}>
            <Stack gap="xs">
              <DemoHomeHeader brand={<CubeIcon size={20} />} />
              <DemoHomeHeader
                brand={
                  <>
                    <CubeIcon size={20} />
                    <Text span fw={600}>
                      Widgets
                    </Text>
                  </>
                }
              />
            </Stack>
          </CompanyProvider>
        </Variant>
        <Variant label="a narrow mark over the rail: any mark sits on the collapsed rail’s center line, as its icons do, with its name 8px past it">
          <DemoHeaderOverRail />
        </Variant>
        <Variant label="accent: a project’s page washed with its accent, strongest behind its path; the buttons keep their own colors">
          <DemoHeaderPath width="100%" accent="orange" />
        </Variant>
        <Variant label="a long breadcrumb in the title: by default it truncates at the centered middle">
          <DemoBreadcrumbHeader wideTitle={false} />
        </Variant>
        <Variant label="the same with wideTitle, set once in an app’s layout: the title takes what the middle and the buttons leave, and the middle moves beside them">
          <DemoBreadcrumbHeader wideTitle />
        </Variant>
        <Variant label="a thread’s header: its title with a badge, facts in the middle (HeaderFact); on phones the name truncates, the badge goes, and Share is an icon">
          <Box
            style={{
              isolation: "isolate",
              overflow: "hidden",
              border: "1px solid var(--mantine-color-default-border)",
              borderRadius: "var(--mantine-radius-md)",
            }}
          >
            <AppHeader
              app={DEMO_APP}
              brand={<CubeIcon size={20} />}
              title={
                <Group gap={10} wrap="nowrap" miw={0}>
                  <Text span inherit truncate title="upload-service">
                    upload-service
                  </Text>
                  <Box component="span" visibleFrom="xs" flex="none">
                    <Badge>Coordinator</Badge>
                  </Box>
                </Group>
              }
              center={
                <Group gap={6} wrap="nowrap">
                  <HeaderFact mark={<StatusDot color="teal" size={7} label="Online" />}>
                    mac-mini
                  </HeaderFact>
                  <HeaderFact mark={<ClaudeMark size={13} />}>Opus 5.5 on sam@</HeaderFact>
                </Group>
              }
              end={
                <Group gap={8} wrap="nowrap">
                  <Button
                    size="compact-sm"
                    variant="default"
                    leftSection={<ShareNetworkIcon size={14} />}
                    visibleFrom="xs"
                  >
                    Share
                  </Button>
                  <Tooltip label="Share">
                    <ActionIcon aria-label="Share" hiddenFrom="xs">
                      <ShareNetworkIcon size={16} />
                    </ActionIcon>
                  </Tooltip>
                  <Tooltip label="Project settings: trust, secrets, and jobs">
                    <ActionIcon aria-label="Project settings">
                      <GearSixIcon size={16} />
                    </ActionIcon>
                  </Tooltip>
                  <Avatar name="Namey McFakerson" color="initials" size={30} />
                </Group>
              }
            />
          </Box>
        </Variant>
        <Variant label="transparent, on the page’s background until it scrolls">
          <Box
            bg="var(--graffiti-color-canvas)"
            style={{
              isolation: "isolate",
              overflow: "hidden",
              border: "1px solid var(--mantine-color-default-border)",
              borderRadius: "var(--mantine-radius-md)",
            }}
          >
            <AppHeader
              transparent
              app={DEMO_APP}
              brand={<CubeIcon size={20} />}
              center={
                <TextInput
                  size="xs"
                  w="100%"
                  placeholder="Search widgets…"
                  leftSection={<MagnifyingGlassIcon size={14} />}
                />
              }
              end={<Avatar name="Namey McFakerson" color="initials" size={30} />}
            />
          </Box>
        </Variant>
      </Entry>

      <Entry
        name="EnvironmentMark"
        from="@graffiti/shell/EnvironmentMark.tsx"
        purpose="A small mark on a corner of the app’s own, saying the app isn’t production. AppHeader draws it on every app’s mark, with a tip saying what it means, so an app sets nothing. A demo on a development server shows only the demo’s."
      >
        <Variant label="a demo, a development build, and production, which has none">
          <Group gap={32}>
            <DemoMarkedApp environment="demo" />
            <DemoMarkedApp environment="development" />
            <DemoMarkedApp environment={null} />
          </Group>
        </Variant>
        <Variant label="on the corner opposite an unread mark, so neither reads as the other">
          <Group gap={20}>
            <DemoMarkedApp environment="development" />
            <BellFace count={2} opened={false} />
          </Group>
        </Variant>
      </Entry>

      <Entry
        name="CompanyCobrand"
        from="@graffiti/shell/CompanyCobrand.tsx"
        wide
        purpose="The company’s mark beside the app’s own, saying whose app this is. AppHeader draws it after the app’s on the homepage by itself; draw it yourself only in a public landing page’s header, where the company leads, before the app’s home link and never inside it. It reads the company from CompanyProvider and draws nothing without one."
      >
        <Variant label="in a landing page’s header: the company’s mark leads, then the app’s mark and name link home, 8px past the ×">
          <CompanyProvider company={DEMO_COMPANY}>
            <Group
              component="header"
              gap={8}
              wrap="nowrap"
              px="md"
              py="sm"
              style={{
                border: "1px solid var(--mantine-color-default-border)",
                borderRadius: "var(--mantine-radius-md)",
              }}
            >
              <CompanyCobrand leads />
              <Anchor href="/ui/pages" c="inherit" underline="never" aria-label="Widgets">
                <Group gap={8} wrap="nowrap">
                  <CubeIcon size={20} />
                  <Text span fw={600}>
                    Widgets
                  </Text>
                </Group>
              </Anchor>
            </Group>
          </CompanyProvider>
        </Variant>
      </Entry>

      <Entry
        name="HeaderPath"
        from="@graffiti/shell/HeaderPath.tsx"
        purpose="Where a page is, as AppHeader’s title: each part’s mark and name, linked where it opens something, then the page’s own title. Earlier parts give way first when the header is narrow; on phones they give way to Back, to the last part that links."
        props={[
          ["label", "what the path is, for screen readers"],
          ["parts", "name, href, mark, and keep for a part that never gives way"],
          ["title", "the page’s own title, in full on hover once it’s cut short"],
          ["aside", "after the title from 576px wide, like a badge"],
        ]}
      >
        <Variant label="a worker thread: its project, whose it is, and its coordinator">
          <DemoHeaderPath width="100%" />
        </Variant>
        <Variant label="in a narrow header: earlier parts keep their first letters, whose it is stays whole, and the title is cut short last">
          <DemoHeaderPath width={420} />
        </Variant>
      </Entry>
      <Entry
        name="Sidebar"
        from="@graffiti/shell/Sidebar.tsx"
        purpose="The column of entries down the left of every page: a rail of icons with each name as a tip, or icons and labels when expanded, saved in a cookie with useSidebarExpanded. Entries are Mantine NavLinks; one is active for the page shown or the one on its way, and its icon takes its tool’s color. The app fills the top, its own entries, and the foot; its edge expands and collapses it. A SidebarGroupLabel names a group, and given onToggle it folds the group, with a caret. An entry’s depth indents it in a tree, muted dims something idle or finished, and isLocked puts a lock on what has to be set up first; the rail leaves out nested entries. Hidden on phones, where TabBar takes its place; this demo forces it on."
        insteadOf="a folding NavLink as a group’s heading, which reads as one more entry"
      >
        <Variant label="expanded and as the rail">
          <Group align="start" wrap="wrap">
            <DemoSidebar expanded />
            <DemoSidebar expanded={false} />
          </Group>
        </Variant>
        <Variant label="groups, one folding, with counts, status dots, an owner’s avatar as an icon, and rows that aren’t links">
          <Group align="start" wrap="wrap">
            <DemoGroupedSidebar expanded />
            <DemoGroupedSidebar expanded={false} />
          </Group>
        </Variant>
        <Variant label="an app’s own sizes: wrapping names, a row’s second line and device glyph, 32px entries, a 40px icon column, a 14px indent">
          <Group align="start" wrap="wrap">
            <DemoWrappingSidebar expanded />
            <DemoWrappingSidebar expanded={false} />
          </Group>
        </Variant>
        <Variant label="a tree three levels deep, with idle and finished entries muted; the rail shows only the top level">
          <Group align="start" wrap="wrap">
            <DemoTreeSidebar expanded />
            <DemoTreeSidebar expanded={false} />
          </Group>
        </Variant>
      </Entry>

      <Entry
        name="TabBar"
        from="@graffiti/shell/TabBar.tsx"
        purpose="The sidebar’s most-used entries along the bottom on phones, five at most. It shows only at phone widths; this demo forces it on."
      >
        <Variant label="Home, two tools, and Search">
          <Box
            maw={375}
            style={{
              overflow: "hidden",
              border: "1px solid var(--mantine-color-default-border)",
              borderRadius: "var(--mantine-radius-md)",
            }}
          >
            <TabBar aria-label="Demo tabs" style={{ display: "grid" }}>
              <TabBarLink href="/" name="Home" icon={HouseIcon} activeMatch="exact" />
              <TabBarLink href="/ui/pages" name="Widgets" icon={CubeIcon} color="grape" />
              <TabBarLink
                href="/ui/motion"
                name="Archived"
                icon={ArchiveIcon}
                color="orange"
                activeMatch="exact"
              />
              <TabBarLink
                href="/search"
                name="Search"
                icon={MagnifyingGlassIcon}
                activeMatch="exact"
              />
            </TabBar>
          </Box>
        </Variant>
      </Entry>

      <Entry
        name="PhoneMenu"
        from="@graffiti/shell/PhoneMenu.tsx"
        purpose="The button at the header’s right end on phones, which opens everything the sidebar and the account menu hold. It shows only at phone widths, so narrow the window to see it."
      >
        <Variant label="Who’s signed in, then every place">
          <PhoneMenu
            user={{
              name: "Namey McFakerson",
              email: "namey@example.com",
              avatar: <Avatar name="Namey McFakerson" color="initials" size={32} />,
              href: "/ui/pages",
            }}
          >
            <SidebarLink href="/" name="Home" icon={HouseIcon} expanded activeMatch="exact" />
            <SidebarLink href="/ui/pages" name="Widgets" icon={CubeIcon} color="grape" expanded />
          </PhoneMenu>
        </Variant>
      </Entry>

      <Entry
        name="SidebarFoot"
        from="@graffiti/shell/SidebarFoot.tsx"
        purpose="A panel at the foot of the sidebar that each app fills: its rows and sections, who’s signed in with the app’s bell, then a row of icon actions led by lead and ended by actionsEnd. On the rail it folds to lead over the face, which opens the whole panel beside the sidebar and carries a red dot while anything is unread or a section needs attention. A section folds by its title, remembered in a cookie, and opens on its own when it needs attention."
      >
        <Variant label="one host, open and as the rail">
          <Group align="end" wrap="wrap">
            <DemoFootSidebar expanded />
            <DemoFootSidebar expanded={false} />
          </Group>
        </Variant>
        <Variant label="several hosts, one offline, so the section opens with its warning">
          <DemoFootSidebar expanded several />
        </Variant>
        <Variant label="on a phone, open outside the sidebar, as in the app’s menu">
          <Box maw={358}>
            <DemoFoot expanded several={false} />
          </Box>
        </Variant>
      </Entry>

      <Entry
        name="AccountMenu"
        from="@graffiti/shell/AccountMenu.tsx"
        purpose="The account menu. The app draws the avatar and passes its items; the menu adds who’s signed in, Appearance (or a Theme row, for an app that saves only light, dark or system), and closing on choice. In the header, with a profile link the avatar opens the profile and a caret opens the menu; without one, the avatar opens the menu. The sidebar placement makes it the sidebar’s last row instead, for an app with no account in its header: the avatar alone on the rail, with the name and email when open, and the whole row opens the menu up and to the right."
      >
        <Variant label="with a profile, app items, and a footer">
          <Group>
            <AccountMenu
              user={{ name: "Namey McFakerson", email: "namey@example.com" }}
              avatar={<Avatar name="Namey McFakerson" color="initials" size={30} />}
              profileHref="/ui/pages"
              footer={<Menu.Item leftSection={<QuestionIcon size={15} />}>Help</Menu.Item>}
            >
              <Menu.Item leftSection={<GearSixIcon size={15} />}>Settings</Menu.Item>
            </AccountMenu>
          </Group>
        </Variant>
        <Variant label="no profile page">
          <Group>
            <AccountMenu
              user={{ name: "Namey McFakerson", email: "namey@example.com" }}
              avatar={<Avatar name="Namey McFakerson" color="initials" size={30} />}
            />
          </Group>
        </Variant>
        <Variant label="with a Theme row in place of Appearance">
          <Group>
            <AccountMenu
              user={{ name: "Namey McFakerson", email: "namey@example.com" }}
              avatar={<Avatar name="Namey McFakerson" color="initials" size={30} />}
              profileHref="/ui/pages"
              appearance="theme"
            />
          </Group>
        </Variant>
        <Variant label="as the sidebar’s last row, open and as the rail">
          <Group align="start" wrap="wrap">
            <DemoAccountSidebar expanded />
            <DemoAccountSidebar expanded={false} />
          </Group>
        </Variant>
      </Entry>

      <Entry
        name="BellFace"
        from="@graffiti/shell/BellFace.tsx"
        purpose="A notifications bell’s face, inside the app’s own button: the bell, filled while its panel is open, with the count in a small red pill capped at 9+. The button’s name says the count in words, new for unread items and waiting for asks that stay until they’re dealt with. What it counts and the panel it opens are the app’s."
      >
        <Variant label="nothing, 3 new, 12 waiting, and open">
          <Group>
            <ActionIcon variant="subtle" color="gray" size={32} radius="md">
              <BellFace count={0} opened={false} />
            </ActionIcon>
            <ActionIcon variant="subtle" color="gray" size={32} radius="md">
              <BellFace count={3} opened={false} />
            </ActionIcon>
            <ActionIcon variant="subtle" color="gray" size={32} radius="md">
              <BellFace count={12} opened={false} label="Needs you" countMeans="waiting" />
            </ActionIcon>
            <ActionIcon variant="light" color="gray" size={32} radius="md">
              <BellFace count={3} opened />
            </ActionIcon>
          </Group>
        </Variant>
      </Entry>

      <Entry
        name="NotificationsBell"
        from="@graffiti/shell/notifications/NotificationsBell.tsx"
        purpose="The header’s bell with its list: a card for each thing that waits for the person, with where to do it, then a line for each thing with news, saying what happened last. A sheet on a phone. The app says what’s new and marks it read."
        insteadOf="a list of news of a page’s own"
      >
        <Variant label="with something waiting, only news, loading, empty, and not loaded">
          <Group>
            <EstateBell />
            <EstateBell asks={[]} />
            <DemoBell />
            <DemoBell isLoaded />
            <DemoBell error="Couldn’t load your notifications." />
          </Group>
        </Variant>
      </Entry>

      <Entry
        name="AppearancePanel"
        from="@graffiti/shell/appearance/index.ts"
        purpose="Everything a person can change about how the app looks: mode, base, their own color, code, region, and accessibility. Each change applies to the whole page as it’s made and is saved to their account. The account menu’s Appearance item opens it with openAppearance(); AppFrame draws it once. It fills the screen on a phone."
        insteadOf="a theme switcher of an app’s own"
      >
        <Variant label="opened from the account menu">
          <Group>
            <Button size="xs" variant="default" onClick={openAppearance}>
              Open Appearance
            </Button>
          </Group>
        </Variant>
      </Entry>

      <Entry
        name="AppearanceSettings"
        from="@graffiti/shell/appearance/index.ts"
        purpose="The panel’s form as a settings page, for an app with one: colors across the top, and the rest beside a preview of a card and code in the current appearance. Reset to defaults shows while anything differs from its default."
      >
        <Variant label="on a settings page">
          <Frame>
            <Box p="lg">
              <AppearanceSettings />
            </Box>
          </Frame>
        </Variant>
      </Entry>

      <Entry
        name="ColorSchemeControl"
        from="@graffiti/shell/ColorSchemeControl.tsx"
        purpose="Light, dark, or following the system, saved for this browser. icons fits a menu row beside a label; labels spells the choices out and fills its width. It changes the whole page. The account menu opens AppearancePanel instead, which holds the mode with everything else."
      >
        <Variant label="icons">
          <Group>
            <ColorSchemeControl aria-label="Theme" />
          </Group>
        </Variant>
        <Variant label="labels">
          <Box maw={280}>
            <ColorSchemeControl display="labels" aria-label="Appearance" />
          </Box>
        </Variant>
      </Entry>

      <Entry
        name="DebugDetailsButton"
        from="@graffiti/shell/errors/index.ts"
        purpose="Help’s foot button for what the browser, the server and Cloudflare Access know about who’s signed in, as JSON in a modal with Refresh and Copy. sources names what the browser knows and the URLs to read; readDebugDetails(sources) is the same text for ErrorReporting’s debugContext, so every error screen copies it too."
      >
        <Variant label="in Help’s foot">
          <DebugDetailsButton
            sources={{
              client: { name: "useCurrentUser()", value: { user: { name: "Namey McFakerson" } } },
              urls: ["/cdn-cgi/access/get-identity"],
            }}
          />
        </Variant>
      </Entry>

      <Entry
        name="StatusPage"
        from="@graffiti/shell/layouts/StatusPage.tsx"
        purpose="A whole page that says where things stand: a mark, a title, the message and what to do next. isOnEstate puts it on a card under Graffiti’s logo, over the plan of the estate, for someone who may not know whose page it is."
      >
        <Variant label="A link that no longer works">
          <Frame>
            <StatusPage icon={ClockIcon} title="Signing deadline expired">
              Ask the sender for a new link.
            </StatusPage>
          </Frame>
        </Variant>
      </Entry>

      <Entry
        name="ErrorView"
        from="@graffiti/shell/errors/index.ts"
        purpose="The body of every error page, shown inside the shell instead of the page that failed, centered in the space below the header (CenteredPage, from @graffiti/shell/layouts/index.ts, which a page’s fallback with nothing to show uses too), or in the window under a full-screen layout. Its look follows the status: missing (404, 410) in gray, never a link’s blue; refused (other 4xx) in yellow; or broken in red. A broken page says in plain words what failed (failureMessage), gives a reference to quote, and copies the debug details. An app re-exports PageError from pages/_error.tsx and PageNotFound from pages/_not-found.tsx and wraps its shell in ErrorReporting to name who to tell (the shell README’s Error pages). In local dev, /dev-fail fails a page on the server and /dev-fail?in=browser in the browser."
      >
        <Variant label="missing">
          <Frame>
            <ErrorView
              status={404}
              title="Page not found"
              message="Check the URL, or return to the homepage."
            />
          </Frame>
        </Variant>
        <Variant label="refused">
          <Frame>
            <ErrorView
              status={403}
              title="This page can’t be shown"
              message="Only admins can see this page."
              onRetry={async () => {}}
            />
          </Frame>
        </Variant>
        <Variant label="broken, with a reference and detail">
          <Frame>
            <ErrorView
              status={500}
              title="This page couldn’t load"
              message={failureMessage("fetch failed", "This page", "the Widgets team")}
              detail="TypeError: fetch failed"
              reference="8f3a2b1c4d5e6f70"
              debugText={async () => "Reference: 8f3a2b1c4d5e6f70"}
              onRetry={async () => {}}
            />
          </Frame>
        </Variant>
      </Entry>

      <Entry
        name="SectionError"
        from="@graffiti/shell/errors/index.ts"
        purpose="What a section that failed shows under its heading: the page screen’s red tile, smaller, what failed by name, the reference, and the page screen’s two actions, compact. The message shows in development only. The shell’s Section draws it when its content fails, and so does every homepage panel."
      >
        <Variant label="in a section">
          <Section title="Incidents">
            <SectionError
              name="Incidents"
              reference="4c1e9a07"
              detail="Cannot read properties of undefined (reading 'items')"
              debugText={async () => "Reference: 4c1e9a07"}
              retry={{ retry: async () => {}, retrying: false, tried: null, every: null }}
            />
          </Section>
        </Variant>
      </Entry>

      <Entry
        name="PagePart"
        from="@graffiti/shell/PagePart.tsx"
        purpose="A part of a page that reads data of its own: it waits, fails, and asks again by itself, and the rest of the page stays. While it waits it draws its fallback. When it fails it says what didn’t load, with Retry, which reads its request again. It also asks by itself, once a minute at first and then every 5, only while the tab is in view, and never once the server has refused."
        props={[
          ["name", "what it is, for the log: fixed in code, never data"],
          ["request", "what it reads, or a list of them; null when it reads nothing"],
          ["fallback", "what shows while it waits, usually the part with no data"],
          ["missing", "what didn’t load, for people: “Reactions”"],
          ["mark, frame", "the row’s mark, and what it sits in; a card of its own by default"],
          [
            "failed",
            "something else to draw: what the page already knew, or a function of the failure",
          ],
          ["because", "why nobody needs to know, which failed={null} has to say"],
        ]}
        insteadOf="an error boundary around a Pending"
      >
        <Variant label="live: turn it off, then on, then Retry">
          <PagePartDemo />
        </Variant>
      </Entry>

      <Entry
        name="QuietErrorBoundary"
        from="@graffiti/shell/errors/index.ts"
        purpose="For a small part whose failure isn’t worth interrupting anyone for, like a hover card or a mention: it shows what the page already had and logs the failure with its name and a reference. In development the fallback is outlined in red and labeled; in production it shows as it is."
      >
        <Variant label="live">
          <QuietBoundaryDemo />
        </Variant>
      </Entry>

      <Entry
        name="ToolHomeToolbar"
        from="@graffiti/ui/ToolHomeToolbar"
        purpose="The first row of a tool’s home (ToolHomePage) when it has a filter or tabs: those on the left, taking the room, and the page’s actions at the right end."
      >
        <Variant label="filter, tabs, and an action">
          <ToolHomeToolbar
            actions={
              <Button size="xs" leftSection={<PlusIcon size={14} />}>
                Add widget
              </Button>
            }
          >
            <TextInput size="xs" placeholder="Filter" w={200} />
            <SegmentedControl size="xs" data={["Yours", "Everyone’s"]} />
          </ToolHomeToolbar>
        </Variant>
      </Entry>

      <Entry
        name="ToolHomeEmpty"
        from="@graffiti/shell/layouts/index.ts"
        wide
        purpose="What a tool’s home says when it has nothing to show: the tool’s mark, large, beside what the tool is for, why it’s empty, and the next step as a button. While it’s empty, the page hides its toolbar’s copy of that button, so it shows once. A filter that matched nothing leaves out the tool and gets a smaller gray mark."
        props={[
          ["tool", "leads with its mark and description"],
          ["action", "the next step, as a Button"],
          ["icon", "the gray mark without a tool, a tray by default"],
        ]}
        insteadOf="a dimmed Text of your own"
      >
        <Variant label="with the tool">
          <ToolHomeEmpty
            tool={DEMO_TOOL}
            action={<Button leftSection={<PlusIcon size={16} />}>Add a widget</Button>}
          >
            No widgets yet. Add one and it’ll appear here.
          </ToolHomeEmpty>
        </Variant>
        <Variant label="a filter with no matches">
          <ToolHomeEmpty icon={MagnifyingGlassIcon}>No widgets match “sprocket”.</ToolHomeEmpty>
        </Variant>
      </Entry>

      <Entry
        name="EntityPage"
        from="@graffiti/shell/layouts/index.ts"
        wide
        purpose="The page of one thing with facts to list: a person, a team, a service, a ticket. One side column says what it is, the same way on every page: its mark and name, what it is in a sentence, its facts in groups in one grid, then one row of actions. The wide column holds what it’s made of. A page passes data and never draws the column, so a fact that isn’t a mark and a few words is a Section. The first two actions are buttons, the rest are in the ⋯, and a right-click on the column lists them all. The other apps a thing is in share one Open in button, or have the button when there’s only one. It draws no back link: the header’s tool name is the way back."
        props={[
          ["mark", "56px for a team, 80px for a person, a Mark at lg for the rest"],
          ["handle", "the ID people paste, drawn only where it isn’t the title"],
          [
            "facts",
            "groups of labeled values, most asked about first; one with nothing known goes",
          ],
          [
            "actions",
            "Actions, each with what its button needs: short, mark, pending, audit; elsewhere puts one in Open in",
          ],
          ["editing", "the fields that take the facts’ place while it’s edited"],
          ["color", "the page’s accent, with a wash of it from the top"],
        ]}
        insteadOf="a side column, a list of facts, or a back link of your own"
      >
        <Variant label="a team: the apps it’s in are in one Open in menu">
          <DemoEntityFrame>
            <EntityPage
              mark={<TeamMark team={DEMO_TEAM} size={56} />}
              title="Widget Platform"
              handle="+widget-platform"
              about="Builds the widgets every other team ships, and keeps them running."
              facts={DEMO_TEAM_FACTS}
              actions={DEMO_ENTITY_ACTIONS}
            >
              <ShellSection title="Members">
                <Text size="sm">Namey McFakerson</Text>
              </ShellSection>
            </EntityPage>
          </DemoEntityFrame>
        </Variant>
        <Variant label="a ticket: the one other app it’s in is a button, and an action that can’t be done here says why">
          <DemoEntityFrame>
            <EntityPage
              mark={<Mark color="red" icon={BugIcon} size="lg" />}
              title="Widgets render upside down"
              handle="WIDGET-12"
              badge={<Badge tone="warning">In review</Badge>}
              facts={[
                [
                  {
                    label: "Assignee",
                    value: (
                      <PersonName person={{ id: "namey", name: "Namey McFakerson", photo: null }} />
                    ),
                  },
                  { label: "Due", value: null },
                ],
              ]}
              actions={[
                {
                  group: "primary",
                  label: "Message Namey",
                  short: "Message",
                  icon: ChatCircleTextIcon,
                  unavailable: "Connect Google Chat to message people.",
                  href: "/ui/pages",
                },
                openInAction("jira", "https://jira.example.com/browse/WIDGET-12"),
              ]}
            >
              <ShellSection title="Description">
                <Text size="sm">They should be the other way up.</Text>
              </ShellSection>
            </EntityPage>
          </DemoEntityFrame>
        </Variant>
        <Variant label="while it loads: the page itself in a Placeholder, with what isn’t known yet undefined">
          <DemoEntityFrame>
            <Placeholder page>
              <EntityPage
                mark={<Mark color="red" icon={BugIcon} size="lg" />}
                title={undefined}
                handle="WIDGET-12"
                facts={[
                  [{ label: "Assignee", value: undefined }],
                  [{ label: "Updated", value: undefined }],
                ]}
                actions={[]}
              />
            </Placeholder>
          </DemoEntityFrame>
        </Variant>
      </Entry>

      <Entry
        name="PersonProfile"
        from="@graffiti/shell/people/PersonProfile.tsx"
        wide
        purpose="Someone’s page: an EntityPage with who they are and how to reach them at the side, washed in their own color, and what they did beside it. The page passes the sections."
        props={[
          ["src", "their picture; without one they get their initials"],
          ["whatsappNumber", "null when there is none, or the viewer may not read it"],
          ["lastActiveAt", "null for someone who hasn’t done anything yet"],
        ]}
      >
        <Variant label="an admin, with a number the viewer may read">
          <DemoEntityFrame>
            <PersonProfile
              name="Namey McFakerson"
              color={defaultProfileColor("namey")}
              role="Agent"
              isAdmin
              email="namey@example.com"
              whatsappNumber="+6580000000"
              joinedAt={Date.parse("2026-01-05T09:00:00+08:00")}
              lastActiveAt={Date.parse("2026-12-01T09:00:00+08:00")}
              actions={[
                {
                  group: "primary",
                  label: "Edit profile",
                  icon: PencilSimpleIcon,
                  href: "/ui/pages",
                },
              ]}
            >
              <ShellSection title="Activity">
                <Text size="sm">Signed Example contract</Text>
              </ShellSection>
            </PersonProfile>
          </DemoEntityFrame>
        </Variant>
        <Variant label="someone new, whose number is hidden">
          <DemoEntityFrame>
            <PersonProfile
              name="Testy Placeholder"
              color={defaultProfileColor("testy")}
              role="Council member"
              isAdmin={false}
              email="testy@example.com"
              whatsappNumber={null}
              joinedAt={Date.parse("2026-11-30T09:00:00+08:00")}
              lastActiveAt={null}
              actions={[]}
            >
              <ShellSection id="new-person-activity" title="Activity">
                <Text size="sm">Nothing yet</Text>
              </ShellSection>
            </PersonProfile>
          </DemoEntityFrame>
        </Variant>
      </Entry>

      <Entry
        name="FactGrid"
        from="@graffiti/ui/FactGrid"
        purpose="What’s known about one thing, a labeled row each: an EntityPage’s facts, and anywhere else a few facts need their names. Facts come in groups that answer one question, with a little room between them and no line or heading. Labels are small and quiet, and values are what’s read: each starts at one edge behind a mark of one size, on a line of one height, whatever its component does elsewhere. An outline icon, which only repeats its label, is faint; a photo, a flag, or a brand keeps its color. What only adds to a value is a FactDetail, never a badge. A value cut short says it all on hover."
        props={[
          [
            "groups",
            "lists of facts: label, value, and a tour name; null and false go, undefined loads",
          ],
          ["FactDetail", "what only adds to a value, after it or, with below, under its words"],
        ]}
        insteadOf="a Stack of PageFacts, or a table of labels and values"
      >
        <Variant label="who, where and when, and who’s on call">
          <Box maw={280}>
            <FactGrid groups={DEMO_TEAM_FACTS} />
          </Box>
        </Variant>
        <Variant label="a label wider than the column, which makes room for it">
          <Box maw={280}>
            <FactGrid
              groups={[
                [
                  {
                    label: "Reported by",
                    value: (
                      <PersonName person={{ id: "namey", name: "Namey McFakerson", photo: null }} />
                    ),
                  },
                ],
                [
                  {
                    label: "Due",
                    value: <PageFact icon={CalendarBlankIcon}>Tomorrow</PageFact>,
                  },
                  { label: "Labels", value: <PageFact icon={TagIcon}>rendering</PageFact> },
                ],
              ]}
            />
          </Box>
        </Variant>
        <Variant label="one not known yet, inside a Placeholder">
          <Box maw={280}>
            <Placeholder>
              <FactGrid groups={[[{ label: "Lead", value: undefined }]]} />
            </Placeholder>
          </Box>
        </Variant>
      </Entry>

      <Entry
        name="DetailPage"
        from="@graffiti/shell/layouts/index.ts"
        wide
        purpose="The page of one thing with no column of facts beside it, like an app or a blog series: its heading (the mark and title, the ID people paste, its state as badges, what it involves as chips, what it is, and its buttons), then its sections, a section gap apart. No line under the title names its kind: the mark does. It draws no back link, since the header’s tool name leads home. One with facts to list is an EntityPage instead."
        props={[
          ["title", "the h1; undefined inside a Placeholder draws a bar"],
          ["handle", "the ID people paste, under the title, drawn only where it isn’t the title"],
          ["badges", "its state: a Badge, and LiveFor for how long"],
          ["involves", "the people, teams, services, and places it involves, each linked"],
          ["mark, description", "the rest of the heading"],
          ["subtitle", "a sentence neither a handle nor a chip fits; rarely right"],
          ["actions", "its buttons, under the heading"],
          ["heading", "false when the content has its own h1, like an article’s byline"],
          ["width", "narrow (720px), or wide (1140px) for grids and tables"],
        ]}
        insteadOf="a Container with a Title and a back link of your own"
      >
        <Variant label="an app">
          <Box
            style={{
              overflow: "hidden",
              border: "1px solid var(--mantine-color-default-border)",
              borderRadius: "var(--mantine-radius-md)",
            }}
          >
            <DetailPage
              mark={<Mark color="grape" icon={CubeIcon} size="md" />}
              title="Widget dashboard"
              badges={<Badge tone="warning">Waiting for review</Badge>}
              involves={
                <PageHeadingChip
                  mark={
                    <Mark color={CONCEPTS.domain.color} icon={CONCEPTS.domain.icon} size="xs" />
                  }
                  href="https://widgets.example.com"
                >
                  widgets.example.com
                </PageHeadingChip>
              }
              description="Every widget Namey McFakerson’s team ships, with who owns it."
              actions={
                <>
                  <Button>Open Widget dashboard</Button>
                  <ActionsButton actions={() => []} label="More for Widget dashboard" />
                </>
              }
            >
              <Section title="Owners">
                <Text size="sm">Namey McFakerson</Text>
              </Section>
            </DetailPage>
          </Box>
        </Variant>
      </Entry>

      <Entry
        name="PageHeadingChip"
        from="@graffiti/shell/layouts/index.ts"
        purpose="Something a page’s heading involves, in its row under the title: a service, a place, a priority, a count. Its mark leads, then its name in the text’s color, linking to its page. People and teams aren’t chips: they’re PersonName and TeamName with their marks, which link with their hover cards. Facts that look different need nothing between them, so the row is only a gap."
        props={[
          ["mark", "a Mark at xs, a 16px icon, or a 16px mark of its own"],
          ["href", "its page, in the app or outside; left out, plain text"],
        ]}
        insteadOf="a dimmed line of facts under a title, or a kind word the mark already shows"
      >
        <Variant label="an alert’s row: a service and a place">
          <Group gap={16}>
            <PageHeadingChip
              mark={<Mark color={CONCEPTS.service.color} icon={CONCEPTS.service.icon} size="xs" />}
              href="/ui/pages"
            >
              widget-service
            </PageHeadingChip>
            <PageHeadingChip mark={<MapPinIcon size={16} color="var(--mantine-color-dimmed)" />}>
              stage-2
            </PageHeadingChip>
          </Group>
        </Variant>
        <Variant label="a team’s row: its lead, its size, and the team it’s part of">
          <Group gap={16}>
            <PersonName person={{ id: "namey", name: "Namey McFakerson", photo: null }} size="sm" />
            <PageHeadingChip
              mark={<UsersIcon size={16} color="var(--mantine-color-dimmed)" />}
              href={permalinkHref("members")}
            >
              4 members
            </PageHeadingChip>
            <TeamName team={{ id: "gizmos", name: "Gizmos" }} mark size="sm" />
          </Group>
        </Variant>
      </Entry>

      <Entry
        name="SketchIndex"
        from="@graffiti/ui/sketches/SketchIndex"
        wide
        purpose="The sketches index at /sketches: every sketch under its status, drafts first and newest first within each, with the approval it quotes and a menu to copy it or the file’s path. Each sketch is one file in src/sketches/; @graffiti/ui’s README has the page files that serve them."
        props={[
          ["sketches", "what sketchList returns, read in the page’s loader"],
          ["marks", "the reader’s seen marks, from sketchMarks; leave out for no review state"],
        ]}
        insteadOf="a list of sketch pages written by hand"
      >
        <Variant label="one of each status">
          <SketchIndex sketches={DEMO_SKETCHES} />
        </Variant>
        <Variant label="with what you’ve seen">
          {/* The same index is drawn above, and each status's section id may be on the page once. */}
          <SectionLinks value={false}>
            <SketchIndex sketches={DEMO_SKETCHES} marks={DEMO_SKETCH_MARKS} />
          </SectionLinks>
        </Variant>
      </Entry>

      <Entry
        name="SideColumnLayout"
        from="@graffiti/ui/SideColumnLayout"
        wide
        purpose="A page’s main column with a side column beside it that stays in view as the page scrolls, as on a profile, a team, Help, and a settings page. One that fits sticks under the header; a taller one scrolls with the page until its bottom shows, then holds there, so all of it stays in reach and nothing scrolls inside a box. Under 640px wide the columns stack, or the side hides. A column of navigation can fill the window’s height with its list scrolling inside, lead with a heading line holding its actions as compact icons and a ⋯ menu, and collapse to a button, remembered in a cookie. Scroll the boxes below."
        props={[
          ["side, sideWidth", "the side column and its width in pixels"],
          ["placement", "start (the default) or end"],
          ["gap", "the space between the columns"],
          ["narrow", "stack (the default) or hide, under 640px wide"],
          ["sticky", "false while an EditVeil covers the page"],
          ["fill", "as tall as the window, for navigation whose list scrolls inside"],
          ["sideHeading", "the column’s heading, leading its top line"],
          [
            "sideActions",
            "icon buttons on the heading’s line, drawn at 24px, then an ActionsButton (⋯)",
          ],
          ["collapse", "a button and optional shortcut that hide the column, kept in a cookie"],
        ]}
        insteadOf="a sticky column of your own, or one with a max height that scrolls inside"
      >
        <Variant label="a side column that fits">
          <SideColumnDemo sideRows={3} />
        </Variant>
        <Variant label="a side column taller than the screen">
          <SideColumnDemo sideRows={9} />
        </Variant>
        <Variant label="fill, a heading line with actions, and collapse">
          <SideColumnContentsDemo />
        </Variant>
      </Entry>

      <Entry
        name="PageAccentWash"
        from="@graffiti/shell/layouts/index.ts"
        wide
        purpose="A page about one thing in its color, as a profile and a team page are. The color is the page’s accent (PageAccent), so its controls take it, and a wash of it fades down from the top of the window under the header, gone by the end of the page’s heading. The app’s scroller paints the wash, so it stays fixed at full strength however far the page scrolls, and reaches under the scrollbar to the window’s edge. An EditVeil sets the wash back with the rest of the page. Use it instead of PageAccent on such a page, once. A page in a scrolling box of its own, like these, gives the box PAGE_ACCENT_WASH_CLASS and pageAccentWashStyle(color) instead. Scroll the boxes below."
        props={[
          ["color", "any #rrggbb, a person’s or a team’s, or an accent’s name, like cyan"],
          [
            "PAGE_ACCENT_WASH_CLASS, pageAccentWashStyle",
            "a scrolling box of your own that paints the wash",
          ],
        ]}
        insteadOf="PageAccent with a gradient of your own"
      >
        {ACCENT_WASH_SAMPLES.map((color) => (
          <Variant key={color} label={color}>
            <AccentWashDemo color={color} />
          </Variant>
        ))}
      </Entry>

      <Entry
        name="Section"
        from="@graffiti/ui/Section"
        purpose="Every titled part of a page, the homepage’s panels, a settings page’s groups, and a form’s: a quiet heading, then its content. Given href, the heading is the link to the whole thing, with a caret, instead of a View all link. Every section can be linked to: its id is its title as a slug, so a count goes in count rather than the title, and a title that isn’t text needs an id. Clicking its heading (or the link mark beside one that leads elsewhere) puts that in the URL’s hash, and its right-click menu has Copy link to section. A page imports it from @graffiti/shell/layouts/index.ts, whose Section lets the content fail in place while the rest of the page stays; in Graffiti, from apps/design/src/app/client/Section, which adds source as a service."
        props={[
          ["id", "the anchor, for two sections on a page with one title"],
          ["href, onClick", "the heading leads to the whole thing"],
          ["count", "how many there are, after the title"],
          ["badge", "after the count: a state of the whole section, like New"],
          ["action", "at the heading’s end: a link to more, a button"],
          ["source", "after the action: where the content comes from"],
          ["icon, description", "a settings group’s icon and a line under the heading"],
          ["card", "a bordered card that divides its rows"],
        ]}
        insteadOf="a Title of your own over a Stack, or a section heading written in CSS"
      >
        <Variant label="failing in place, from @graffiti/shell/layouts/index.ts">
          <ShellSectionDemo />
        </Variant>
        <Variant label="plain">
          <Section title="Reports to">
            <Text size="sm">Namey McFakerson</Text>
          </Section>
        </Variant>
        <Variant label="href and count">
          <Section title="Your team" href="/ui" count={8}>
            <Text size="sm">8 people in Widget Platform.</Text>
          </Section>
        </Variant>
        <Variant label="badge">
          <Section
            id="incidents-badge"
            title="Incidents"
            badge={
              <Badge
                size="xs"
                tone="info"
                tip="Added to Default, which your homepage started from."
              >
                New
              </Badge>
            }
          >
            <Text size="sm">The API is degraded in two regions.</Text>
          </Section>
        </Variant>
        <Variant label="action and source">
          <Section
            title="Assigned to you"
            action={
              <Anchor href="/ui" size="sm">
                View all
              </Anchor>
            }
            source={{ service: "jira", href: ORIGINS.jira }}
          >
            <Text size="sm">EXAMPLE-4133 Flaky purge test</Text>
          </Section>
        </Variant>
        <Variant label="card, with an icon and a description">
          <Section
            id="ui-section-card"
            title="General"
            icon={GearSixIcon}
            description="How widgets show for everyone."
            card
          >
            <SettingsRow label="Time zone" value="Pacific Time" />
            <SettingsRow label="Week starts on" value="Monday" />
            <SettingsRow
              label="Email"
              description="A row of controls leaves out the panel, so they line up with the text."
              value={<Switch size="sm" defaultChecked label="Send a daily summary" />}
            />
          </Section>
        </Variant>
        <Variant label="card about one thing, a SettingsGroup for each part">
          <Section id="ui-section-groups" title="Weekly report" card>
            <SettingsGroup label="Delivery" badge={<Badge tone="positive">On</Badge>}>
              <Switch size="sm" defaultChecked label="Send by email" />
              <Switch size="sm" label="Post in chat" />
            </SettingsGroup>
            <SettingsGroup label="Contents">
              <Switch size="sm" defaultChecked label="Include closed issues" />
            </SettingsGroup>
          </Section>
        </Variant>
      </Entry>

      <Entry
        name="EditVeil, EditSurface"
        from="@graffiti/ui/EditSurface"
        purpose="Editing part of a page in place, as Edit profile and Customize homepage do: EditVeil sets the page back, and each EditSurface lifts what can be changed onto a raised surface in front of it, reaching past its contents so nothing moves. The container positions and isolates itself, and clips, since the veil’s color reaches on to whatever scrolls or clips it: the app’s scroller on a page."
      >
        <EditDemo />
      </Entry>

      <Entry
        name="Editable"
        from="@graffiti/ui/Editable"
        purpose="Something you can change while a page is in edit mode, all in one look so it’s easy to spot: a soft well with a pencil on its corner, in the page’s accent. Editable is a button around what shows the thing, opening its own menu or picker. EditableFrame draws the same look around controls that already work on their own."
        props={[
          ["label", "what it changes, for screen readers"],
          ["badge", "corner, end for a line of text, or none"],
          ["shape", "round for something drawn as a circle"],
        ]}
        insteadOf="a pencil button or an outline of a page’s own"
      >
        <Variant label="Editable around a photo">
          <Editable label="Change photo">
            <Avatar name="Namey McFakerson" color="initials" size={64} />
          </Editable>
        </Variant>
        <Variant label="badge end, on a line of text">
          <Editable label="Change title" badge="end">
            <Text size="sm">Example Engineer</Text>
          </Editable>
        </Variant>
        <Variant label="EditableFrame around a field">
          <EditableFrame label="Location">
            <TextInput aria-label="Location" defaultValue="Example City" size="xs" />
          </EditableFrame>
        </Variant>
      </Entry>

      <Entry
        name="Section raised, SectionModeAction, DoneButton"
        from="@graffiti/ui/SectionModeAction"
        purpose="A section working in a mode of its own, in place, like planning a time on a profile: a compact link in the heading starts it, the section lifts onto the raised surface Edit profile uses, and a filled Done with a check (or Esc, a shortcut the app declares) ends it. DoneButton is the same Done for any mode, ending Customize homepage’s bar and Edit profile’s footer too."
      >
        <Variant label="at rest: the heading’s link starts the mode">
          <SectionModeDemo id="ui-section-mode-rest" initial={false} />
        </Variant>
        <Variant label="raised, with its Done (or Esc) to end it">
          <SectionModeDemo id="ui-section-mode-raised" initial />
        </Variant>
        <Variant label="DoneButton on its own">
          <Group gap="sm">
            <DoneButton size="sm" onClick={() => {}} />
            <DoneButton size="compact-sm" color="teal" onClick={() => {}} />
          </Group>
        </Variant>
      </Entry>

      <Entry
        name="SectionButton"
        from="@graffiti/ui/SectionButton"
        purpose="A section’s action that does something in place, like Set your hours: a small icon and label in the link color, the size of a link to more, so the heading keeps its height. A mode of the section’s own is a SectionModeAction instead."
        insteadOf="a Button in a section’s heading"
      >
        <Variant label="in a section’s heading">
          <Box maw={520} p="md">
            <Section
              id="ui-section-button"
              title="Working hours"
              action={
                <SectionButton icon={ClockIcon} onClick={() => {}}>
                  Set your hours
                </SectionButton>
              }
            >
              <Text size="sm" c="dimmed">
                The section’s content.
              </Text>
            </Section>
          </Box>
        </Variant>
      </Entry>
    </Stack>
  );
}

const ACCENT_WASH_SAMPLES = ["#099268", "#f08c00"] as const;

/**
 * A short scrolling box standing in for a page in one color: its heading under the wash, a button
 * in the accent, and enough below to scroll, so the wash stays fixed at the top.
 */
function AccentWashDemo({ color }: { color: string }) {
  return (
    <Box className={classes.card} style={{ overflow: "hidden" }}>
      <Box
        h={320}
        className={PAGE_ACCENT_WASH_CLASS}
        style={{ overflowY: "auto", ...pageAccentWashStyle(color) }}
      >
        <PageAccent color={color}>
          <Stack gap="md" p="lg">
            <Stack gap="xs" align="flex-start">
              <Text fw={600} size="lg">
                Widget Platform
              </Text>
              <Text size="sm" c="dimmed">
                +widget-platform
              </Text>
              <Button size="compact-sm">Follow</Button>
            </Stack>
            {Array.from({ length: 6 }, (_, index) => (
              <Box key={index} p="md" className={classes.card}>
                <Text size="sm">Part {index + 1} of the page</Text>
              </Box>
            ))}
          </Stack>
        </PageAccent>
      </Box>
    </Box>
  );
}

/** A short scrolling box standing in for the page, with a side column of `sideRows` facts. */
function SideColumnDemo({ sideRows }: { sideRows: number }) {
  return (
    <Box h={320} p="md" className={classes.card} style={{ overflowY: "auto" }}>
      <SideColumnLayout
        sideWidth={180}
        side={
          <Stack gap="sm">
            <Text fw={600}>Widget Platform</Text>
            {Array.from({ length: sideRows }, (_, index) => (
              <Text key={index} size="sm" c="dimmed">
                Fact {index + 1} about the team
              </Text>
            ))}
          </Stack>
        }
      >
        <Stack gap="md">
          {Array.from({ length: 12 }, (_, index) => (
            <Box key={index} p="md" className={classes.card}>
              <Text size="sm">Part {index + 1} of the page</Text>
            </Box>
          ))}
        </Stack>
      </SideColumnLayout>
    </Box>
  );
}

/**
 * A site's contents beside a page, as on a wiki page: as tall as the box with its pages scrolling
 * inside, the site's name sharing its line with its actions, and a button to collapse it.
 */
function SideColumnContentsDemo() {
  return (
    <Box h={320} p="md" className={classes.card} style={{ overflowY: "auto" }}>
      <SideColumnLayout
        sideWidth={200}
        fill
        sideHeading={<Text fw={600}>Widget Docs</Text>}
        sideActions={
          <>
            <OpenInButton
              href="/ui"
              name="Widget Docs"
              mark={<FolderSimpleIcon size={14} color="var(--mantine-color-blue-6)" />}
              iconOnly
            />
            <Tooltip label="Search Widget Docs">
              <ActionIcon variant="subtle" color="gray" aria-label="Search Widget Docs">
                <MagnifyingGlassIcon size={16} />
              </ActionIcon>
            </Tooltip>
            <ActionsButton
              size="sm"
              label="More for this page"
              actions={() => [
                {
                  group: "primary",
                  label: "Edit this page",
                  icon: PencilSimpleIcon,
                  onSelect: () => {},
                },
              ]}
            />
          </>
        }
        collapse={{
          cookie: "graffiti-side-column-ui-demo",
          collapsed: false,
          label: "contents",
        }}
        side={
          <Stack gap={4} mih={0} style={{ overflowY: "auto" }}>
            {Array.from({ length: 16 }, (_, index) => (
              <Text key={index} size="sm" c="dimmed">
                Page {index + 1}
              </Text>
            ))}
          </Stack>
        }
      >
        <Stack gap="md">
          {Array.from({ length: 12 }, (_, index) => (
            <Box key={index} p="md" className={classes.card}>
              <Text size="sm">Part {index + 1} of the page</Text>
            </Box>
          ))}
        </Stack>
      </SideColumnLayout>
    </Box>
  );
}

/** A small page with one part that can be edited, and a switch to start editing it. */
/** A section with a mode of its own, starting at rest or in the mode; either way, try it. */
function SectionModeDemo({ id, initial }: { id: string; initial: boolean }) {
  const [planning, setPlanning] = useState(initial);
  return (
    <Box maw={520} p="md">
      <Section
        id={id}
        title="Availability"
        raised={planning}
        action={
          <SectionModeAction
            active={planning}
            icon={CalendarPlusIcon}
            label="Plan a time"
            onStart={() => setPlanning(true)}
            onDone={() => setPlanning(false)}
            exit={FINISH_PLANNING}
            color="teal"
          />
        }
      >
        <Text size="sm" c="dimmed">
          {planning
            ? "Planning: the section sits on a raised surface, and nothing inside moved."
            : "At rest: Plan a time starts planning."}
        </Text>
      </Section>
    </Box>
  );
}

function EditDemo() {
  const [editing, setEditing] = useState(true);
  return (
    <Stack gap="sm">
      <Switch
        label="Editing"
        checked={editing}
        onChange={(event) => setEditing(event.currentTarget.checked)}
      />
      <Box pos="relative" p="lg" style={{ isolation: "isolate", overflow: "clip" }}>
        {editing && <EditVeil />}
        <Stack gap="lg">
          <Text size="sm">Everything else on the page, set back while you edit.</Text>
          <EditSurface active={editing}>
            <Stack gap={4}>
              <Text fw={600} size="sm">
                What you can change
              </Text>
              <Text size="sm" c="dimmed">
                It stays exactly where it was, on a raised surface.
              </Text>
            </Stack>
          </EditSurface>
          <Text size="sm">More of the page, also set back.</Text>
        </Stack>
      </Box>
    </Stack>
  );
}

function DemoBell({ isLoaded = false, error }: { isLoaded?: boolean; error?: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const shown = isLoaded ? [] : null;
  return (
    <NotificationsBell
      asks={shown}
      notifications={shown}
      error={error ?? null}
      count={0}
      isOpen={isOpen}
      onOpenChange={setIsOpen}
    />
  );
}
