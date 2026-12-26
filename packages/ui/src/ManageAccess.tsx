import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import type { PendingActionOutcome } from "@graffiti/client/loading/usePendingAction.ts";
import {
  EMPTY_ACCESS_DRAFT,
  accessAddPlaceholder,
  accessDraftAction,
  accessDraftIsEmpty,
  accessDraftSummary,
  accessRoleLabel,
  accessRowSummary,
  stageAccessAdd,
  stageAccessRemove,
  stageAccessRole,
  undoStagedAccess,
} from "@graffiti/shared/access.ts";
import type {
  AccessChange,
  AccessDraft,
  AccessGrantRow,
  AccessHolder,
  AccessHolderKind,
  AccessRole,
  AccessRow,
} from "@graffiti/shared/access.ts";
import { ActionIcon, Button, Group, Select, Stack, Text, Tooltip } from "@mantine/core";
import {
  ArrowCounterClockwiseIcon,
  ClockCounterClockwiseIcon,
  LockSimpleIcon,
  ShieldCheckIcon,
  TrashIcon,
  XIcon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { useState } from "react";
import type { ReactNode } from "react";

import { HolderMark } from "./HolderMark.tsx";
import { HolderPicker } from "./HolderPicker.tsx";
import { ListRow } from "./ListRow.tsx";
import { LoadingButton } from "./LoadingButton.tsx";
import { OverlayFooter } from "./OverlayFooter.tsx";
import { OverlayHeader } from "./OverlayHeader.tsx";
import { RelativeTime } from "./RelativeTime.tsx";
import { RowList } from "./RowList.tsx";
import { TimePlace } from "./timePlace.ts";

import classes from "./ManageAccess.module.css";

/**
 * How `ManageAccess` saves: `onSave`, which applies every staged change in one write or none of
 * them, resolving to an error message or nothing. On an error everything stays staged and the
 * message shows in the footer.
 */
export type AccessWrites =
  | {
      onSave: (draft: AccessDraft) => Promise<PendingActionOutcome>;
      onAdd?: undefined;
      onChangeRole?: undefined;
      onRemove?: undefined;
    }
  | {
      onSave?: undefined;
      /** @deprecated Pass `onSave`, which saves every change together. */
      onAdd: (holder: AccessHolder, role: string) => Promise<PendingActionOutcome>;
      /** @deprecated Pass `onSave`, which saves every change together. */
      onChangeRole: (row: AccessRow, role: string) => Promise<PendingActionOutcome>;
      /** @deprecated Pass `onSave`, which saves every change together. */
      onRemove: (row: AccessRow) => Promise<PendingActionOutcome>;
    };

/**
 * Saves a draft through the deprecated one-change writes, in order, stopping at the first that
 * fails. Not all or nothing: what saved before it stays saved.
 */
function saveOneByOne(writes: Extract<AccessWrites, { onSave?: undefined }>) {
  return async (draft: AccessDraft): Promise<PendingActionOutcome> => {
    const steps = [
      ...draft.added.map(
        ({ holder, role }) =>
          () =>
            writes.onAdd(holder, role),
      ),
      ...draft.changed.map(
        ({ row, role }) =>
          () =>
            writes.onChangeRole(row, role),
      ),
      ...draft.removed.map((row) => () => writes.onRemove(row)),
    ];
    for (const step of steps) {
      // One at a time, in the order they were staged, as the app's writes expect.
      const message = await step();
      if (message) {
        return message;
      }
    }
    return null;
  };
}

/** How many of the latest changes the foot shows. */
const CHANGES_SHOWN = 3;

/** Who the add field offers when the app doesn't say. */
const EVERY_HOLDER_KIND: ReadonlyArray<AccessHolderKind> = ["person", "team"];

/**
 * Who can see and do what on one record, and the controls to change it: add several people and
 * teams at once (or only the kinds in `holderKinds`) with a role, change a grant's role, or
 * remove it. Every change waits, marked on its row with Undo, until Save (Share when it only
 * adds) applies them together through `onSave`; Cancel drops them. Rows that come from a rule or
 * a role show where they come from instead of controls. The latest changes sit at the foot, as
 * the event log says them. Draw it in `ManageAccessModal` from a ⋯ menu's Manage access, or
 * inline on a record's settings page, where its footer shows only once something is staged.
 *
 * It holds no data: the caller passes the rows, the people and teams the add field finds
 * (updating them from `onSearch`), and `onSave`.
 */
export function ManageAccess({
  record,
  roles,
  rows,
  changes,
  candidates,
  holderKinds = EVERY_HOLDER_KIND,
  onSearch,
  onClose,
  footerAction,
  ...writes
}: {
  /**
   * The record: its name, its icon, and what kind of thing it is ("App in Graffiti’s directory"),
   * which the icon's tip says.
   */
  record: { name: string; kind: string; icon: Icon };
  /** The roles you can give, smallest first; the add field starts on the first. */
  roles: ReadonlyArray<AccessRole>;
  rows: ReadonlyArray<AccessRow>;
  changes: ReadonlyArray<AccessChange>;
  /**
   * Who the add field offers, for what's typed in it. Key people `person:<email>`
   * (`personHolderKey`), so an email typed for an invite is matched against them.
   */
  candidates: ReadonlyArray<AccessHolder>;
  /**
   * The kinds of holder the app can add, which the add field's copy names: people and teams by
   * default, `["person"]` for an app that shares only with people, and `"invite"` to also add
   * anyone by an email that matches no one (`accessInvitedEmail` says who).
   */
  holderKinds?: ReadonlyArray<AccessHolderKind> | undefined;
  onSearch?: ((query: string) => void) | undefined;
  /** For the modal: shows a close button in the header, and Done and Cancel close it. */
  onClose?: (() => void) | undefined;
  /**
   * For the modal: a `default` button at the footer's start for ending the sharing altogether, like
   * Make private. It asks first, and gives way to what Save does while a change is staged.
   */
  footerAction?: ReactNode | undefined;
} & AccessWrites) {
  const onSave = writes.onSave ?? saveOneByOne(writes);
  const [draft, setDraft] = useState<AccessDraft>(EMPTY_ACCESS_DRAFT);
  const save = usePendingAction(async () => {
    const message = await onSave(draft);
    if (!message) {
      setDraft(EMPTY_ACCESS_DRAFT);
      onClose?.();
    }
    return message;
  });
  const stage = (next: AccessDraft) => {
    setDraft(next);
    save.clearError();
  };
  const RecordIcon = record.icon;
  const staged = !accessDraftIsEmpty(draft);
  const changedRoles = new Map(draft.changed.map((each) => [each.row.key, each.role]));
  const removed = new Set(draft.removed.map((row) => row.key));

  return (
    <div className={classes.panel}>
      <OverlayHeader
        leading={
          <Tooltip label={record.kind}>
            <RecordIcon size={16} role="img" aria-label={record.kind} />
          </Tooltip>
        }
        title="Manage access"
        description={record.name}
        close={
          onClose && (
            <ActionIcon
              variant="subtle"
              color="gray"
              size="sm"
              aria-label="Close"
              onClick={onClose}
            >
              <XIcon size={16} />
            </ActionIcon>
          )
        }
      />

      <Stack gap="md" className={classes.body}>
        <AddPeople
          roles={roles}
          candidates={candidates}
          taken={[...rows, ...draft.added.map((each) => each.holder)]}
          holderKinds={holderKinds}
          disabled={save.pending}
          onSearch={onSearch}
          onAdd={(holders, role) => stage(stageAccessAdd(draft, holders, role))}
        />

        <Stack gap={6}>
          <Text size="sm" fw={600} className={classes.chrome}>
            Who has access
          </Text>
          <RowList>
            {rows.map((row) => {
              if (row.source !== "grant") {
                return <FixedRow key={row.key} row={row} />;
              }
              if (removed.has(row.key)) {
                return (
                  <ListRow
                    key={row.key}
                    dim
                    mark={<HolderMark holder={row} />}
                    title={
                      <Text span size="sm" td="line-through">
                        {row.title ?? row.name}
                      </Text>
                    }
                    summary={accessRowSummary(row)}
                    status="removed"
                    end={
                      <UndoButton
                        name={row.name}
                        disabled={save.pending}
                        onClick={() => stage(undoStagedAccess(draft, row.key))}
                      />
                    }
                  />
                );
              }
              const role = changedRoles.get(row.key);
              return (
                <ListRow
                  key={row.key}
                  mark={<HolderMark holder={row} />}
                  title={row.title ?? row.name}
                  summary={accessRowSummary(row)}
                  end={
                    <Group gap={4} wrap="nowrap">
                      {role !== undefined && (
                        <Text size="xs" c="dimmed" className={classes.was}>
                          {accessRoleLabel(roles, row.role)} →
                        </Text>
                      )}
                      <RolePicker
                        roles={roles}
                        name={row.name}
                        value={role ?? row.role}
                        disabled={save.pending}
                        onChange={(next) => stage(stageAccessRole(draft, row, next))}
                      />
                      {role === undefined ? (
                        <Tooltip label="Remove">
                          <ActionIcon
                            variant="subtle"
                            color="gray"
                            aria-label={`Remove ${row.name}`}
                            disabled={save.pending}
                            onClick={() => stage(stageAccessRemove(draft, row))}
                          >
                            <TrashIcon size={16} />
                          </ActionIcon>
                        </Tooltip>
                      ) : (
                        <UndoButton
                          name={row.name}
                          disabled={save.pending}
                          onClick={() => stage(undoStagedAccess(draft, row.key))}
                        />
                      )}
                    </Group>
                  }
                />
              );
            })}
            {draft.added.map(({ holder, role }) => (
              <ListRow
                key={holder.key}
                mark={<HolderMark holder={holder} />}
                title={holder.title ?? holder.name}
                summary={holder.line}
                status="added"
                end={
                  <Group gap={4} wrap="nowrap">
                    <RolePicker
                      roles={roles}
                      name={holder.name}
                      value={role}
                      disabled={save.pending}
                      onChange={(next) => stage(stageAccessRole(draft, holder, next))}
                    />
                    <UndoButton
                      name={holder.name}
                      disabled={save.pending}
                      onClick={() => stage(undoStagedAccess(draft, holder.key))}
                    />
                  </Group>
                }
              />
            ))}
          </RowList>
        </Stack>

        {changes.length > 0 && (
          <Stack gap={6}>
            <Group gap={6} c="dimmed" className={classes.chrome}>
              <ClockCounterClockwiseIcon size={14} />
              <Text size="xs" fw={600}>
                Recent changes
              </Text>
            </Group>
            <Stack gap={4}>
              {changes.slice(0, CHANGES_SHOWN).map((change) => (
                <Group key={change.key} gap="xs" wrap="nowrap" justify="space-between">
                  <Text size="xs">{change.sentence}</Text>
                  <Text size="xs" c="dimmed" className={classes.time}>
                    <TimePlace value="column">
                      <RelativeTime at={change.at} />
                    </TimePlace>
                  </Text>
                </Group>
              ))}
            </Stack>
          </Stack>
        )}
      </Stack>

      {staged ? (
        <OverlayFooter note={accessDraftSummary(draft, roles)} error={save.error}>
          <Button
            variant="default"
            disabled={save.pending}
            onClick={() => {
              stage(EMPTY_ACCESS_DRAFT);
              onClose?.();
            }}
          >
            Cancel
          </Button>
          <LoadingButton
            loading={save.pending}
            loadingLabel={accessDraftAction(draft) === "Share" ? "Sharing…" : "Saving…"}
            onClick={() => save.run()}
          >
            {accessDraftAction(draft)}
          </LoadingButton>
        </OverlayFooter>
      ) : (
        onClose && (
          <OverlayFooter note={footerAction}>
            <Button onClick={onClose}>Done</Button>
          </OverlayFooter>
        )
      )}
    </div>
  );
}

/** The add field: people and teams picked as chips, one role for all of them, and Add. */
function AddPeople({
  roles,
  candidates,
  taken,
  holderKinds,
  disabled,
  onSearch,
  onAdd,
}: {
  roles: ReadonlyArray<AccessRole>;
  candidates: ReadonlyArray<AccessHolder>;
  /** Who's listed or being added already, so the field doesn't offer them again. */
  taken: ReadonlyArray<AccessHolder>;
  holderKinds: ReadonlyArray<AccessHolderKind>;
  disabled: boolean;
  onSearch: ((query: string) => void) | undefined;
  onAdd: (holders: ReadonlyArray<AccessHolder>, role: string) => void;
}) {
  const [picked, setPicked] = useState<ReadonlyArray<AccessHolder>>([]);
  const [role, setRole] = useState(roles[0]?.value ?? "");
  return (
    <Group gap="xs" align="start" wrap="nowrap" className={classes.add}>
      <div className={classes.find}>
        <HolderPicker
          value={picked}
          onChange={setPicked}
          candidates={candidates}
          onSearch={onSearch}
          taken={taken}
          invites={holderKinds.includes("invite")}
          placeholder={accessAddPlaceholder(holderKinds)}
          disabled={disabled}
        />
      </div>
      {roles.length > 1 && (
        <Select
          w={124}
          value={role}
          allowDeselect={false}
          disabled={disabled}
          onChange={(value) => value && setRole(value)}
          data={roles.map((each) => ({ value: each.value, label: each.label }))}
          aria-label="Role"
        />
      )}
      <Button
        disabled={picked.length === 0 || disabled}
        onClick={() => {
          onAdd(picked, role);
          setPicked([]);
        }}
      >
        Add
      </Button>
    </Group>
  );
}

/** A grant's role: a select with each role's line, or its label when there's one to give. */
function RolePicker({
  roles,
  name,
  value,
  disabled,
  onChange,
}: {
  roles: ReadonlyArray<AccessRole>;
  name: string;
  value: string;
  disabled: boolean;
  onChange: (role: string) => void;
}) {
  if (roles.length < 2) {
    return (
      <Text size="sm" pr={6} className={classes.chrome}>
        {accessRoleLabel(roles, value)}
      </Text>
    );
  }
  return (
    <Select
      size="xs"
      w={112}
      value={value}
      allowDeselect={false}
      disabled={disabled}
      aria-label={`${name}’s role`}
      data={roles.map((role) => ({ value: role.value, label: role.label }))}
      renderOption={({ option }) => (
        <Stack gap={0}>
          <Text size="sm">{option.label}</Text>
          <Text size="xs" c="dimmed">
            {roles.find((role) => role.value === option.value)?.description}
          </Text>
        </Stack>
      )}
      comboboxProps={{ width: 260, position: "bottom-end" }}
      onChange={(next) => next && next !== value && onChange(next)}
    />
  );
}

function UndoButton({
  name,
  disabled,
  onClick,
}: {
  name: string;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <Tooltip label="Undo">
      <ActionIcon
        variant="subtle"
        color="gray"
        aria-label={`Undo the change to ${name}`}
        disabled={disabled}
        onClick={onClick}
      >
        <ArrowCounterClockwiseIcon size={16} />
      </ActionIcon>
    </Tooltip>
  );
}

/** A row from a rule or a role: its role with a lock or shield, and a tip on where it changes. */
function FixedRow({ row }: { row: Exclude<AccessRow, AccessGrantRow> }) {
  return (
    <ListRow
      mark={<HolderMark holder={row} />}
      title={row.title ?? row.name}
      summary={accessRowSummary(row)}
      end={
        <Tooltip label={row.tip}>
          <Group gap={6} wrap="nowrap" c="dimmed" pr={6} className={classes.chrome}>
            {row.source === "inherited" ? (
              <ShieldCheckIcon size={14} />
            ) : (
              <LockSimpleIcon size={14} />
            )}
            <Text size="sm">{row.label}</Text>
          </Group>
        </Tooltip>
      }
    />
  );
}
