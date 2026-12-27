import { OPEN_HELP } from "@graffiti/shell/help/index.ts";
import { Sidebar, SidebarLink } from "@graffiti/shell/Sidebar.tsx";
import { shortcutAction } from "@graffiti/ui/actions";
import type { Action } from "@graffiti/ui/actions";
import { KeyCaps } from "@graffiti/ui/KeyCaps";
import { ListRow } from "@graffiti/ui/ListRow";
import { Mark } from "@graffiti/ui/Mark";
import { PageActionButton } from "@graffiti/ui/PageActionButton";
import { RowList } from "@graffiti/ui/RowList";
import { ShortcutHint } from "@graffiti/ui/ShortcutHint";
import { ShortcutKeys } from "@graffiti/ui/ShortcutKeys";
import { ShortcutList } from "@graffiti/ui/ShortcutList";
import { ShortcutPress } from "@graffiti/ui/ShortcutPress";
import { defineShortcut, defineShortcutGroup, useShortcut } from "@graffiti/ui/shortcuts";
import type { Shortcut } from "@graffiti/ui/shortcuts";
import { ShortcutTooltip } from "@graffiti/ui/ShortcutTooltip";
import { SingleKeyShortcutsSwitch } from "@graffiti/ui/SingleKeyShortcutsSwitch";
import { ActionIcon, Box, Button, Group, Stack, Text } from "@mantine/core";
import {
  ArchiveIcon,
  ArrowRightIcon,
  EnvelopeSimpleIcon,
  HouseIcon,
  KanbanIcon,
  KeyboardIcon,
  PlusIcon,
  TrayIcon,
} from "@phosphor-icons/react";
import { useState } from "react";

import {
  GO_HOME,
  GO_INBOX,
  SEARCH,
  SEARCH_TAP,
  TOGGLE_CONTENTS,
} from "../../app/client/shortcuts.ts";
import { Entry, SectionHeader, Variant } from "../Reference.tsx";

/** This page’s own shortcuts, bound while it’s open, so every demo’s keys work. */
const ON_THIS_PAGE = defineShortcutGroup({
  id: "ui-keyboard",
  label: "On this page",
  icon: KeyboardIcon,
  color: "orange",
  where: "place",
});

const DEMO_NEXT = defineShortcut({
  id: "ui-keyboard.next",
  keys: ["J", "↓"],
  does: "Next ticket",
  group: ON_THIS_PAGE,
});

const DEMO_ARCHIVE = defineShortcut({
  id: "ui-keyboard.archive",
  keys: "E",
  does: "Archive",
  icon: ArchiveIcon,
  group: ON_THIS_PAGE,
});

const DEMO_UNREAD = defineShortcut({
  id: "ui-keyboard.unread",
  keys: "U",
  does: "Mark read or unread",
  icon: EnvelopeSimpleIcon,
  group: ON_THIS_PAGE,
});

const DEMO_SNOOZE = defineShortcut({
  id: "demo.snooze",
  keys: "X",
  does: "Snooze",
  group: ON_THIS_PAGE,
});

const DEMO_ADD = defineShortcut({
  id: "demo.add",
  keys: "N",
  does: "Add another",
  group: ON_THIS_PAGE,
});

const DEMO_LIST: ReadonlyArray<Shortcut> = [
  DEMO_NEXT,
  DEMO_ARCHIVE,
  DEMO_UNREAD,
  SEARCH,
  OPEN_HELP,
  TOGGLE_CONTENTS,
];

const TICKETS = ["EXAMPLE-3920 Rotate the staging keys", "EXAMPLE-3921 Retire the old dashboard"];

const noop = () => undefined;

function toggle(set: ReadonlySet<number>, index: number): ReadonlySet<number> {
  const next = new Set(set);
  if (!next.delete(index)) {
    next.add(index);
  }
  return next;
}

export function Keyboard() {
  const [selected, setSelected] = useState(0);
  const [archived, setArchived] = useState<ReadonlySet<number>>(() => new Set());
  const [unread, setUnread] = useState<ReadonlySet<number>>(() => new Set([1]));
  const [singleKey, setSingleKey] = useState(true);
  const [snoozes, setSnoozes] = useState(0);
  const [added, setAdded] = useState(0);
  const archive = () => setArchived((current) => toggle(current, selected));
  const markUnread = () => setUnread((current) => toggle(current, selected));
  useShortcut(DEMO_NEXT, () => setSelected((index) => (index + 1) % TICKETS.length), {
    repeat: true,
  });
  useShortcut(DEMO_ARCHIVE, archive);
  useShortcut(DEMO_UNREAD, markUnread);
  useShortcut(GO_HOME, noop);
  useShortcut(GO_INBOX, noop);

  const actionsFor = (index: number) => (): ReadonlyArray<Action> => {
    const open = index === selected;
    return [
      { label: "Open", icon: ArrowRightIcon, group: "primary", onSelect: noop },
      shortcutAction(DEMO_UNREAD, () => setUnread((current) => toggle(current, index)), {
        label: unread.has(index) ? "Mark read" : "Mark unread",
        hint: open,
      }),
      shortcutAction(DEMO_ARCHIVE, () => setArchived((current) => toggle(current, index)), {
        label: archived.has(index) ? "Move to Inbox" : "Archive",
        hint: open,
      }),
    ];
  };

  return (
    <Stack gap={48}>
      <SectionHeader
        title="Keyboard"
        description="Every key an app answers is declared once with defineShortcut and bound with useShortcut where it works. Hints, tooltips, menu items, aria-keyshortcuts, and Help’s list all read that declaration, so none of them names a key that does nothing. This page binds J, E, U, X, and G then H or I, so try them."
      />

      <Entry
        name="KeyCaps"
        from="@graffiti/ui/KeyCaps"
        purpose="Keys pressed together, each on its own cap, sized to the words around them: keys named in a sentence or a drawing, like Tab to use the suggestion. mod is ⌘ on a Mac and Ctrl elsewhere. For a declared shortcut, use ShortcutKeys or ShortcutHint, which follow the person’s keymap and hide when the key doesn’t work."
        props={[
          ["keys", "in order, like mod and K"],
          ["label", "read aloud instead of the keys"],
          ["size", "lg, half again as large, for the few keys to learn first"],
        ]}
        insteadOf="a kbd of your own, or keys written as text"
      >
        <Variant label="named keys">
          <Group gap="sm">
            <KeyCaps keys={["mod", "Shift", "Z"]} />
            <KeyCaps keys={["Enter"]} />
          </Group>
        </Variant>
        <Variant label="in a sentence">
          <Text size="sm">
            <KeyCaps keys={["Tab"]} /> to use the suggestion
          </Text>
        </Variant>
        <Variant label="size lg">
          <Group gap="lg">
            <KeyCaps keys={["mod", "K"]} size="lg" />
            <KeyCaps keys={["?"]} size="lg" />
          </Group>
        </Variant>
      </Entry>

      <Entry
        name="ShortcutKeys"
        from="@graffiti/ui/ShortcutKeys"
        purpose="A shortcut’s keys through the person’s keymap: each way to press it joined by “or”, a sequence by an arrow. Draws nothing once it’s turned off. Lists use it; a control’s hint is ShortcutHint."
        props={[
          ["shortcut", "the declaration"],
          ["first", "only the first way to press it"],
        ]}
      >
        <Variant label="two ways">
          <ShortcutKeys shortcut={SEARCH} />
        </Variant>
        <Variant label="a sequence">
          <ShortcutKeys shortcut={GO_INBOX} />
        </Variant>
        <Variant label="tapped twice">
          <ShortcutKeys shortcut={SEARCH_TAP} />
        </Variant>
      </Entry>

      <Entry
        name="ShortcutHint"
        from="@graffiti/ui/ShortcutHint"
        purpose="The quiet keys at the end of a button, menu item, or row. Shows only while the shortcut is bound on the page and the device has a keyboard, so phones show none. Spread useShortcutProps onto the control for its aria-keyshortcuts."
      >
        <Variant label="on a button">
          <Button
            variant="default"
            rightSection={<ShortcutHint shortcut={DEMO_ARCHIVE} />}
            onClick={archive}
          >
            Archive
          </Button>
        </Variant>
        <Variant label="not bound here: draws nothing">
          <Button variant="default" rightSection={<ShortcutHint shortcut={TOGGLE_CONTENTS} />}>
            Hide contents
          </Button>
        </Variant>
      </Entry>

      <Entry
        name="ShortcutTooltip"
        from="@graffiti/ui/ShortcutTooltip"
        purpose="A control’s tip with its keys after the label. It wraps the control, so the tip and the key can’t disagree; the label defaults to the shortcut’s own, and null leaves only the keys, for a control with its name on it. While ? is held, every one on the page shows its keys alone, and after the first key of a sequence, the key left to press. A tip shown that way keeps its keys as it fades out, and goes back to its label if its control is still hovered or focused."
        insteadOf="a Tooltip with KeyCaps in its label"
      >
        <Variant label="hover or focus">
          <ShortcutTooltip shortcut={DEMO_UNREAD} label="Mark unread">
            <ActionIcon variant="subtle" color="gray" aria-label="Mark unread" onClick={markUnread}>
              <EnvelopeSimpleIcon size={18} />
            </ActionIcon>
          </ShortcutTooltip>
        </Variant>
        <Variant label="only the keys">
          <ShortcutTooltip shortcut={DEMO_ARCHIVE} label={null}>
            <Button variant="default" onClick={archive}>
              Archive
            </Button>
          </ShortcutTooltip>
        </Variant>
        <Variant label="press G then I, and again while hovering">
          <ShortcutTooltip shortcut={GO_INBOX} label="Inbox">
            <ActionIcon variant="subtle" color="gray" aria-label="Inbox">
              <TrayIcon size={18} />
            </ActionIcon>
          </ShortcutTooltip>
        </Variant>
      </Entry>

      <Entry
        name="useNextKey"
        from="@graffiti/ui/shortcuts"
        purpose="The key left to press once a sequence has started, so its control can show it. SidebarLink puts it at the end of its row, and beside the icon on the rail. It goes after the next key, or after three seconds."
      >
        <Variant label="press G: the open sidebar">
          <DemoGoToSidebar expanded />
        </Variant>
        <Variant label="press G: the rail">
          <DemoGoToSidebar expanded={false} />
        </Variant>
      </Entry>

      <Entry
        name="ShortcutPress"
        from="@graffiti/ui/ShortcutPress"
        purpose="A control its shortcut clicks: it binds the key, puts it in the tip, and sets aria-keyshortcuts. Goes around a button, or the Menu.Target or Popover.Target around one, so the key opens the menu."
        insteadOf="useShortcut, useShortcutProps, and ShortcutTooltip on one button"
      >
        <Variant label="press X, or hover">
          <ShortcutPress shortcut={DEMO_SNOOZE}>
            <Button variant="default" onClick={() => setSnoozes(snoozes + 1)}>
              {`Snoozed ${snoozes} times`}
            </Button>
          </ShortcutPress>
        </Variant>
      </Entry>

      <Entry
        name="PageActionButton"
        from="@graffiti/ui/PageActionButton"
        purpose="What a page is mostly for, like adding to its list, by a click or a key that its tip shows. On a phone it’s only its icon, and the key still works."
      >
        <Variant label="press N, or hover to see just the key">
          <PageActionButton
            shortcut={DEMO_ADD}
            icon={PlusIcon}
            label={`Add (${added})`}
            onClick={() => setAdded(added + 1)}
          />
        </Variant>
      </Entry>

      <Entry
        name="shortcutAction"
        from="@graffiti/ui/actions"
        purpose="A menu item made from a shortcut: its label, icon, and keys come from the declaration. Pass hint only for the row the keys act on (the open or selected one), so another row’s menu shows no keys."
        wide
      >
        <Variant label="J moves the selection; right-click a row, then press E or U">
          <RowList bordered>
            {TICKETS.map((ticket, index) => (
              <ListRow
                key={ticket}
                selected={index === selected}
                unread={unread.has(index)}
                dim={archived.has(index)}
                mark={<Mark color="blue" icon={KanbanIcon} />}
                title={ticket}
                summary={archived.has(index) ? "Archived" : "In progress"}
                onClick={() => setSelected(index)}
                actions={actionsFor(index)}
              />
            ))}
          </RowList>
        </Variant>
      </Entry>

      <Entry
        name="ShortcutList"
        from="@graffiti/ui/ShortcutList"
        purpose="What the ? pane and Help draw from an app’s declarations: places with a shortcut bound now first, marked Works now, then Anywhere, then a row per other place that opens to its keys. With no keyboard, keys sit under each line and a note says they need one."
      >
        <Variant label="this page’s shortcuts with three of Graffiti’s">
          <ShortcutList shortcuts={DEMO_LIST} />
        </Variant>
      </Entry>

      <Entry
        name="SingleKeyShortcutsSwitch"
        from="@graffiti/ui/SingleKeyShortcutsSwitch"
        purpose="Turns single-letter shortcuts off, as WCAG 2.1.4 asks: voice control can type a letter from a spoken word. The app saves the choice to the account and passes it to useShortcutKeymap; Graffiti’s is in Help’s Keyboard shortcuts. This one isn’t saved."
      >
        <Variant label="under a ShortcutList">
          <SingleKeyShortcutsSwitch shortcuts={DEMO_LIST} on={singleKey} onChange={setSingleKey} />
        </Variant>
      </Entry>
    </Stack>
  );
}

/** Two places in a sidebar. The keys do nothing here but show. */
function DemoGoToSidebar({ expanded }: { expanded: boolean }) {
  return (
    <Box display="flex" h={100}>
      <Sidebar expanded={expanded} aria-label="Demo places" style={{ display: "flex" }}>
        <SidebarLink
          href="/"
          name="Home"
          icon={HouseIcon}
          activeMatch="exact"
          shortcut={GO_HOME}
          expanded={expanded}
        />
        <SidebarLink
          href="/tools/inbox"
          name="Inbox"
          icon={TrayIcon}
          shortcut={GO_INBOX}
          expanded={expanded}
        />
      </Sidebar>
    </Box>
  );
}
