import { HelpFeedbackButton } from "@graffiti/shell/feedback/client/index.ts";
import { HelpFoot, HelpSection, HelpShortcutsPreview } from "@graffiti/shell/help/index.ts";
import { FloatingPanel } from "@graffiti/ui/FloatingPanel";
import { FormRow } from "@graffiti/ui/FormRow";
import { ListRow } from "@graffiti/ui/ListRow";
import { Mark } from "@graffiti/ui/Mark";
import { OverlaySection } from "@graffiti/ui/OverlaySection";
import { OverlaySections } from "@graffiti/ui/OverlaySections";
import { Popover } from "@graffiti/ui/Popover";
import { PopoverPanel } from "@graffiti/ui/PopoverPanel";
import { RelativeTime } from "@graffiti/ui/RelativeTime";
import { RowList } from "@graffiti/ui/RowList";
import { defineShortcut, defineShortcutGroup } from "@graffiti/ui/shortcuts";
import {
  ActionIcon,
  Button,
  Paper,
  SegmentedControl,
  Stack,
  Switch,
  Text,
  Textarea,
  Tooltip,
} from "@mantine/core";
import {
  BellIcon,
  ChecksIcon,
  GitMergeIcon,
  KanbanIcon,
  NotePencilIcon,
  PaletteIcon,
  StackIcon,
  TrayIcon,
} from "@phosphor-icons/react";
import { useRef, useState } from "react";

import { GRAFFITI_SHORTCUTS } from "../../app/client/shortcuts.ts";
import { ThemeColorPicker } from "../../app/client/ui/ThemeColorPicker.tsx";
import { Demo, Entry, SectionHeader, Variant } from "../Reference.tsx";

export function Overlays() {
  const [color, setColor] = useState<string | null>(null);
  return (
    <Stack gap="xl">
      <SectionHeader
        title="Overlays"
        description="Floating layers, the only place shadows appear. Dialogs are Dialog, under Forms; hover cards are PersonHoverCard and TeamHoverCard, under People and teams; HelpTip and AuditTip are under Tips."
      />

      <Entry
        name="Popover"
        from="@graffiti/ui/Popover"
        purpose="Every popover: Mantine’s Popover, closed by Esc wherever focus is while it’s on top, with focus put back on what opened it, and its dropdown named by label. The same parts and props as Mantine’s, controlled or not. Lint refuses Mantine’s own."
        props={[
          ["label", "the dropdown’s accessible name"],
          ["opened, onChange", "controlled; leave them out and the target toggles it"],
        ]}
        insteadOf="Mantine’s Popover, whose Esc only works with focus inside it"
      >
        <Variant label="Esc closes it from the button or from inside">
          <Popover label="Pick a color" position="bottom-start">
            <Popover.Target>
              <Button
                variant="default"
                leftSection={<PaletteIcon size={16} {...(color !== null && { color })} />}
              >
                Pick a color
              </Button>
            </Popover.Target>
            <Popover.Dropdown>
              <ThemeColorPicker value={color} onChange={setColor} />
            </Popover.Dropdown>
          </Popover>
        </Variant>
      </Entry>

      <Demo title="Tooltip">
        <Tooltip label="Tooltips use the ink color">
          <Button variant="default">Hover for tooltip</Button>
        </Tooltip>
      </Demo>

      <Entry
        name="PopoverPanel"
        from="@graffiti/ui/PopoverPanel"
        purpose="A dropdown of content rather than actions, like the bell or the status pill: Popover drawn with a Menu’s parts. A title row with an action at its end, the content, and one footer item after a separator, all on the menu’s 12px inset, 340px wide. On a phone it’s a sheet from the bottom with a Dialog’s header. Its rows are a RowList in its menu form. A list of actions is a Menu."
        props={[
          ["target", "the button that opens it"],
          ["title and action", "the name, and a control at its end"],
          ["footer", "label, icon, and href or onClick, with end for a count"],
        ]}
        insteadOf="a Popover.Dropdown with its own header, padding, and footer link"
      >
        <Variant label="Rows and a footer">
          <PopoverPanelDemo />
        </Variant>
      </Entry>

      <Entry
        name="FloatingPanel"
        from="@graffiti/ui/FloatingPanel"
        purpose="A panel that floats at the bottom right over the page without dimming it, so the page stays usable behind it, and fills the screen on a phone: Send feedback, Help, or a tool’s own panel. A header with an icon, the title, any actions, and a close button, a body that scrolls, and an optional footer. Esc closes it wherever focus is, unless a dialog is open over it, and so does a click away; clicking its button again toggles it, and menus opened from it don’t count as away. Focus moves in as it opens and back to the button as it closes. It grows out of the button that opened it and shrinks back the same way every time, and floats on a layered shadow. It shares a Dialog’s header, footer, and edge. 480px wide and as tall as its content; a panel with more to read is md, 560px, and one whose content changes fills the screen’s height."
        props={[
          ["opened, onClose", "whether it shows, and closing it"],
          ["exit", "the app’s Esc shortcut for it, shown on the close button"],
          ["isOverDialogs", "keeps the panel above open drawers and dialogs, as feedback does"],
          ["anchor", "a ref to the button that opens it"],
          [
            "title, icon, description",
            "its name, its icon, and a line under it; leading replaces the icon, like a back button",
          ],
          ["actions, closeLabel", "icon buttons before close, and the close button’s tip"],
          ["footer, note, error", "buttons under the body, with a line at their start"],
          ["size", "sm, 480px, or md, 560px, for more to read"],
          ["hidden", "keeps it mounted, with what’s typed, while something else takes the screen"],
          ["fill", "the screen’s height whatever its content, for content that loads or changes"],
          ["closeOnClickAway", "off for a panel read while using the page, like Help"],
        ]}
        insteadOf="a fixed-position Paper with its own close button, Esc handling, and phone layout"
      >
        <Variant label="With a footer">
          <FloatingPanelDemo />
        </Variant>
      </Entry>

      <Entry
        name="HelpPanel"
        from="@graffiti/shell/help/index.ts"
        purpose="Help, a md FloatingPanel that stays open while you use the page, the same in every app: a tap on ? opens it at the app’s shortcuts topic and closes it again, holding ? shows every control’s keys on the page, ?help=<topic> opens it over any page and follows it while it’s open, and a topic has Back to Help and, when the app gives topics pages, Open as a page. The app makes its store once with createHelpStore, passes its topics, and draws each topic’s body and its home. The home is built from HelpSection, HelpShortcutsPreview, and HelpFoot, with Send feedback (HelpFeedbackButton) and Debug details in the foot. Shown here without the panel, which the page’s own Help already holds."
        props={[
          ["store", "createHelpStore’s openHelp, closeHelp, toggleHelp, and useHelpPanel"],
          [
            "topics",
            "each topic’s heading, which values name one, the shortcuts topic, href, and hasHome, off for an app with only that topic",
          ],
          ["children", "a topic’s body, or Help’s home for null, drawn under a Pending"],
          [
            "fill",
            "the screen’s height, on by default; off for a short Help that fits its content",
          ],
        ]}
        insteadOf="an app’s own help dialog, ? binding, or keyboard shortcuts list"
      >
        <Variant label="Help’s home, from its parts">
          <Paper withBorder radius="md" p="md" maw={560}>
            <Stack gap="lg">
              <HelpSection label="For this page">
                <Text size="sm">An app’s own topics go here.</Text>
              </HelpSection>
              <HelpShortcutsPreview shortcuts={GRAFFITI_SHORTCUTS} all={() => {}} />
              <HelpFoot>
                <HelpFeedbackButton />
              </HelpFoot>
            </Stack>
          </Paper>
        </Variant>
      </Entry>

      <Entry
        name="OverlaySections"
        from="@graffiti/ui/OverlaySections"
        purpose="A long panel or dialog’s sections, each an OverlaySection whose heading, with its icon, opens and closes it, a line between them. It opens on the first, and opening one closes the one that was open, so the panel stays short. Tab, Enter or Space, and the arrow keys move between and open headings."
        props={[
          ["multiple", "lets several stay open, for sections read side by side"],
          ["OverlaySection title, icon", "its heading, and its value"],
        ]}
        insteadOf="headings over every setting in a panel that scrolls for screens"
      >
        <Variant label="One open at a time">
          <OverlaySectionsDemo />
        </Variant>
      </Entry>
    </Stack>
  );
}

const NOW = Date.UTC(2026, 11, 14, 12);

const ON_THIS_PAGE = defineShortcutGroup({
  id: "ui-overlays",
  label: "On this page",
  icon: StackIcon,
  color: "orange",
  where: "place",
});

const CLOSE_DEMO_PANEL = defineShortcut({
  id: "ui-overlays.close-panel",
  keys: "Esc",
  does: "Close the panel",
  group: ON_THIS_PAGE,
});

function OverlaySectionsDemo() {
  return (
    <Paper withBorder radius="lg" w={480} maw="100%" px="var(--graffiti-overlay-padding)" py={4}>
      <OverlaySections>
        <OverlaySection title="Notifications" icon={BellIcon}>
          <FormRow label="Email" description="A summary of what you missed each day.">
            {({ labelId, descriptionId }) => (
              <Switch defaultChecked aria-labelledby={labelId} aria-describedby={descriptionId} />
            )}
          </FormRow>
          <FormRow label="Sound">{({ labelId }) => <Switch aria-labelledby={labelId} />}</FormRow>
        </OverlaySection>
        <OverlaySection title="Inbox" icon={TrayIcon}>
          <FormRow label="Open on">
            {({ labelId }) => (
              <SegmentedControl
                size="xs"
                aria-labelledby={labelId}
                data={["Your turn", "Everything"]}
                defaultValue="Your turn"
              />
            )}
          </FormRow>
        </OverlaySection>
        <OverlaySection title="Reviews" icon={GitMergeIcon}>
          <FormRow label="Show drafts">
            {({ labelId }) => <Switch aria-labelledby={labelId} />}
          </FormRow>
        </OverlaySection>
      </OverlaySections>
    </Paper>
  );
}

function FloatingPanelDemo() {
  const [opened, setOpened] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  return (
    <>
      <Button
        ref={button}
        variant="default"
        leftSection={<NotePencilIcon size={16} />}
        onClick={() => setOpened((open) => !open)}
      >
        Open a floating panel
      </Button>
      <FloatingPanel
        isOverDialogs
        opened={opened}
        onClose={() => setOpened(false)}
        exit={CLOSE_DEMO_PANEL}
        anchor={button}
        title="Write a note"
        icon={NotePencilIcon}
        closeLabel="Close and keep the note"
        note="Only you can see it."
        footer={<Button onClick={() => setOpened(false)}>Save</Button>}
      >
        <Text size="sm">The page behind stays in view and usable while this is open.</Text>
        <Textarea placeholder="What’s on your mind?" autosize minRows={4} data-autofocus />
      </FloatingPanel>
    </>
  );
}

function PopoverPanelDemo() {
  const [opened, setOpened] = useState(false);
  return (
    <PopoverPanel
      label="Notifications"
      opened={opened}
      onChange={setOpened}
      position="bottom-start"
      title="Notifications"
      action={
        <Tooltip label="Mark all read">
          <ActionIcon size="sm" aria-label="Mark all read">
            <ChecksIcon size={14} />
          </ActionIcon>
        </Tooltip>
      }
      footer={{ label: "View all in Inbox", icon: TrayIcon, onClick: () => setOpened(false) }}
      target={
        <Button
          variant="default"
          leftSection={<BellIcon size={16} />}
          onClick={() => setOpened((open) => !open)}
        >
          Open the panel
        </Button>
      }
    >
      <RowList variant="menu">
        <ListRow
          href="#"
          unread
          mark={<Mark color="blue" icon={KanbanIcon} />}
          title="EXAMPLE-3920 was assigned to you"
          summary="Jira"
          time={<RelativeTime at={NOW - 12 * 60_000} />}
        />
        <ListRow
          href="#"
          mark={<Mark color="orange" icon={GitMergeIcon} />}
          title="Your merge request was approved"
          summary="GitLab"
          time={<RelativeTime at={NOW - 3 * 3_600_000} />}
        />
      </RowList>
    </PopoverPanel>
  );
}
