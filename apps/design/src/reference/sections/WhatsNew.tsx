import { readWhatsNewEntries, whatsNewDayStart } from "@graffiti/shared/whats-new/entries.ts";
import type { WhatsNewEntry } from "@graffiti/shared/whats-new/entries.ts";
import { WhatsNewDot } from "@graffiti/shell/whats-new/WhatsNewDot.tsx";
import { WhatsNewList } from "@graffiti/shell/whats-new/WhatsNewList.tsx";
import { WhatsNewMenuItem } from "@graffiti/shell/whats-new/WhatsNewMenuItem.tsx";
import type { WhatsNewLook } from "@graffiti/shell/whats-new/WhatsNewRow.tsx";
import { WhatsNewRow } from "@graffiti/shell/whats-new/WhatsNewRow.tsx";
import { WhatsNewSection } from "@graffiti/shell/whats-new/WhatsNewSection.tsx";
import { Badge } from "@graffiti/ui/Badge";
import { Button, Group, Menu, Paper, Stack } from "@mantine/core";
import {
  AppWindowIcon,
  KeyboardIcon,
  LaptopIcon,
  QuestionIcon,
  SparkleIcon,
} from "@phosphor-icons/react";

import { PersonAvatar } from "../../app/client/identity/PersonAvatar.tsx";
import { Entry, SectionHeader, Variant } from "../Reference.tsx";

/** Three made-up entries, written as an app's `whats-new/` files are. */
const DEMO_ENTRIES: ReadonlyArray<WhatsNewEntry> = readWhatsNewEntries({
  "whats-new/2026-12-17-keyboard-shortcuts.md": `---
title: Every shortcut in one place
tool: help
link: /help/keyboard-shortcuts
---

Press **?** to see every keyboard shortcut, grouped by where it works.`,
  "whats-new/2026-12-10-apps.md": `---
title: Other apps in the sidebar
tool: apps
---

The sidebar lists the other apps.`,
  "whats-new/2026-11-28-whats-new.md": `---
title: What’s new
---

Help opens with the newest changes, and a blue dot on your avatar says when there’s one you haven’t seen.`,
});

/** Each entry's mark, as an app's own look gives it from the entry's tool. */
const DEMO_LOOK: WhatsNewLook = (entry) =>
  entry.tool === "help"
    ? { icon: KeyboardIcon, color: "violet" }
    : entry.tool === "apps"
      ? { icon: AppWindowIcon, color: "teal" }
      : { icon: SparkleIcon, color: "blue" };

/** Seen up to December 12, so the newest entry is new and the others aren't. */
const DEMO_SINCE = whatsNewDayStart("2026-12-12");

/** The signed-in person the avatar demos draw. */
const DEMO_VIEWER = { name: "Namey McFakerson", email: null, hasPhoto: false };

/** The demo never stores a seen mark, so its dots stay. */
const keepDots = () => {};

export function WhatsNew() {
  const [newest] = DEMO_ENTRIES;
  return (
    <Stack gap={48}>
      <SectionHeader
        title="What’s new"
        description="What changed in an app, from one Markdown file per change in its whats-new/ folder. Help opens with the newest, and a blue dot on the avatar and in the account menu says when there’s one the viewer hasn’t seen. Every app reads the same files and seen marks through @graffiti/shell/whats-new."
      />

      <Entry
        name="WhatsNewSection"
        from="@graffiti/shell/whats-new/WhatsNewSection.tsx"
        purpose="The top of Help’s home: the three newest entries, a dot on each new one, and View all. Showing it marks them seen."
        props={[
          ["entries", "the app’s entries, newest first, from readWhatsNewEntries"],
          ["look", "each entry’s icon and color, from the tool it names"],
          ["since", "the viewer’s whatsNewSince, or null while it loads"],
          ["onSeen", "stores the seen mark, through the app’s viewer.markWhatsNewSeen"],
          ["all", "the full list’s address, or what opens it in Help"],
        ]}
        insteadOf="a release notes link, or a changelog page no one opens"
      >
        <Variant label="In Help, with one new">
          <Paper withBorder radius="md" p="md" maw={420}>
            <WhatsNewSection
              entries={DEMO_ENTRIES}
              look={DEMO_LOOK}
              since={DEMO_SINCE}
              onSeen={keepDots}
              all={keepDots}
            />
          </Paper>
        </Variant>
      </Entry>

      <Entry
        name="WhatsNewList"
        from="@graffiti/shell/whats-new/WhatsNewList.tsx"
        purpose="Every entry, newest first: Help’s What’s new topic and an app’s What’s new page."
        props={[
          ["entries, look, since, onSeen", "as WhatsNewSection takes them"],
          ["beside", "given an entry, what follows its title: badges for what runs a release"],
          ["card", "false inside a panel that’s already a card"],
        ]}
      >
        <Variant label="On a page">
          <WhatsNewList
            entries={DEMO_ENTRIES}
            look={DEMO_LOOK}
            since={DEMO_SINCE}
            onSeen={keepDots}
          />
        </Variant>
        <Variant label="Before the first entry">
          <WhatsNewList entries={[]} look={DEMO_LOOK} since={DEMO_SINCE} onSeen={keepDots} />
        </Variant>
      </Entry>

      <Entry
        name="WhatsNewRow"
        from="@graffiti/shell/whats-new/WhatsNewRow.tsx"
        purpose="One entry: its tool’s mark, the title (a link when the entry has one), the Markdown body, the day it shipped, and a dot while it’s new. A host release adds its version."
        props={[
          ["entry", "a WhatsNewEntry"],
          ["look", "the entry’s icon and color"],
          ["isNew", "draws the blue dot"],
          ["beside", "after the title and version: badges for what runs the release"],
        ]}
      >
        <Variant label="New">
          {newest && <WhatsNewRow entry={newest} look={DEMO_LOOK} isNew />}
        </Variant>
        <Variant label="With a version, and the computer that runs it">
          <WhatsNewRow
            entry={{
              id: "host-0.4.1",
              date: "2026-12-16",
              at: whatsNewDayStart("2026-12-16"),
              title: "Host update",
              body: "Threads start faster after the Mac wakes from sleep.",
              version: "0.4.1",
            }}
            look={() => ({ icon: LaptopIcon, color: "teal" })}
            isNew={false}
            beside={
              <Badge size="xs" variant="outline" icon={<LaptopIcon size={11} />}>
                MacBook Pro
              </Badge>
            }
          />
        </Variant>
      </Entry>

      <Entry
        name="WhatsNewDot"
        from="@graffiti/shell/whats-new/WhatsNewDot.tsx"
        purpose="A blue dot on the avatar’s corner while something is new. Blue, not the bell’s red, since nothing waits on the viewer. The avatar stays mounted as the dot comes and goes."
        props={[
          ["hasNew", "whether to draw the dot"],
          ["avatar", "the avatar’s size in pixels"],
        ]}
      >
        <Variant label="Something new">
          <WhatsNewDot hasNew avatar={28}>
            <PersonAvatar person={DEMO_VIEWER} size={28} presence={false} />
          </WhatsNewDot>
        </Variant>
        <Variant label="All seen">
          <WhatsNewDot hasNew={false} avatar={28}>
            <PersonAvatar person={DEMO_VIEWER} size={28} presence={false} />
          </WhatsNewDot>
        </Variant>
      </Entry>

      <Entry
        name="WhatsNewMenuItem"
        from="@graffiti/shell/whats-new/WhatsNewMenuItem.tsx"
        purpose="The account menu’s What’s new, just above Help, with the same blue dot while something is new."
        props={[
          ["hasNew", "whether to draw the dot"],
          ["open", "the list’s address, or what opens it in Help"],
        ]}
      >
        <Variant label="In the account menu">
          <Group>
            <Menu position="bottom-start" width={220} shadow="md">
              <Menu.Target>
                <Button variant="default" size="xs">
                  Open the menu
                </Button>
              </Menu.Target>
              <Menu.Dropdown>
                <WhatsNewMenuItem hasNew open={keepDots} />
                <Menu.Item leftSection={<QuestionIcon size={15} />}>Help</Menu.Item>
              </Menu.Dropdown>
            </Menu>
          </Group>
        </Variant>
      </Entry>
    </Stack>
  );
}
