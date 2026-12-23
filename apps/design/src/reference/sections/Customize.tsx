import { useArrangement } from "@graffiti/client/arrange/useArrangement.ts";
import { defineArrangement, storedAsSaved } from "@graffiti/shared/arrange/arrangement.ts";
import type { ArrangedSlots } from "@graffiti/shared/arrange/arrangement.ts";
import { Sidebar, SidebarButton, sidebarItemClasses } from "@graffiti/shell/Sidebar.tsx";
import { SidebarAddButton } from "@graffiti/shell/SidebarEntry.tsx";
import { SidebarPinned } from "@graffiti/shell/SidebarPinned.tsx";
import { SidebarRecent } from "@graffiti/shell/SidebarRecent.tsx";
import { useEditMode } from "@graffiti/ui/editMode";
import { EditModeBar } from "@graffiti/ui/EditModeBar";
import { Box, Button, Menu, NavLink, Stack, Switch } from "@mantine/core";
import {
  ChatsCircleIcon,
  PlusIcon,
  SlidersHorizontalIcon,
  SquaresFourIcon,
} from "@phosphor-icons/react";
import { useState } from "react";
import { z } from "zod";

import { FINISH_CUSTOMIZING, FINISH_CUSTOMIZING_HOME } from "../../app/client/shortcuts.ts";
import { Demo, SectionHeader } from "../Reference.tsx";

const THREADS = [
  "Speed up the parser",
  "Cache the dev server’s module graph",
  "Port the resolver",
  "Bump rolldown in vitest",
  "Prepare the 7.1 release",
];

const demoSidebar = defineArrangement({
  slots: ["pinned"],
  entry: z.string(),
  key: (thread: string) => thread,
  limit: 20,
  stored: storedAsSaved<string, "pinned", never>(),
});
const DEMO_DEFAULTS: ArrangedSlots<string, "pinned"> = { pinned: THREADS.slice(0, 2) };

/** The thread the demo hides, as an admin hiding a tool would: kept in its place, not drawn. */
const HIDDEN_THREAD = "Cache the dev server’s module graph";
const demoSidebarHiding = defineArrangement({
  ...demoSidebar.spec,
  hidden: (thread: string) => thread === HIDDEN_THREAD,
});

const describeThread = (thread: string) => ({
  label: thread,
  link: (
    <NavLink
      href="#customize"
      draggable={false}
      className={sidebarItemClasses.item}
      leftSection={<ChatsCircleIcon size={18} />}
      label={thread}
    />
  ),
});

function DemoSidebar() {
  const customizing = useEditMode({ exit: FINISH_CUSTOMIZING });
  const [hiding, setHiding] = useState(false);
  const [saved, setSaved] = useState<unknown>(null);
  const arrangement = hiding ? demoSidebarHiding : demoSidebar;
  const sidebar = useArrangement(arrangement, {
    id: "demo-sidebar",
    stored: saved,
    defaults: DEMO_DEFAULTS,
    save: async (next) => {
      setSaved(next);
      return null;
    },
  });
  const unpinned = THREADS.filter(
    (thread) => !sidebar.shown.pinned.includes(thread) && !(hiding && thread === HIDDEN_THREAD),
  );
  return (
    <Stack gap="sm" align="flex-start">
      <Box
        h={460}
        w={262}
        style={{
          display: "flex",
          overflow: "hidden",
          border: "1px solid var(--mantine-color-default-border)",
          borderRadius: "var(--mantine-radius-md)",
          "--graffiti-rail-expanded": "260px",
        }}
      >
        <Sidebar
          expanded
          aria-label="Demo sidebar"
          style={{ display: "flex" }}
          top={
            <EditModeBar
              mode={customizing}
              title="Customize sidebar"
              hint="Drag to reorder"
              stacked
              defaults={{ customized: sidebar.customized, reset: sidebar.reset }}
            />
          }
          bottom={
            customizing.active ? undefined : (
              <SidebarButton
                name="Customize"
                icon={SlidersHorizontalIcon}
                expanded
                onClick={() => customizing.start()}
              />
            )
          }
        >
          <SidebarPinned
            arrangement={arrangement}
            state={sidebar}
            slot="pinned"
            label="Pinned threads"
            expanded
            customizing={customizing.active}
            empty="Pin threads from Recent."
            add={
              <Menu position="right-start" offset={10} width={240}>
                <Menu.Target>
                  <SidebarAddButton>Add a pin…</SidebarAddButton>
                </Menu.Target>
                <Menu.Dropdown>
                  {unpinned.map((thread) => (
                    <Menu.Item
                      key={thread}
                      leftSection={<ChatsCircleIcon size={14} />}
                      onClick={() =>
                        sidebar.arrange((slots) =>
                          arrangement.insert(slots, thread, {
                            slot: "pinned",
                            folder: null,
                            index: slots.pinned.length,
                          }),
                        )
                      }
                    >
                      {thread}
                    </Menu.Item>
                  ))}
                </Menu.Dropdown>
              </Menu>
            }
            describe={describeThread}
          />
          <SidebarRecent
            arrangement={arrangement}
            state={sidebar}
            slot="pinned"
            entries={THREADS.toReversed()}
            limit={3}
            expanded
            customizing={customizing.active}
            describe={describeThread}
          />
        </Sidebar>
      </Box>
      <Switch
        size="sm"
        checked={hiding}
        onChange={(event) => setHiding(event.currentTarget.checked)}
        label="Hide “Cache the dev server’s module graph”, as an admin hiding a tool would"
        description="Still pinned and saved in its place while you rearrange, and back where it was when shown again."
      />
    </Stack>
  );
}

function DemoDock() {
  const customizing = useEditMode({ exit: FINISH_CUSTOMIZING_HOME });
  return (
    <EditModeBar
      mode={customizing}
      title="Customize homepage"
      hint="Drag panels to reorder. Changes save automatically."
      defaults={{ customized: true, reset: () => {} }}
      idle={
        <Button
          size="sm"
          variant="subtle"
          color="gray"
          leftSection={<SlidersHorizontalIcon size={16} />}
          onClick={() => customizing.start()}
        >
          Customize homepage
        </Button>
      }
    >
      <Button size="sm" variant="default" leftSection={<SquaresFourIcon size={14} />}>
        Start from a preset
      </Button>
      <Button size="sm" variant="default" leftSection={<PlusIcon size={14} />}>
        Add panel
      </Button>
    </EditModeBar>
  );
}

export function Customize() {
  return (
    <Stack gap="xl">
      <SectionHeader
        title="Customize"
        description="Arranging pins and panels in an edit mode, the same in every app: Esc means Done."
      />
      <Demo title="EditModeBar">
        <DemoDock />
      </Demo>
      <Demo title="SidebarPinned and SidebarRecent">
        <DemoSidebar />
      </Demo>
    </Stack>
  );
}
