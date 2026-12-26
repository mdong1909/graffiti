import { createConnectionStatusStore } from "@graffiti/client/realtime/index.ts";
import type { ConnectionStatus } from "@graffiti/client/realtime/index.ts";
import { toolColorVars } from "@graffiti/shared/theme/color.ts";
import { OfflineNote } from "@graffiti/ui/realtime/OfflineNote";
import { StatusDot, StatusDotOn } from "@graffiti/ui/StatusDot";
import { StatusDots } from "@graffiti/ui/StatusDots";
import { StatusIcon } from "@graffiti/ui/StatusIcon";
import type { StatusIconColor, StatusIconSize } from "@graffiti/ui/StatusIcon";
import { UnreadMark } from "@graffiti/ui/UnreadMark";
import { ActionIcon, Avatar, Group, Indicator, SegmentedControl, Stack, Text } from "@mantine/core";
import {
  BellIcon,
  ChatTextIcon,
  CheckIcon,
  HourglassMediumIcon,
  PencilSimpleIcon,
  ShieldWarningIcon,
  TerminalIcon,
  WarningCircleIcon,
} from "@phosphor-icons/react";
import type { Icon, IconWeight } from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";

import { ToolUnreadMark } from "../../app/client/ToolUnreadMark.tsx";
import { UnreadStoreContext, createUnreadStore } from "../../app/client/unread.ts";
import { toolForSlug, toolSlugsWith } from "../../app/tools/registry.ts";
import { Entry, SectionHeader, Variant } from "../Reference.tsx";

/** A tool the bell reads from, with an address, for ToolUnreadMark. */
const SOURCE_ID = toolSlugsWith("notifications").find((id) => toolForSlug(id)?.href);

/** Stores standing in for the bell's, one with that tool unread and one with nothing. */
const UNREAD = createUnreadStore();
if (SOURCE_ID) {
  UNREAD.set({ total: 1, bySource: { [SOURCE_ID]: 1 } });
}
const ALL_READ = createUnreadStore();

function UnreadTool({ unread }: { unread: boolean }) {
  const tool = SOURCE_ID ? toolForSlug(SOURCE_ID) : null;
  if (!tool?.href) {
    return null;
  }
  const { href, icon: ToolIcon, name, color } = tool;
  return (
    <UnreadStoreContext value={unread ? UNREAD : ALL_READ}>
      <Group gap={8} wrap="nowrap" style={toolColorVars(color)}>
        <ToolUnreadMark href={href}>
          <ToolIcon size={20} color="var(--tool-color)" />
        </ToolUnreadMark>
        <Text size="sm">{name()}</Text>
      </Group>
    </UnreadStoreContext>
  );
}

/** A dot beside the words it belongs to. */
function Dotted({ children, words }: { children: ReactNode; words: string }) {
  return (
    <Group gap={6} wrap="nowrap">
      {children}
      <Text size="sm">{words}</Text>
    </Group>
  );
}

/** An agent's states, one per color, as an app maps its own onto StatusIcon. */
const AGENT_STATES: ReadonlyArray<{
  label: string;
  icon: Icon | undefined;
  color: StatusIconColor;
  weight: IconWeight;
  live: boolean;
}> = [
  {
    label: "Needs your approval",
    icon: ShieldWarningIcon,
    color: "asks",
    weight: "fill",
    live: false,
  },
  {
    label: "Waiting on a teammate",
    icon: ShieldWarningIcon,
    color: "asks",
    weight: "bold",
    live: false,
  },
  { label: "Running a command", icon: TerminalIcon, color: "blue", weight: "bold", live: true },
  { label: "Working", icon: undefined, color: "blue", weight: "bold", live: true },
  { label: "Finished", icon: CheckIcon, color: "positive", weight: "bold", live: false },
  { label: "Turn failed", icon: WarningCircleIcon, color: "red", weight: "fill", live: false },
  { label: "Usage limit", icon: HourglassMediumIcon, color: "gray", weight: "bold", live: false },
  { label: "Idle", icon: ChatTextIcon, color: "gray", weight: "regular", live: false },
];

const ICON_SIZES: ReadonlyArray<StatusIconSize> = [28, 16, 12];

/** Each state at a row's, a sidebar entry's, and a strip's size, then its name. */
function AgentStates() {
  return (
    <Stack gap={6}>
      {AGENT_STATES.map((state) => (
        <Group key={state.label} gap={0} wrap="nowrap">
          {ICON_SIZES.map((size) => (
            <Group key={size} w={60} gap={0}>
              <StatusIcon {...state} size={size} label={state.label} />
            </Group>
          ))}
          <Text size="sm">{state.label}</Text>
        </Group>
      ))}
    </Stack>
  );
}

/** The demo's own browser and connection store, so picking a state leaves the page's alone. */
const DEMO_BROWSER = { window: new EventTarget(), navigator: { onLine: true } };
const DEMO_CONNECTION = createConnectionStatusStore({ online: DEMO_BROWSER });

const CONNECTION_STATES: Array<{ label: string; value: string; status: ConnectionStatus }> = [
  { label: "Connected", value: "connected", status: "open" },
  { label: "Reconnecting", value: "reconnecting", status: "retrying" },
  { label: "Offline", value: "offline", status: "paused" },
  { label: "Disconnected", value: "refused", status: "refused" },
];

/** Picks what the demo's connection is doing; the note shows at the bottom of the window. */
function ConnectionDemo() {
  const [state, setState] = useState("connected");
  useEffect(() => {
    const picked = CONNECTION_STATES.find((option) => option.value === state);
    DEMO_BROWSER.navigator.onLine = state !== "offline";
    DEMO_BROWSER.window.dispatchEvent(new Event(state === "offline" ? "offline" : "online"));
    if (picked) {
      DEMO_CONNECTION.report("demo", picked.status);
    }
  }, [state]);
  useEffect(() => () => DEMO_CONNECTION.remove("demo"), []);
  return (
    <>
      <SegmentedControl size="xs" data={CONNECTION_STATES} value={state} onChange={setState} />
      <OfflineNote store={DEMO_CONNECTION} />
    </>
  );
}

/** Dots that say whether something is up, live, or unread. */
export function StatusSection() {
  return (
    <Stack gap={48}>
      <SectionHeader
        title="Status"
        description="Dots that say whether something is up, live, or waiting to be read, and icons that say what something is doing."
        entries={[
          "StatusDot",
          "StatusDotOn",
          "StatusDots",
          "StatusIcon",
          "UnreadMark",
          "ToolUnreadMark",
          "OfflineNote",
          "Indicator",
        ]}
      />

      <Entry
        name="StatusDot"
        from="@graffiti/ui/StatusDot"
        purpose="Whether something is up, online, or busy, beside the words it belongs to. Built on Indicator, which the theme keeps a perfect circle. Up is drawn in positive, which the Status colors setting turns blue for people who can’t tell teal from red."
        props={[
          ["state", "operational, degraded, or outage"],
          ["color", "toneColor(tone), instead of a state"],
          ["pulse", "for something live"],
          ["size", "8 by default, 6 to 12"],
          ["label", "read out when no words beside it say the same"],
        ]}
        insteadOf="a dot drawn with CSS"
      >
        <Variant label="Operational">
          <Dotted words="Example service">
            <StatusDot state="operational" />
          </Dotted>
        </Variant>
        <Variant label="Degraded">
          <Dotted words="Example service">
            <StatusDot state="degraded" />
          </Dotted>
        </Variant>
        <Variant label="Outage">
          <Dotted words="Example service">
            <StatusDot state="outage" />
          </Dotted>
        </Variant>
        <Variant label="Color-blind safe, as the Status colors setting draws them (data-graffiti-status)">
          <Group gap="lg" data-graffiti-status="safe">
            <Dotted words="Operational">
              <StatusDot state="operational" />
            </Dotted>
            <Dotted words="Degraded">
              <StatusDot state="degraded" />
            </Dotted>
            <Dotted words="Outage">
              <StatusDot state="outage" />
            </Dotted>
          </Group>
        </Variant>
        <Variant label="Live">
          <Dotted words="Example incident">
            <StatusDot color="red" pulse />
          </Dotted>
        </Variant>
        <Variant label="Sizes">
          <Group gap="lg">
            {[6, 8, 10, 12].map((size) => (
              <StatusDot key={size} size={size} label={`${size}px`} />
            ))}
          </Group>
        </Variant>
      </Entry>

      <Entry
        name="StatusDotOn"
        from="@graffiti/ui/StatusDot"
        imports={`import { StatusDotOn } from "@graffiti/ui/StatusDot"`}
        purpose="The same dot notched into the bottom-right corner of an avatar, with a gap cut around it, sized from the avatar. On a large avatar, a tip names what it means and puts it in the tab order."
        props={[
          ["avatar", "the avatar’s size in pixels, which sizes and places the dot"],
          ["hidden", "drops the dot without remounting the avatar"],
          [
            "tip",
            "what the dot means, on hover and focus: only on avatars big enough to point at, and never inside a link",
          ],
        ]}
      >
        <Variant label="Small avatar">
          <StatusDotOn color="teal" avatar={28}>
            <Avatar name="Namey McFakerson" color="initials" size={28} />
          </StatusDotOn>
        </Variant>
        <Variant label="Large avatar, with a tip">
          <StatusDotOn color="teal" avatar={64} tip="Online">
            <Avatar name="Namey McFakerson" color="initials" size={64} />
          </StatusDotOn>
        </Variant>
        <Variant label="Hidden">
          <StatusDotOn color="teal" avatar={40} hidden>
            <Avatar name="Fakey McFakeface" color="initials" size={40} />
          </StatusDotOn>
        </Variant>
      </Entry>

      <Entry
        name="StatusDots"
        from="@graffiti/ui/StatusDots"
        purpose="The states of several things, one dot each, naming its state on hover. Put the count in words beside it; the dots alone are a glance."
        props={[["items", "color, label, and pulse for each"]]}
      >
        <Variant label="With a summary beside them">
          <Group gap={6} wrap="nowrap">
            <StatusDots
              items={[
                { color: "positive", label: "Operational" },
                { color: "positive", label: "Operational" },
                { color: "yellow", pulse: true, label: "Degraded" },
                { color: "positive", label: "Operational" },
              ]}
            />
            <Text size="xs" c="dimmed">
              1 of 4 regions degraded
            </Text>
          </Group>
        </Variant>
      </Entry>

      <Entry
        name="StatusIcon"
        from="@graffiti/ui/StatusIcon"
        purpose="What something is doing, like an agent asking for approval or running a command, as an icon in a status color. It holds still. The one thing a page is about is live, with Graffiti’s orbit turning around the icon. Presence stays a StatusDot."
        props={[
          [
            "icon",
            "a Phosphor icon for what it’s doing; leave it out for a dot, or while live for the orbit alone",
          ],
          ["color", "yellow, blue, positive, gray, or red"],
          ["size", "28 in a row, 16 in a sidebar entry, 12 in a dense strip"],
          ["live", "turns the orbit; at 12 the orbit is drawn alone"],
          ["weight", "fill when it’s the viewer’s move, bold (hollow) when it’s a teammate’s"],
          ["label", "read out when no words beside it say the same"],
        ]}
        insteadOf="a pulsing StatusDot for a state that has more to say"
      >
        <Variant label="Each color at 28, 16, and 12">
          <AgentStates />
        </Variant>
        <Variant label="Live">
          <Group gap="lg">
            {ICON_SIZES.map((size) => (
              <StatusIcon
                key={size}
                icon={PencilSimpleIcon}
                color="blue"
                size={size}
                live
                label="Editing files"
              />
            ))}
          </Group>
        </Variant>
        <Variant label="Filled and hollow">
          <Group gap="lg">
            <Dotted words="Yours">
              <StatusIcon icon={ShieldWarningIcon} color="asks" weight="fill" />
            </Dotted>
            <Dotted words="A teammate’s">
              <StatusIcon icon={ShieldWarningIcon} color="asks" />
            </Dotted>
          </Group>
        </Variant>
        <Variant label="Beside its words">
          <Dotted words="Retry failed webhooks with backoff">
            <StatusIcon icon={TerminalIcon} color="blue" live label="Running a command" />
          </Dotted>
        </Variant>
      </Entry>

      <Entry
        name="UnreadMark"
        from="@graffiti/ui/UnreadMark"
        purpose="An icon with the bell’s red dot on its corner while something from it is unread. SidebarLink and TabBarLink take it as their mark. Never a number: the count is the bell’s."
      >
        <Variant label="Unread, and all read">
          <Group>
            <UnreadMark isUnread>
              <BellIcon size={20} />
            </UnreadMark>
            <UnreadMark isUnread={false}>
              <BellIcon size={20} />
            </UnreadMark>
          </Group>
        </Variant>
      </Entry>

      <Entry
        name="ToolUnreadMark"
        from="apps/design/src/app/client/ToolUnreadMark.tsx"
        imports={`import { ToolUnreadMark } from "../../app/client/ToolUnreadMark.tsx"`}
        purpose="A tool’s icon with the bell’s red dot while something from that tool is unread, in the sidebar, the tab bar, and its tile. Never a number: the count is the bell’s."
        props={[["href", "the tool’s address, which picks its notification source"]]}
      >
        <Variant label="Unread">
          <UnreadTool unread />
        </Variant>
        <Variant label="All read">
          <UnreadTool unread={false} />
        </Variant>
      </Entry>

      <Entry
        name="OfflineNote"
        from="@graffiti/ui/realtime/OfflineNote"
        purpose="Says live updates aren’t arriving: offline, reconnecting after a few seconds, or disconnected with Reload. AppFrame draws it at the bottom of the window from every room and fate’s live stream, so a page never adds one."
        props={[
          ["store", "a connection status store of its own, for a demo; the tab’s by default"],
        ]}
        insteadOf="a banner or toast of a page’s own about its connection"
      >
        <Variant label="Pick a state">
          <ConnectionDemo />
        </Variant>
      </Entry>

      <Entry
        name="Indicator"
        from="@mantine/core"
        purpose="A dot pinned to a corner of what it wraps. StatusDot, StatusDotOn, ToolUnreadMark, and the bell are built on it; reach for those first. The theme keeps the dot a perfect circle."
        props={[
          ["size, offset", "7 and 1 for a tool’s dot"],
          ["color", "red for unread"],
          ["disabled", "hides the dot and keeps the wrapper"],
          ["processing", "a ripple, for something live"],
          ["inline", "around an icon or avatar"],
        ]}
      >
        <Variant label="On an icon button">
          <Indicator inline size={8} offset={4} color="red" zIndex={1}>
            <ActionIcon variant="subtle" color="gray" aria-label="Notifications">
              <BellIcon size={18} />
            </ActionIcon>
          </Indicator>
        </Variant>
        <Variant label="Processing">
          <Indicator inline size={10} offset={4} color="teal" processing zIndex={1}>
            <Avatar name="Namey McFakerson" color="initials" size={32} />
          </Indicator>
        </Variant>
        <Variant label="Disabled">
          <Indicator inline size={8} offset={4} color="red" disabled zIndex={1}>
            <ActionIcon variant="subtle" color="gray" aria-label="Notifications">
              <BellIcon size={18} />
            </ActionIcon>
          </Indicator>
        </Variant>
      </Entry>
    </Stack>
  );
}
