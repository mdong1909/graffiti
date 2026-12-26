import { useConversationSlots } from "@graffiti/client/conversations/slots.ts";
import type {
  ConversationChange,
  ConversationGrantee,
} from "@graffiti/client/conversations/slots.ts";
import { audienceMeaning, chosenSummary } from "@graffiti/client/conversations/thread.ts";
import type { ConversationNouns } from "@graffiti/client/conversations/thread.ts";
import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import type { ConversationAudience } from "@graffiti/shared/conversations/conversations.ts";
import {
  ActionIcon,
  Button,
  Divider,
  Group,
  SegmentedControl,
  Stack,
  Switch,
  Text,
} from "@mantine/core";
import {
  ArrowBendUpLeftIcon,
  BellIcon,
  ChatCircleIcon,
  EyeIcon,
  GearSixIcon,
  LockSimpleIcon,
  UsersThreeIcon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { fbs } from "fbtee";
import { useState } from "react";

import { ConfirmModal } from "../ConfirmModal.tsx";
import { ControlNote } from "../ControlNote.tsx";
import { Popover } from "../Popover.tsx";

/** Most faces the chosen-people line shows. */
const CHOSEN_FACES = 3;

/** What the menu reads of a conversation. */
export interface ConversationSettingsState {
  id: string;
  visibility: ConversationAudience;
  commenting: ConversationAudience;
  replying: ConversationAudience;
  locked: boolean;
  /** Null when the owner isn't told about new comments here at all. */
  notify: boolean | null;
  chosen: ReadonlyArray<ConversationGrantee>;
  /** How many comments everyone could read if it opened, while only people chosen see it. */
  openingShows: number;
}

/**
 * The owner's settings behind the gear at the end of a conversation's heading: who can see, who
 * can comment, and who can reply, each Everyone or People you choose with what it means; who was
 * chosen, with Choose people… (`onChoosePeople`, which opens Manage access); then Lock comments
 * and Notify me. Each change applies as it's made, except letting everyone see comments written
 * while only people chosen could, which asks first and says how many.
 */
export function ConversationSettings({
  conversation,
  label,
  nouns,
  onChoosePeople,
}: {
  conversation: ConversationSettingsState;
  /** What the gear is called when read out: "Wall settings". */
  label: string;
  nouns: ConversationNouns;
  onChoosePeople: () => void;
}) {
  const { actions } = useConversationSlots();
  const change = usePendingAction((next: ConversationChange) =>
    actions.configure(conversation.id, next),
  );
  const notify = usePendingAction((on: boolean) => actions.setNotify(conversation.id, on));
  const error = change.error ?? notify.error;
  // Choose people opens Manage access in a modal of its own, so the menu closes behind it.
  const [opened, setOpened] = useState(false);
  const [asking, setAsking] = useState(false);
  const see = (visibility: ConversationAudience) => {
    if (visibility === "everyone" && conversation.openingShows > 0) {
      setOpened(false);
      setAsking(true);
    } else {
      void change.run({ visibility });
    }
  };
  return (
    <>
      <Popover
        label={label}
        position="bottom-end"
        shadow="md"
        withinPortal
        opened={opened}
        onChange={setOpened}
      >
        <Popover.Target>
          <ActionIcon
            variant="subtle"
            color="gray"
            size={24}
            aria-label={label}
            onClick={() => setOpened(!opened)}
          >
            <GearSixIcon size={16} />
          </ActionIcon>
        </Popover.Target>
        <Popover.Dropdown w={320} maw="calc(100vw - 32px)" p="var(--graffiti-card-padding)">
          <Stack gap={14}>
            <AudienceChoice
              icon={EyeIcon}
              label="Who can see"
              value={conversation.visibility}
              meaning={audienceMeaning("visibility", conversation.visibility, nouns)}
              onChange={see}
            />
            <AudienceChoice
              icon={ChatCircleIcon}
              label="Who can comment"
              value={conversation.commenting}
              meaning={audienceMeaning("commenting", conversation.commenting, nouns)}
              onChange={(commenting) => void change.run({ commenting })}
            />
            <AudienceChoice
              icon={ArrowBendUpLeftIcon}
              label="Who can reply"
              value={conversation.replying}
              meaning={audienceMeaning("replying", conversation.replying, nouns)}
              onChange={(replying) => void change.run({ replying })}
            />
            <Stack gap={8}>
              <ChosenLine chosen={conversation.chosen} />
              <Button
                size="xs"
                variant="default"
                fullWidth
                leftSection={<UsersThreeIcon size={14} />}
                onClick={() => {
                  setOpened(false);
                  onChoosePeople();
                }}
              >
                Choose people…
              </Button>
            </Stack>
            <Divider />
            <Switch
              size="sm"
              label="Lock comments"
              description="No new comments or replies. Everything here stays."
              checked={conversation.locked}
              onChange={(event) => void change.run({ locked: event.currentTarget.checked })}
              thumbIcon={<LockSimpleIcon size={10} />}
            />
            {conversation.notify !== null && (
              <Switch
                size="sm"
                label="Notify me about new comments"
                checked={conversation.notify}
                onChange={(event) => void notify.run(event.currentTarget.checked)}
                thumbIcon={<BellIcon size={10} />}
              />
            )}
            <ControlNote size="xs">{error}</ControlNote>
          </Stack>
        </Popover.Dropdown>
      </Popover>
      <ConfirmModal
        opened={asking}
        onClose={() => setAsking(false)}
        icon={EyeIcon}
        title={fbs(
          ["Let everyone see ", fbs.param("comments", nouns.thread), "?"],
          "Question before opening comments only chosen people could see, like Let everyone see the wall?",
        )}
        action={fbs(
          "Let everyone see",
          "Button that opens comments only chosen people could see to everyone",
        )}
        loadingLabel="Opening…"
        onConfirm={() => actions.configure(conversation.id, { visibility: "everyone" })}
      >
        <fbt desc="What opening comments to everyone does: how many comments they'll be able to read. subject: what the comments are on, like your profile">
          Everyone who can see <fbt:param name="subject">{nouns.subject}</fbt:param> will be able to
          read{" "}
          <b style={{ whiteSpace: "nowrap" }}>
            <fbt:plural count={conversation.openingShows} many="comments" showCount="yes">
              comment
            </fbt:plural>
          </b>{" "}
          written while only people you chose could.
        </fbt>
      </ConfirmModal>
    </>
  );
}

/** One of the three audiences: a label, the two choices, and what the current one means. */
function AudienceChoice({
  icon: ChoiceIcon,
  label,
  value,
  meaning,
  onChange,
}: {
  icon: Icon;
  label: string;
  value: ConversationAudience;
  meaning: string;
  onChange: (value: ConversationAudience) => void;
}) {
  return (
    <Stack gap={6}>
      <Group gap={6} wrap="nowrap">
        <ChoiceIcon size={14} aria-hidden />
        <Text fz="sm" fw={600}>
          {label}
        </Text>
      </Group>
      <SegmentedControl
        size="xs"
        fullWidth
        aria-label={label}
        value={value}
        onChange={(next) => onChange(next === "chosen" ? "chosen" : "everyone")}
        data={[
          { value: "everyone", label: "Everyone" },
          { value: "chosen", label: "People you choose" },
        ]}
      />
      <Text fz="xs" c="dimmed">
        {meaning}
      </Text>
    </Stack>
  );
}

/** Who was chosen: a few of their faces and how many people and teams there are. */
function ChosenLine({ chosen }: { chosen: ReadonlyArray<ConversationGrantee> }) {
  const { Avatar, TeamMark } = useConversationSlots();
  return (
    <Group gap={8} wrap="nowrap">
      {chosen.length > 0 && (
        <Group gap={-6} wrap="nowrap" aria-hidden>
          {chosen
            .slice(0, CHOSEN_FACES)
            .map((holder) =>
              holder.kind === "team" && TeamMark ? (
                <TeamMark
                  key={holder.grantee}
                  team={{ name: holder.name, slug: holder.grantee }}
                  size={22}
                />
              ) : (
                <Avatar
                  key={holder.grantee}
                  person={{ email: holder.grantee, name: holder.name, record: holder.person }}
                  size={22}
                  linked={false}
                />
              ),
            )}
        </Group>
      )}
      <Text fz="xs" c="dimmed">
        {chosenSummary(chosen)}
      </Text>
    </Group>
  );
}
