import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import { formatLength } from "@graffiti/shared/admin/define.ts";
import { ApprovalChain } from "@graffiti/ui/ApprovalChain";
import { Badge } from "@graffiti/ui/Badge";
import { SHARED_CONCEPTS } from "@graffiti/ui/concepts";
import { ConfirmModal } from "@graffiti/ui/ConfirmModal";
import { ControlNote } from "@graffiti/ui/ControlNote";
import { LoadingButton } from "@graffiti/ui/LoadingButton";
import { RelativeTime } from "@graffiti/ui/RelativeTime";
import { RequestCard } from "@graffiti/ui/RequestCard";
import { Button, Group, Stack, Text } from "@mantine/core";
import { ArrowRightIcon, CheckIcon, ClockIcon, MinusIcon, PlusIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { useSettingsPanel } from "./context.ts";
import { backTo, changeWords, endRemoved, valueChange } from "./edit.ts";
import type { ValueChange } from "./edit.ts";
import { Person } from "./Person.tsx";
import { SettingValue } from "./SettingValue.tsx";
import type { AdminProposal, AdminSetting, JsonValue } from "./types.ts";
import { useSettingEnd } from "./useSettingEnd.ts";

/**
 * A change to a two-admin setting waiting for a second admin, as a `RequestCard`: what it does,
 * who proposed it, whether it can be taken back, and the chain of approvals, with Approve named
 * for the change as the one main action. The admin who proposed it can only withdraw it.
 */
export function ProposalRow({
  proposal,
  setting,
  viewerEmail,
}: {
  proposal: AdminProposal;
  setting: AdminSetting;
  viewerEmail: string | null;
}) {
  const { actions, definitions, editors } = useSettingsPanel();
  const mine = viewerEmail !== null && proposal.proposedByEmail === viewerEmail;
  const approve = usePendingAction(() => actions.approve({ id: proposal.id, note: null }));
  const rejectNow = () => actions.reject({ id: proposal.id, note: null });
  // Withdrawing your own goes straight through; rejecting someone else's asks first.
  const reject = usePendingAction(rejectNow);
  const [confirmingReject, setConfirmingReject] = useState(false);
  const error = approve.error ?? reject.error;
  const to = proposal.reset ? setting.default : proposal.value;
  // What the level it changes holds now, which for one narrower than Everyone is its own.
  const level = setting.levels?.find(({ name }) => name === proposal.levelName);
  const now = proposal.levelName ? (level?.value ?? setting.default) : setting.value;
  const change = valueChange(now, to);
  const endsNow = useSettingEnd(
    proposal.levelName
      ? (level?.expiresAt ?? null)
      : setting.state === "override"
        ? (setting.override?.expiresAt ?? null)
        : null,
  );
  // A level narrower than Everyone goes back to the one above it, not always to the default.
  const back = proposal.levelName
    ? "what applied before"
    : backTo(definitions[setting.key], setting.default);
  const end =
    proposal.lastsMs !== null
      ? { value: `Lasts ${formatLength(proposal.lastsMs)} once approved, then back to ${back}` }
      : endsNow && !proposal.reset
        ? endRemoved(endsNow)
        : null;
  const label = proposal.levelName ? `${setting.label} for ${proposal.levelName}` : setting.label;
  const words = changeWords(change, label, proposal.reset);
  const named = words.title !== `Change ${label}`;
  return (
    <div id={`proposal-${proposal.id}`}>
      <RequestCard
        icon={editors?.[setting.key]?.icon ?? SHARED_CONCEPTS.proposal.icon}
        color={SHARED_CONCEPTS.proposal.color}
        label={`Proposal: ${words.title}`}
        title={words.title}
        from={
          <>
            <Person email={proposal.proposedByEmail} />
            <span>proposes a change to a two-admin setting</span>
          </>
        }
        facts={end ? [{ icon: ClockIcon, ...end }] : undefined}
        undo={{ possible: true, how: words.undoTwoAdmin }}
        chain={
          <ApprovalChain
            proposer={<Person email={proposal.proposedByEmail} />}
            proposed={<RelativeTime at={proposal.proposedAt} verb="Proposed" />}
            reason={proposal.reason}
            pending={
              mine ? (
                <>
                  <b>Another admin</b> has to approve it.
                </>
              ) : (
                <>
                  <b>One more admin</b>, anyone but <Person email={proposal.proposedByEmail} />. You
                  can approve it.
                </>
              )
            }
            lapses={<RelativeTime at={proposal.lapsesAt} verb="Lapses" sentence focusable />}
          />
        }
        actions={
          <>
            {mine ? (
              <LoadingButton
                size="xs"
                variant="default"
                loading={reject.pending}
                loadingLabel="Withdrawing…"
                onClick={() => reject.run()}
              >
                Withdraw
              </LoadingButton>
            ) : (
              <>
                <LoadingButton
                  size="xs"
                  leftSection={<CheckIcon size={14} weight="bold" />}
                  loading={approve.pending}
                  loadingLabel="Approving…"
                  onClick={() => approve.run()}
                >
                  {words.approve}
                </LoadingButton>
                <Button
                  size="xs"
                  variant="default"
                  disabled={approve.pending}
                  onClick={() => setConfirmingReject(true)}
                >
                  Reject
                </Button>
                <ConfirmModal
                  opened={confirmingReject}
                  onClose={() => setConfirmingReject(false)}
                  title="Reject this proposal?"
                  action="Reject"
                  loadingLabel="Rejecting…"
                  onConfirm={rejectNow}
                >
                  {setting.label} keeps its current value. Changing it takes a new proposal.
                </ConfirmModal>
              </>
            )}
            <ControlNote>{error}</ControlNote>
          </>
        }
      >
        {setting.description && <Text size="sm">{setting.description}</Text>}
        {proposal.reset ? (
          <Group gap={8} wrap="wrap">
            <SettingValue settingKey={setting.key} value={setting.default} isDefault />
            <Badge size="xs">Default</Badge>
          </Group>
        ) : (
          !named &&
          (editors?.[setting.key]?.Value ? (
            <DrawnChange settingKey={setting.key} from={now} to={proposal.value} />
          ) : (
            <Change change={change} />
          ))
        )}
      </RequestCard>
    </div>
  );
}

/** A change to a value the app draws itself: as it is now, over as it would be. */
function DrawnChange({
  settingKey,
  from,
  to,
}: {
  settingKey: string;
  from: JsonValue;
  to: JsonValue;
}) {
  return (
    <Stack gap="sm">
      {[
        { label: "Now", value: from },
        { label: "Proposed", value: to },
      ].map(({ label, value }) => (
        <Stack key={label} gap={6}>
          <Text size="xs" fw={600} c="dimmed">
            {label}
          </Text>
          <SettingValue settingKey={settingKey} value={value} />
        </Stack>
      ))}
    </Stack>
  );
}

/** What a proposal other than a reset changes: the items a list gains and loses, or the value before and after. */
function Change({ change }: { change: ValueChange }) {
  if (change.kind === "list") {
    if (!change.items.some((entry) => entry.added) && change.removed.length === 0) {
      return <Text size="sm">No change</Text>;
    }
    return (
      <Group gap={4}>
        {change.items.map(({ item, added }) =>
          added ? (
            <Badge key={item} tone="positive" icon={<PlusIcon weight="bold" aria-label="Added" />}>
              {item}
            </Badge>
          ) : (
            <Badge key={item} variant="outline">
              {item}
            </Badge>
          ),
        )}
        {change.removed.map((item) => (
          <Badge
            key={`-${item}`}
            tone="danger"
            icon={<MinusIcon weight="bold" aria-label="Removed" />}
          >
            <Text span inherit td="line-through">
              {item}
            </Text>
          </Badge>
        ))}
      </Group>
    );
  }
  return (
    <Group gap={8} wrap="wrap">
      <Text span size="sm" c="dimmed" td="line-through">
        {change.from}
      </Text>
      <ArrowRightIcon size={14} color="var(--mantine-color-dimmed)" aria-label="to" />
      <Text span fz="lg" fw={600}>
        {change.to}
      </Text>
    </Group>
  );
}
