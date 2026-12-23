import { AuditButton } from "@graffiti/ui/AuditButton";
import { AuditTip } from "@graffiti/ui/AuditTip";
import { HelpTip } from "@graffiti/ui/HelpTip";
import { Hint } from "@graffiti/ui/Hint";
import { TipPopover } from "@graffiti/ui/TipPopover";
import { TourCard } from "@graffiti/ui/TourCard";
import { ActionIcon, Anchor, Box, Button, CloseButton, Group, Stack, Text } from "@mantine/core";
import {
  ClockIcon,
  QuestionIcon,
  SealCheckIcon,
  SlidersHorizontalIcon,
} from "@phosphor-icons/react";

import { AdminButton } from "../../app/client/admin/AdminButton.tsx";
import { Entry, SectionHeader, Variant } from "../Reference.tsx";

export function Tips() {
  return (
    <Stack gap={48}>
      <SectionHeader
        title="Tips"
        description="A sentence or two behind an icon, opened on hover, keyboard focus, or tap and pinned by a click, and the buttons for audited actions. Keep the sentence on the page when it’s the only explanation a first-time reader gets."
      />

      <Entry
        name="HelpTip"
        from="@graffiti/ui/HelpTip"
        purpose="A question mark beside a term that needs explaining. A keyboard-reachable button whose text is also its accessible description. The pointer can move onto it, so a link inside can be clicked."
      >
        <Variant label="beside a label">
          <Group gap={6}>
            <Text size="sm">Careful</Text>
            <HelpTip label="What Careful means">Changing it needs a reason.</HelpTip>
          </Group>
        </Variant>
        <Variant label="with a link">
          <Group gap={6}>
            <Text size="sm">Tier 1</Text>
            <HelpTip label="What Tier 1 means">
              Customer-facing and critical.{" "}
              <Anchor href="/help" c="inherit" underline="always">
                Read about tiers
              </Anchor>
            </HelpTip>
          </Group>
        </Variant>
      </Entry>

      <Entry
        name="TipPopover"
        from="@graffiti/ui/TipPopover"
        purpose="How every info icon opens: on hover, after a short delay, and closing late enough to move onto it; on keyboard focus; on tap. A click pins it until Esc or a click outside. Badge and HelpTip use it; wrap any other icon that explains something in it rather than a Tooltip."
        props={[
          ["content", "what it explains"],
          ["variant", "tip, drawn as a tooltip, or card, a popover for more"],
          ["children", "the icon, a button that takes a ref"],
        ]}
        insteadOf="a Tooltip, which can’t be pinned or hovered, or a Popover opened only by a click"
      >
        <Variant label="around a custom icon">
          <TipPopover content="Kept for 30 days, then deleted.">
            <ActionIcon variant="subtle" color="gray" aria-label="How long it’s kept">
              <ClockIcon size={16} />
            </ActionIcon>
          </TipPopover>
        </Variant>
      </Entry>

      <Entry
        name="AuditTip"
        from="@graffiti/ui/AuditTip"
        purpose="A fingerprint beside an audited action, saying who’s told and that it’s recorded. It never navigates, so a tap on a phone shows the words: use it where a tap must reach them, like a dialog’s footer."
      >
        <Variant label="in a dialog’s footer, before Cancel">
          <Group gap="xs" justify="flex-end">
            <AuditTip>Namey gets notified, and it’s recorded in the audit log.</AuditTip>
            <Button variant="default">Cancel</Button>
            <Button>Save and notify Namey</Button>
          </Group>
        </Variant>
      </Entry>

      <Entry
        name="AuditButton"
        from="@graffiti/ui/AuditButton"
        purpose="A button for an audited action: its mark, its label, and a fingerprint inside, with what happens as its tooltip on hover and focus. The tooltip can’t open on touch, since a tap is the action, so repeat the words where the action lands or keep it easy to undo."
      >
        <Group gap="xs">
          <AuditButton
            mark={<SealCheckIcon size={14} weight="fill" color="var(--mantine-color-blue-6)" />}
            note="Owner: Namey gets notified, and it’s recorded in the audit log."
          >
            Verify
          </AuditButton>
          <AuditButton
            size="sm"
            mark={<SealCheckIcon size={16} weight="fill" color="var(--mantine-color-blue-6)" />}
            note="Owner: Namey gets notified, and it’s recorded in the audit log."
          >
            Verify
          </AuditButton>
        </Group>
      </Entry>

      <Entry
        name="AdminButton"
        from="apps/design/src/app/client/admin/AdminButton.tsx"
        purpose="Graffiti’s AuditButton for an admin acting on someone else’s thing, on a page everyone can open: the admin shield, and “Admin: ” before what happens. Pages only admins open use plain buttons."
      >
        <Variant label="xs, sm, and loading">
          <Group gap="xs" align="center">
            <AdminButton audit="Namey gets notified, and it’s recorded in the audit log.">
              Edit profile
            </AdminButton>
            <AdminButton
              size="sm"
              audit="Hides it for everyone but admins. Whoever added it gets notified, and it’s recorded in the audit log."
            >
              Hide
            </AdminButton>
            <AdminButton loading audit="Namey gets notified, and it’s recorded in the audit log.">
              Edit profile
            </AdminButton>
          </Group>
        </Variant>
      </Entry>
      <Entry
        name="Hint"
        from="@graffiti/ui/Hint"
        purpose="Points at a control someone hasn’t found yet: the control pulses, and a one-line caption hangs from it saying what clicking it does. The control is the action, so the caption has only a ×, which dismisses it for good. Render it after the control, inside a positioned box the control’s size; captioned false keeps only the pulse, while a menu over it is open."
      >
        <Variant label="below, and to the right">
          <Group gap={160} align="flex-start" pb={72} pr={240}>
            <Box pos="relative" w="fit-content">
              <Button variant="default" leftSection={<SlidersHorizontalIcon size={16} />}>
                Customize
              </Button>
              <Hint text="Pin tools and group them." label="Customize hint" onDismiss={() => {}} />
            </Box>
            <Box pos="relative" w="fit-content">
              <ActionIcon variant="default" size="lg" aria-label="Help">
                <QuestionIcon size={18} />
              </ActionIcon>
              <Hint
                text="Shortcuts and help live here."
                label="Help hint"
                placement="right"
                onDismiss={() => {}}
              />
            </Box>
          </Group>
        </Variant>
      </Entry>

      <Entry
        name="TourCard"
        from="@graffiti/ui/TourCard"
        purpose="The card every tour step and hint caption is drawn on, so they all match: a line of text and its actions, with a title above for a step that needs one, its place in the tour as head, and a lead mark for an ending. Where it sits is the caller’s."
      >
        <Variant label="a step, and inline">
          <Stack gap="md" maw={360}>
            <TourCard
              head={
                <Text size="xs" c="dimmed">
                  2 of 5
                </Text>
              }
              title="Your sidebar"
              text="Pin the tools you use most. Drag to reorder them."
              actions={
                <>
                  <Button size="xs" variant="subtle" color="gray">
                    Skip
                  </Button>
                  <Button size="xs">Next</Button>
                </>
              }
            />
            <TourCard
              text="Open your profile for a short tour."
              actions={<CloseButton size="sm" />}
            />
          </Stack>
        </Variant>
      </Entry>
    </Stack>
  );
}
