import type { Action } from "@graffiti/ui/actions";
import { ContextMenu } from "@graffiti/ui/ContextMenu";
import { ListRow } from "@graffiti/ui/ListRow";
import { Mark } from "@graffiti/ui/Mark";
import { NativeMenu } from "@graffiti/ui/NativeMenu";
import { openInLabel } from "@graffiti/ui/OpenInButton";
import { RowList } from "@graffiti/ui/RowList";
import { RowSummary } from "@graffiti/ui/RowSummary";
import { Tile } from "@graffiti/ui/Tile";
import { Tiles } from "@graffiti/ui/Tiles";
import { Stack, Text } from "@mantine/core";
import {
  ArchiveIcon,
  ArrowBendUpLeftIcon,
  ArrowDownIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  ArrowUpIcon,
  ArrowsDownUpIcon,
  CheckCircleIcon,
  CircleDashedIcon,
  CircleHalfIcon,
  CopyIcon,
  EnvelopeOpenIcon,
  EnvelopeSimpleIcon,
  EyeIcon,
  HashIcon,
  KanbanIcon,
  LinkSimpleIcon,
  MarkdownLogoIcon,
  PushPinSlashIcon,
  SlidersHorizontalIcon,
  SquaresFourIcon,
  TrashIcon,
  UserIcon,
} from "@phosphor-icons/react";
import { useState } from "react";

import { HomeSection } from "../../app/client/home/HomeSection.tsx";
import { Entry, SectionHeader, Variant } from "../Reference.tsx";

import classes from "../playground.module.css";

const noop = () => undefined;

const STATUSES = [
  { label: "To do", icon: CircleDashedIcon },
  { label: "In progress", icon: CircleHalfIcon },
  { label: "In review", icon: EyeIcon },
  { label: "Done", icon: CheckCircleIcon },
] as const;

export function ContextMenus() {
  return (
    <Stack gap={48}>
      <SectionHeader
        title="Context menus"
        description="Anything a person acts on gets a right-click menu, and its ⋯ button opens the same one, drawn from one list of actions."
      />

      <Entry
        name="Actions"
        from="packages/ui/src/actions.ts"
        purpose="A surface declares what can be done to it once, as data, and passes the list to ContextMenu and ActionsButton (ListRow takes actions and draws both). The menu orders it, never the page: the main action, ways to open it, ways to copy it, everything else, then anything that can’t be undone, last, in red, behind a ConfirmModal. Every item has a 14px icon, ends in “…” when it asks something first, and shows a shortcut only when the key works there (Keyboard has a menu whose keys work). A link adds Open in new tab and Copy link to its groups. An item that can’t be used, or that the viewer isn’t allowed, is left out, never disabled."
      >
        <Variant label="right-click a row, or hover it and press ⋯">
          <RowList>
            <ListRow
              href="#inbox-example"
              mark={
                <Mark color="indigo" label="Jira">
                  <KanbanIcon size={16} />
                </Mark>
              }
              title="EXAMPLE-4140 Alert on purge latency"
              summary="Priya Shah assigned it to you"
              label="EXAMPLE-4140"
              actions={inboxActions}
            />
            <ExampleTicketRow />
          </RowList>
        </Variant>
      </Entry>

      <Entry
        name="Submenus"
        from="packages/ui/src/actions.ts"
        purpose="Three or more related choices under one verb are a submenu (Status, Move, Copy as); one or two stay inline as items of their own. The current state carries a check. → opens it and ← closes it, Esc closes one level at a time, and hovering waits 100ms with a safe path, so sweeping down the menu doesn’t flash it open. On a phone the submenu replaces the menu under a back row. One level only."
      >
        <Variant label="the ticket row’s Status and Copy as">
          <RowList>
            <ExampleTicketRow />
          </RowList>
        </Variant>
      </Entry>

      <Entry
        name="ContextMenu"
        from="@graffiti/ui/ContextMenu"
        purpose="A right-click menu for what it wraps. Menus nest: the innermost opens with its own actions, then each enclosing menu’s under its label. Every homepage panel has one, so a new panel gets it for free. The browser’s own menu stays in text fields, over selected text, with Shift held, and inside a NativeMenu."
      >
        <Variant label="right-click the tile, then the panel around it">
          <ContextMenu label="Example panel" actions={panelActions}>
            <HomeSection id="playground-menu" title="Example panel">
              <Tiles columns={3}>
                <ContextMenu actions={tileActions} href="/ui">
                  <Tile
                    href="/ui"
                    mark={<Mark color="violet" icon={SquaresFourIcon} />}
                    name="Example tool"
                  />
                </ContextMenu>
              </Tiles>
            </HomeSection>
          </ContextMenu>
        </Variant>
      </Entry>

      <Entry
        name="NativeMenu"
        from="@graffiti/ui/NativeMenu"
        purpose="Where the browser’s own menu must win over any ContextMenu around it: a terminal, an embedded browser that forwards right-clicks to its page. An element that can’t be wrapped can carry data-native-menu itself."
      >
        <Variant label="right-click inside the dashed box">
          <ContextMenu label="Example panel" actions={panelActions}>
            <div className={classes.nativeMenuDemo}>
              <NativeMenu>
                <Text size="sm" c="dimmed" className={classes.nativeMenuBox}>
                  A terminal or browser pane: the browser’s menu opens here.
                </Text>
              </NativeMenu>
            </div>
          </ContextMenu>
        </Variant>
      </Entry>
    </Stack>
  );
}

/** A ticket row whose Status submenu marks the status it's set to. */
function ExampleTicketRow() {
  const [status, setStatus] = useState("In progress");
  const actions = (): ReadonlyArray<Action> => [
    { label: "Open", icon: KanbanIcon, group: "primary", onSelect: noop },
    { label: openInLabel("Jira"), icon: KanbanIcon, group: "open", href: "#", newTab: true },
    {
      label: "Copy as",
      icon: CopyIcon,
      group: "copy",
      choices: [
        { label: "Link", icon: LinkSimpleIcon, onSelect: noop },
        { label: "Markdown link", icon: MarkdownLogoIcon, onSelect: noop },
        { label: "Issue key", icon: HashIcon, onSelect: noop },
      ],
    },
    { label: "Assign to me", icon: UserIcon, group: "other", onSelect: noop },
    {
      label: "Status",
      icon: CircleHalfIcon,
      group: "other",
      choices: STATUSES.map((choice) => ({
        ...choice,
        current: choice.label === status,
        onSelect: () => setStatus(choice.label),
      })),
    },
    { label: "Watch", icon: EyeIcon, group: "other", onSelect: noop },
  ];
  const current = STATUSES.find((choice) => choice.label === status) ?? STATUSES[0];
  return (
    <ListRow
      href="#ticket-example"
      mark={
        <Mark color="blue" label="Ticket">
          <current.icon size={16} />
        </Mark>
      }
      title="Purge queue drains slowly"
      summary={<RowSummary id="EXAMPLE-3920" text={status} />}
      label="EXAMPLE-3920"
      actions={actions}
    />
  );
}

function inboxActions(): ReadonlyArray<Action> {
  return [
    { label: "Open", icon: EnvelopeOpenIcon, group: "primary", onSelect: noop },
    {
      label: "Reply",
      icon: ArrowBendUpLeftIcon,
      group: "primary",
      onSelect: noop,
    },
    { label: openInLabel("Jira"), icon: KanbanIcon, group: "open", href: "#", newTab: true },
    { label: "Copy issue key", icon: CopyIcon, group: "copy", copy: "EXAMPLE-4140" },
    {
      label: "Mark unread",
      icon: EnvelopeSimpleIcon,
      group: "other",
      onSelect: noop,
    },
    { label: "Archive", icon: ArchiveIcon, group: "other", onSelect: noop },
  ];
}

function tileActions(): ReadonlyArray<Action> {
  return [{ label: "Unpin from sidebar", icon: PushPinSlashIcon, group: "other", onSelect: noop }];
}

function panelActions(): ReadonlyArray<Action> {
  return [
    {
      label: "Move",
      icon: ArrowsDownUpIcon,
      group: "other",
      choices: [
        { label: "Up", icon: ArrowUpIcon, onSelect: noop },
        { label: "Down", icon: ArrowDownIcon, onSelect: noop },
        { label: "To the left column", icon: ArrowLeftIcon, onSelect: noop },
        { label: "To the right column", icon: ArrowRightIcon, onSelect: noop },
      ],
    },
    { label: "Customize homepage", icon: SlidersHorizontalIcon, group: "other", onSelect: noop },
    {
      label: "Remove from homepage",
      icon: TrashIcon,
      group: "destructive",
      confirm: {
        title: "Remove Example panel from your homepage?",
        body: "You can add it back from Customize homepage.",
        action: "Remove",
        loadingLabel: "Removing…",
        onConfirm: async () => null,
      },
    },
  ];
}
