import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import { formatLength } from "@graffiti/shared/admin/define.ts";
import type { Action } from "@graffiti/ui/actions";
import { ActionsButton } from "@graffiti/ui/ActionsButton";
import { SHARED_CONCEPTS } from "@graffiti/ui/concepts";
import { ContextMenu } from "@graffiti/ui/ContextMenu";
import { ControlNote } from "@graffiti/ui/ControlNote";
import { LoadingButton } from "@graffiti/ui/LoadingButton";
import { RelativeTime } from "@graffiti/ui/RelativeTime";
import { RequestCard } from "@graffiti/ui/RequestCard";
import type { RequestCardFact } from "@graffiti/ui/RequestCard";
import { SettingsRow } from "@graffiti/ui/SettingsRow";
import { useNow } from "@graffiti/ui/TimeProvider";
import {
  Anchor,
  Box,
  Button,
  Group,
  NumberInput,
  Select,
  Stack,
  Text,
  Textarea,
} from "@mantine/core";
import {
  ArrowCounterClockwiseIcon,
  ClockCounterClockwiseIcon,
  CopyIcon,
  ClockIcon,
  PencilSimpleIcon,
} from "@phosphor-icons/react";
import { useRouter } from "@void/react";
import { Fragment, useState } from "react";
import type { ReactNode } from "react";

import { useSettingsPanel } from "./context.ts";
import {
  CUSTOM_LENGTH,
  KEEP_END,
  backTo,
  changeWords,
  draftProblem,
  editorFields,
  editorKind,
  editorText,
  endRemoved,
  expiryChoices,
  lastsMsOf,
  maxCustomHours,
  parseEditorText,
  showValue,
  valueChange,
} from "./edit.ts";
import type { ChangeWords, EditorKind } from "./edit.ts";
import { Person } from "./Person.tsx";
import { SettingBadges } from "./SettingBadges.tsx";
import { SettingValue } from "./SettingValue.tsx";
import type { AdminProposal, AdminSetting } from "./types.ts";
import { useSettingEnd } from "./useSettingEnd.ts";
import { ValueEditor } from "./ValueEditor.tsx";

/**
 * One setting on `/admin`: what applies now and where it comes from, an editor, and any
 * proposal waiting on it. Saving sends what the admin saw, so a change made from a stale page
 * is refused rather than overwriting someone else's.
 */
export function SettingRow({
  setting,
  proposal,
}: {
  setting: AdminSetting;
  proposal: AdminProposal | null;
}) {
  const { actions, definitions, editors, historyHref, viewerAvatar } = useSettingsPanel();
  const router = useRouter();
  const custom = editors?.[setting.key];
  const schema = definitions[setting.key]?.schema;
  const kind = schema ? editorKind(schema) : "json";
  const end = useSettingEnd(
    setting.state === "override" ? (setting.override?.expiresAt ?? null) : null,
  );
  const choices = expiryChoices(setting.maxExpiryMs, end);
  const [editing, setEditing] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [text, setText] = useState(() => editorText(kind, setting.value));
  const [reason, setReason] = useState("");
  const [expiry, setExpiry] = useState(choices[0]?.value ?? "none");
  const [hours, setHours] = useState<number | string>(1);
  const needsReason = setting.tier !== "standard";
  // The version the open form started from, so saving over a change made since is refused.
  const version = setting.override?.updatedAt ?? null;
  const [expected, setExpected] = useState(version);
  const parsed = parseEditorText(kind, text);
  // A custom editor (Graffiti's site banner) may check the draft against the clock, and its
  // value may set how long the change lasts. When the page opened, to catch an end already past
  // as it's typed; saving checks the clock again.
  const [openedAt] = useState(() => Date.now());
  const ownLength = custom?.lastsMs;
  const problem =
    draftProblem(definitions[setting.key], parsed) ??
    (parsed.ok ? custom?.problem?.(parsed.value, openedAt) : null) ??
    null;

  const close = () => {
    setEditing(false);
    setResetting(false);
    setReason("");
  };

  const save = usePendingAction(async () => {
    if (!parsed.ok || problem) {
      return problem ?? "Check the value.";
    }
    const now = Date.now();
    const late = custom?.problem?.(parsed.value, now) ?? null;
    if (late) {
      return late;
    }
    // A length, not an end time: the server counts it from when the change is saved or approved.
    const lastsMs = ownLength
      ? ownLength(parsed.value, now)
      : lastsMsOf(choices, expiry, hours, now);
    const error =
      setting.tier === "two-admin"
        ? await actions.propose({
            key: setting.key,
            value: parsed.value,
            reset: false,
            lastsMs,
            reason: reason.trim(),
          })
        : await actions.change({
            key: setting.key,
            value: parsed.value,
            lastsMs,
            note: reason.trim() || null,
            expected,
          });
    if (error) {
      return error;
    }
    close();
    return null;
  });

  const reset = usePendingAction(async () => {
    const error =
      setting.tier === "two-admin"
        ? await actions.propose({
            key: setting.key,
            value: null,
            reset: true,
            lastsMs: null,
            reason: reason.trim(),
          })
        : await actions.reset({ key: setting.key, note: reason.trim() || null, expected });
    if (error) {
      return error;
    }
    close();
    return null;
  });

  const blockedByProposal = setting.tier === "two-admin" && proposal !== null;
  const canReset = setting.override !== null && !blockedByProposal;
  const open = editing || resetting;
  const askReset = () => {
    setExpected(version);
    setResetting(true);
  };
  const change = () => {
    setText(editorText(kind, setting.value));
    setExpiry(choices[0]?.value ?? "none");
    setExpected(version);
    setEditing(true);
  };

  // Resetting isn't destructive: the old value can be set again, so it opens its panel in place
  // of a confirmation. While a proposal waits, neither it nor Change is offered.
  const rowActions = (): ReadonlyArray<Action> => [
    ...(blockedByProposal
      ? []
      : [
          {
            label: setting.tier === "two-admin" ? "Propose a change" : "Change",
            icon: PencilSimpleIcon,
            group: "primary",
            asks: true,
            onSelect: change,
          } satisfies Action,
        ]),
    ...(historyHref
      ? [
          {
            label: "History",
            icon: ClockCounterClockwiseIcon,
            group: "open",
            onSelect: () =>
              void router.visit(new URL(historyHref(setting.key), window.location.origin)),
          } satisfies Action,
        ]
      : []),
    { label: "Copy key", icon: CopyIcon, group: "copy", copy: setting.key },
    ...(canReset
      ? [
          {
            label: "Reset to default",
            icon: ArrowCounterClockwiseIcon,
            group: "other",
            asks: true,
            onSelect: askReset,
          } satisfies Action,
        ]
      : []),
  ];

  const reasonField = (
    <Textarea
      size={needsReason ? "sm" : "xs"}
      label="Reason"
      description="Shown in the audit log and to every admin."
      autosize
      minRows={1}
      maxLength={500}
      value={reason}
      onChange={(event) => setReason(event.currentTarget.value)}
    />
  );

  const maxHours = maxCustomHours(setting.maxExpiryMs);
  const fields = (
    <Stack gap="sm">
      {custom ? (
        <custom.Editor text={text} onChange={setText} error={problem} />
      ) : (
        <ValueEditor
          kind={kind}
          fields={schema ? editorFields(schema, definitions[setting.key]?.usage) : null}
          text={text}
          onChange={setText}
          error={problem}
        />
      )}
      {!ownLength && (
        <Group gap="sm" align="end" wrap="wrap">
          <Select
            size="xs"
            label="Lasts"
            w={160}
            data={choices.map((choice) => ({ value: choice.value, label: choice.label }))}
            value={expiry}
            allowDeselect={false}
            onChange={(value) => setExpiry(value ?? choices[0]?.value ?? "none")}
          />
          {expiry === CUSTOM_LENGTH && (
            <NumberInput
              size="xs"
              label="Hours"
              w={120}
              min={1}
              {...(maxHours !== undefined && { max: maxHours })}
              allowDecimal={false}
              value={hours}
              onChange={setHours}
            />
          )}
        </Group>
      )}
    </Stack>
  );

  // A careful or two-admin change asks for a yes the way every request does: what it does, who
  // asks, whether it can be taken back, and a button named for it.
  const twoAdmin = setting.tier === "two-admin";
  const SettingIcon = custom?.icon ?? SHARED_CONCEPTS.proposal.icon;
  const asker = (
    <>
      {viewerAvatar}
      <span>
        {twoAdmin
          ? "You, proposing a change to a two-admin setting"
          : "You, changing a careful setting"}
      </span>
    </>
  );
  const askFor = (
    words: ChangeWords,
    body: ReactNode,
    action: { error: string | null; pending: boolean; disabled: boolean; run: () => void },
  ) => (
    <RequestCard
      icon={SettingIcon}
      color="blue"
      label={`${twoAdmin ? "Propose" : "Change"} ${setting.label}`}
      title={words.title}
      from={asker}
      facts={shownEnd ? [shownEnd] : undefined}
      undo={{ possible: true, how: twoAdmin ? words.undoTwoAdmin : words.undoCareful }}
      note={reasonField}
      actions={
        <>
          <LoadingButton
            size="xs"
            loading={action.pending}
            loadingLabel={twoAdmin ? "Proposing…" : words.saving}
            disabled={action.disabled}
            onClick={action.run}
          >
            {twoAdmin ? words.propose : words.save}
          </LoadingButton>
          <Button size="xs" variant="default" onClick={close}>
            Cancel
          </Button>
          <ControlNote>{action.error}</ControlNote>
        </>
      }
    >
      {body}
    </RequestCard>
  );

  // What the end does to the value: it goes with the whole of it, not with this edit alone.
  const length = lastsMsOf(choices, expiry, hours, 0);
  const endFact = (): RequestCardFact | null => {
    const back = `Back to ${backTo(definitions[setting.key], setting.default)}`;
    if (ownLength) {
      return null;
    }
    if (end && expiry === KEEP_END) {
      return { icon: ClockIcon, value: `${back} ${end.onDay}` };
    }
    if (length) {
      return { icon: ClockIcon, value: `${back} after ${formatLength(length)}` };
    }
    return end && expiry === "none" ? { icon: ClockIcon, ...endRemoved(end) } : null;
  };
  const shownEnd = editing ? endFact() : null;

  const draft = parsed.ok ? valueChange(setting.value, parsed.value) : null;
  const editor = needsReason ? (
    askFor(
      changeWords(draft ?? { kind: "value", from: "", to: "" }, setting.label, false),
      fields,
      {
        error: save.error,
        pending: save.pending,
        disabled: problem !== null || reason.trim() === "",
        run: () => void save.run(),
      },
    )
  ) : (
    <Stack gap="sm">
      {fields}
      <FormActions
        error={save.error}
        onCancel={close}
        submit="Save"
        loadingLabel="Saving…"
        pending={save.pending}
        disabled={problem !== null}
        onSubmit={() => save.run()}
      />
    </Stack>
  );

  // The default drawn as the value is, so a structured one reads as it will once it applies.
  const resetText = (
    <Stack gap={6}>
      <Text size="xs" c="dimmed">
        The default
      </Text>
      <SettingValue settingKey={setting.key} value={setting.default} isDefault />
    </Stack>
  );
  const resetPanel = needsReason ? (
    askFor(
      changeWords(valueChange(setting.value, setting.default), setting.label, true),
      resetText,
      {
        error: reset.error,
        pending: reset.pending,
        disabled: reason.trim() === "",
        run: () => void reset.run(),
      },
    )
  ) : (
    <Stack gap="sm">
      {resetText}
      <FormActions
        error={reset.error}
        onCancel={close}
        submit="Reset"
        loadingLabel="Resetting…"
        pending={reset.pending}
        disabled={false}
        onSubmit={() => reset.run()}
      />
    </Stack>
  );

  return (
    <ContextMenu actions={rowActions} enabled={!open}>
      <SettingsRow
        id={setting.key}
        label={setting.label}
        badges={<SettingBadges tier={setting.tier} isPublic={setting.public} />}
        description={setting.description}
        value={<SettingValue settingKey={setting.key} value={setting.value} />}
        caption={<SettingCaption setting={setting} proposal={proposal} />}
        captionTone={setting.state === "invalid" ? "warning" : undefined}
        tone={setting.state === "invalid" ? "warning" : isDefault(setting) ? undefined : "info"}
        actions={
          open ? undefined : (
            <>
              {canReset && (
                <Button
                  size="xs"
                  variant="subtle"
                  color="gray"
                  leftSection={<ArrowCounterClockwiseIcon size={12} />}
                  onClick={askReset}
                >
                  Reset to default
                </Button>
              )}
              <Button size="xs" variant="default" disabled={blockedByProposal} onClick={change}>
                {setting.tier === "two-admin" ? "Propose a change" : "Change"}
              </Button>
              <ActionsButton actions={rowActions} label={`More for ${setting.label}`} />
            </>
          )
        }
        detail={editing ? editor : resetting ? resetPanel : undefined}
      />
    </ContextMenu>
  );
}

/** Cancel and the main button under an editor, with what went wrong beside them. */
function FormActions({
  error,
  onCancel,
  submit,
  loadingLabel,
  pending,
  disabled,
  onSubmit,
}: {
  error: string | null;
  onCancel: () => void;
  submit: string;
  loadingLabel: string;
  pending: boolean;
  disabled: boolean;
  onSubmit: () => void;
}) {
  return (
    <Group gap="xs" justify="flex-end" wrap="nowrap">
      <Box mr="auto">
        <ControlNote size="xs">{error}</ControlNote>
      </Box>
      <Button size="xs" variant="default" onClick={onCancel}>
        Cancel
      </Button>
      <LoadingButton
        size="xs"
        loading={pending}
        loadingLabel={loadingLabel}
        disabled={disabled}
        onClick={onSubmit}
      >
        {submit}
      </LoadingButton>
    </Group>
  );
}

/** Whether what applies now is the setting's default. */
function isDefault(setting: AdminSetting): boolean {
  return setting.override === null || setting.state === "invalid" || setting.state === "expired";
}

/** A short value as the caption names it: "Default is 20". */
function shortDefault(setting: AdminSetting, kind: EditorKind): string | null {
  return kind === "number" || kind === "boolean" || kind === "text"
    ? showValue(setting.default)
    : null;
}

/**
 * Where the value comes from, under it, in sentences: the default, or who changed it and when,
 * until when, and why. A stored value that no longer passes or a change that ended says the default
 * applies.
 */
function SettingCaption({
  setting,
  proposal,
}: {
  setting: AdminSetting;
  proposal: AdminProposal | null;
}) {
  const override = setting.override;
  const { definitions } = useSettingsPanel();
  const schema = definitions[setting.key]?.schema;
  const fallback = shortDefault(setting, schema ? editorKind(schema) : "json");
  // A change and an end that already happened read as past: the server set them, and a browser
  // whose clock runs behind would otherwise say "Changed in 2 minutes".
  const now = useNow();
  const happened = (at: number) => (now === null ? at : Math.min(at, now));
  const sentences: Array<ReactNode> = [];
  if (setting.state === "invalid") {
    sentences.push(
      <span key="invalid">
        The stored value no longer passes this setting’s checks, so the default applies:{" "}
        {setting.problem}
      </span>,
    );
  } else if (setting.state === "expired" && override?.expiresAt) {
    sentences.push(
      <span key="expired">
        Default since the change ended <RelativeTime at={happened(override.expiresAt)} sentence />.
      </span>,
    );
  } else if (override) {
    sentences.push(
      <span key="changed">
        Changed <RelativeTime at={happened(override.updatedAt)} sentence /> by{" "}
        <Person email={override.updatedByEmail} />
        {override.proposedByEmail && (
          <>
            , proposed by <Person email={override.proposedByEmail} />
          </>
        )}
        .
      </span>,
    );
    if (override.expiresAt) {
      sentences.push(
        <span key="until">
          Ends <RelativeTime at={override.expiresAt} verb="Ends" sentence focusable />.
        </span>,
      );
    }
    if (fallback) {
      sentences.push(<span key="default">Default is {fallback}.</span>);
    }
    if (override.note) {
      sentences.push(<span key="note">“{override.note}”</span>);
    }
  } else {
    sentences.push(<span key="default">{proposal ? "Default." : "Default"}</span>);
  }
  if (proposal) {
    sentences.push(
      <Anchor key="proposal" href={`#proposal-${proposal.id}`} size="xs">
        A change is waiting for approval.
      </Anchor>,
    );
  }
  return sentences.map((sentence, index) => (
    // The sentences are in a fixed order.
    <Fragment key={index}>
      {index > 0 && " "}
      {sentence}
    </Fragment>
  ));
}
