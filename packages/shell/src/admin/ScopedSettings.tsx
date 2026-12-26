import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import type { SettingDefinitions } from "@graffiti/shared/admin/define.ts";
import type { SettingsWriteInput } from "@graffiti/shared/admin/write.ts";
import type { ToolColor } from "@graffiti/shared/theme/color.ts";
import type { Action } from "@graffiti/ui/actions";
import { ControlNote } from "@graffiti/ui/ControlNote";
import { ListRow } from "@graffiti/ui/ListRow";
import { LoadingButton } from "@graffiti/ui/LoadingButton";
import { Mark } from "@graffiti/ui/Mark";
import { RelativeTime } from "@graffiti/ui/RelativeTime";
import { RowList } from "@graffiti/ui/RowList";
import { Section } from "@graffiti/ui/Section";
import { Box, Button, Group, Select, SimpleGrid, Stack, Text, Textarea } from "@mantine/core";
import {
  ArrowCounterClockwiseIcon,
  PencilSimpleIcon,
  SlidersHorizontalIcon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { useState } from "react";
import type { ReactElement, ReactNode } from "react";

import {
  draftProblem,
  editorFields,
  editorKind,
  editorText,
  expiryChoices,
  lastsMsOf,
  parseEditorText,
} from "./edit.ts";
import { LevelValue, levelDetail } from "./LevelValue.tsx";
import { SettingLevelMark } from "./SettingLevelMark.tsx";
import { SettingSetBy } from "./SettingSetBy.tsx";
import type { CustomEditor, ScopedSetting, ScopedSettingsResult } from "./types.ts";
import { useSettingEnd } from "./useSettingEnd.ts";
import { ValueEditor } from "./ValueEditor.tsx";

export interface ScopedSettingsProps {
  /** From `settings.scopeResult`. Nothing is drawn when its scope narrows no setting. */
  result: ScopedSettingsResult;
  /** The app's `defineSettings(...)`, for each setting's schema. */
  definitions: SettingDefinitions;
  /** Makes a write through the app's mutation; resolves to what went wrong, or null. */
  write: (input: SettingsWriteInput) => Promise<string | null>;
  /** The app's name, as a value from code reads: "Bastion’s default". */
  appName: string;
  /** The section's anchor, title, icon and the line under it. */
  id: string;
  title: string;
  icon: Icon;
  description?: ReactNode | undefined;
  /** Each setting's mark in the list, by key. Defaults to a gray slider. */
  marks?: Readonly<Record<string, { icon: Icon; color: ToolColor }>> | undefined;
  /** The app's drawing of a person, with their face. Defaults to the email address. */
  person?: ((email: string) => ReactNode) | undefined;
  editors?: Readonly<Record<string, CustomEditor>> | undefined;
}

/**
 * One thing's own settings (a project's Limits), in one card of rows: every setting its scope
 * can narrow, with the value in force, the level it comes from and who set it, and the note.
 * Its editors tighten a setting from the row's menu or go back to the admins' value; anyone else
 * reads it. A setting only admins set for each of them (a cap) reads the same, with no menu.
 */
export function ScopedSettings({
  result,
  definitions,
  write,
  appName,
  id,
  title,
  icon,
  description,
  marks,
  person,
  editors,
}: ScopedSettingsProps): ReactElement | null {
  if (result.settings.length === 0) {
    return null;
  }
  return (
    <Section id={id} title={title} icon={icon} description={description}>
      <RowList bordered>
        {result.settings.map((setting) => (
          <ScopedRow
            key={setting.key}
            result={result}
            setting={setting}
            definitions={definitions}
            write={write}
            appName={appName}
            mark={marks?.[setting.key]}
            person={person}
            custom={editors?.[setting.key]}
          />
        ))}
      </RowList>
    </Section>
  );
}

function ScopedRow({
  result,
  setting,
  definitions,
  write,
  appName,
  mark,
  person,
  custom,
}: Omit<ScopedSettingsProps, "id" | "title" | "icon" | "description" | "marks" | "editors"> & {
  setting: ScopedSetting;
  mark: { icon: Icon; color: ToolColor } | undefined;
  custom: CustomEditor | undefined;
}): ReactElement {
  const [editing, setEditing] = useState<"change" | "reset" | null>(null);
  const own = setting.from.scope === result.scope && setting.from.id === result.id;
  const actions = (): ReadonlyArray<Action> => [
    {
      label: "Change",
      icon: PencilSimpleIcon,
      group: "primary",
      asks: true,
      onSelect: () => setEditing("change"),
    },
    ...(setting.own
      ? [
          {
            label: "Use the admins’ value",
            icon: ArrowCounterClockwiseIcon,
            group: "other",
            asks: true,
            onSelect: () => setEditing("reset"),
          } satisfies Action,
        ]
      : []),
  ];
  return (
    <ListRow
      mark={<Mark color={mark?.color ?? "gray"} icon={mark?.icon ?? SlidersHorizontalIcon} />}
      label={setting.label}
      title={
        <Group component="span" gap={8} wrap="nowrap">
          <span>{setting.label}</span>
          <Text span inherit c="dimmed" fw={400}>
            <LevelValue
              value={setting.value}
              definition={definitions[setting.key]}
              custom={custom}
            />
          </Text>
        </Group>
      }
      summary={
        <Group component="span" gap={8} wrap="wrap">
          <Group component="span" gap={6} wrap="nowrap">
            <SettingLevelMark source={setting.from} size="xs" />
            <span>{own ? `${result.name}’s own` : setting.from.name}</span>
          </Group>
          <SettingSetBy
            setBy={setting.from.setBy}
            setAt={setting.from.setAt}
            appName={appName}
            person={person}
          />
          {setting.own?.noEffect ? (
            <span>A wider level is already as tight, so this changes nothing</span>
          ) : null}
        </Group>
      }
      detail={
        editing ? (
          <Stack px="var(--graffiti-card-padding)" pb="var(--graffiti-row-padding-block)">
            <ScopedForm
              result={result}
              setting={setting}
              definitions={definitions}
              write={write}
              custom={custom}
              mode={editing}
              onClose={() => setEditing(null)}
            />
          </Stack>
        ) : (
          levelDetail({ value: setting.value, note: setting.from.note, custom })
        )
      }
      time={
        setting.from.expiresAt === null ? undefined : (
          <RelativeTime at={setting.from.expiresAt} verb="Ends" />
        )
      }
      actions={setting.editable && !editing ? actions : undefined}
    />
  );
}

/** Tightens the setting for this one, or puts it back to the admins' value, with a note. */
function ScopedForm({
  result,
  setting,
  definitions,
  write,
  custom,
  mode,
  onClose,
}: {
  result: ScopedSettingsResult;
  setting: ScopedSetting;
  definitions: SettingDefinitions;
  write: ScopedSettingsProps["write"];
  custom: CustomEditor | undefined;
  mode: "change" | "reset";
  onClose: () => void;
}): ReactElement {
  const definition = definitions[setting.key];
  const kind = definition ? editorKind(definition.schema) : "json";
  const fields = definition ? editorFields(definition.schema, definition.usage) : null;
  const choices = expiryChoices(setting.maxExpiryMs, useSettingEnd(setting.own?.expiresAt ?? null));
  const [text, setText] = useState(() => editorText(kind, setting.own?.value ?? setting.value));
  const [expiry, setExpiry] = useState(choices[0]?.value ?? "none");
  const [note, setNote] = useState(setting.own?.note ?? "");
  const parsed = parseEditorText(kind, text);
  const problem = draftProblem(definition, parsed);
  const reset = mode === "reset";
  const level = { key: setting.key, scope: result.scope, id: result.id };
  // The version the form opened on, so saving over a change made since is refused.
  const [expected] = useState(() => setting.own?.setAt ?? null);
  const save = usePendingAction(async () => {
    const trimmed = note.trim();
    if (reset) {
      const error = await write({ action: "reset", ...level, note: trimmed, expected });
      if (!error) {
        onClose();
      }
      return error;
    }
    if (!parsed.ok || problem !== null) {
      return problem;
    }
    const error = await write({
      action: "change",
      ...level,
      value: parsed.value,
      lastsMs: lastsMsOf(choices, expiry, 1, Date.now()),
      note: trimmed,
      expected,
    });
    if (!error) {
      onClose();
    }
    return error;
  });
  return (
    <Stack gap="sm">
      {!reset && custom ? <custom.Editor text={text} onChange={setText} error={problem} /> : null}
      {!reset && (
        <SimpleGrid cols={{ base: 1, sm: 4 }} spacing="sm">
          {custom ? null : (
            <ValueEditor
              kind={kind}
              fields={fields}
              text={text}
              onChange={setText}
              error={problem}
            />
          )}
          <Select
            size="xs"
            label="Lasts"
            data={choices.map((choice) => ({ value: choice.value, label: choice.label }))}
            value={expiry}
            allowDeselect={false}
            onChange={(value) => setExpiry(value ?? choices[0]?.value ?? "none")}
          />
        </SimpleGrid>
      )}
      <Textarea
        size="xs"
        label="Note"
        description="Everyone this limits sees it."
        autosize
        minRows={1}
        maxLength={500}
        value={note}
        onChange={(event) => setNote(event.currentTarget.value)}
      />
      <Group justify="flex-end" gap="xs">
        <Box mr="auto">
          <ControlNote size="xs">{save.error}</ControlNote>
        </Box>
        <Button size="compact-sm" variant="default" onClick={onClose}>
          Cancel
        </Button>
        <LoadingButton
          size="compact-sm"
          loading={save.pending}
          loadingLabel={reset ? "Resetting…" : "Saving…"}
          disabled={note.trim() === "" || (!reset && problem !== null)}
          onClick={() => void save.run()}
        >
          {reset ? "Use the admins’ value" : "Save"}
        </LoadingButton>
      </Group>
    </Stack>
  );
}
