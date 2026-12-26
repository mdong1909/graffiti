import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import type { AnySettingDefinition } from "@graffiti/shared/admin/define.ts";
import { amountText, worstMeter } from "@graffiti/shared/admin/scopes.ts";
import { numberFormats } from "@graffiti/shared/format/format.js";
import type { Action } from "@graffiti/ui/actions";
import { Badge } from "@graffiti/ui/Badge";
import { ControlNote } from "@graffiti/ui/ControlNote";
import { ListRow } from "@graffiti/ui/ListRow";
import { LoadingButton } from "@graffiti/ui/LoadingButton";
import { RelativeTime } from "@graffiti/ui/RelativeTime";
import { RowList } from "@graffiti/ui/RowList";
import { Section } from "@graffiti/ui/Section";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { Box, Button, Card, Group, Select, SimpleGrid, Stack, Text, Textarea } from "@mantine/core";
import {
  ArrowCounterClockwiseIcon,
  ArrowRightIcon,
  ClockCounterClockwiseIcon,
  GaugeIcon,
  PencilSimpleIcon,
  PlusIcon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { Fragment, useState } from "react";
import type { ReactElement } from "react";

import { useSettingsPanel } from "./context.ts";
import {
  draftProblem,
  editorFields,
  editorKind,
  editorText,
  expiryChoices,
  lastsMsOf,
  parseEditorText,
} from "./edit.ts";
import { LevelMeters } from "./LevelMeters.tsx";
import { LevelValue, levelDetail } from "./LevelValue.tsx";
import { SettingBadges } from "./SettingBadges.tsx";
import { SettingLevelMark } from "./SettingLevelMark.tsx";
import { SettingSetBy } from "./SettingSetBy.tsx";
import type { AdminSetting, AdminSettingLevel, JsonValue } from "./types.ts";
import { useSettingEnd } from "./useSettingEnd.ts";
import { ValueEditor } from "./ValueEditor.tsx";

/** The level a form writes, and what it starts from. */
interface LevelDraft {
  scope: string;
  id: string | null;
  name: string;
  value: JsonValue;
  /** The version the writer saw: the stored row's, or null where none is stored. */
  expected: number | null;
  /** When the stored value ends, or null for no end or none stored. */
  endsAt: number | null;
  mode: "change" | "reset";
  /** Whether For can still be picked: only when adding. */
  pick: boolean;
}

function isWide(level: { scope: string }): boolean {
  return level.scope === "default" || level.scope === "everyone";
}

/** The level as a write names it: nothing for Everyone, else its scope and ID. */
function levelInput(level: { scope: string; id: string | null }) {
  return isWide(level) ? {} : { scope: level.scope, id: level.id };
}

function draftOf(level: AdminSettingLevel, mode: LevelDraft["mode"], pick: boolean): LevelDraft {
  return {
    scope: level.scope,
    id: level.id,
    name: level.name,
    value: level.value,
    expected: level.setByEmail === null ? null : level.setAt,
    endsAt: level.expiresAt,
    mode,
    pick,
  };
}

/**
 * What a new level starts from: Everyone's value, to tighten; or the default where every level is
 * checked on its own (`narrow: "each"`), since Everyone's would only repeat it.
 */
function newLevelValue(definition: AnySettingDefinition | undefined, setting: AdminSetting) {
  return definition?.narrow === "each" ? setting.default : setting.value;
}

/**
 * A setting with scopes on the admin page: one section of its own, with every level admins set
 * as rows in one card (Everyone with its use, each scope's each row, then any ID admins set here),
 * the levels set on each thing's own page read-only below and linked there, and the form that
 * adds or changes a level. A narrower level can only tighten, so one that changes nothing says so.
 */
export function ScopedSettingCard({
  id,
  setting,
  icon,
  appName,
}: {
  /** The section's anchor: the page's section when it's the first thing in it, else the key. */
  id: string;
  setting: AdminSetting;
  icon: Icon | undefined;
  appName: string;
}): ReactElement {
  const { definitions } = useSettingsPanel();
  const [draft, setDraft] = useState<LevelDraft | null>(null);
  const levels = setting.levels ?? [];
  const scopes = setting.scopes ?? [];
  const here = levels.filter((level) => level.href === null);
  const elsewhere = scopes.flatMap((scope) => {
    const rows = levels.filter((level) => level.href !== null && level.scope === scope.scope);
    return scope.heading && rows.length > 0 ? [{ heading: scope.heading, rows }] : [];
  });
  const eachLevel = (scope: string) =>
    levels.find((level) => level.scope === scope && level.id === "*");
  const add = () => {
    const first = scopes[0];
    if (!first) {
      return;
    }
    const existing = eachLevel(first.scope);
    setDraft(
      existing
        ? draftOf(existing, "change", true)
        : {
            scope: first.scope,
            id: "*",
            name: first.each,
            value: newLevelValue(definitions[setting.key], setting),
            expected: null,
            endsAt: null,
            mode: "change",
            pick: true,
          },
    );
  };
  return (
    <Section
      id={id}
      title={setting.label}
      icon={icon}
      description={setting.description}
      action={
        <Group gap="xs" wrap="nowrap">
          <Box visibleFrom="sm">
            <SettingBadges tier={setting.tier} isPublic={setting.public} />
          </Box>
          {scopes.length > 0 && (
            <Button
              size="compact-sm"
              variant="default"
              leftSection={<PlusIcon size={14} />}
              onClick={add}
            >
              Add override…
            </Button>
          )}
        </Group>
      }
    >
      <Stack gap="sm">
        <RowList bordered>
          {here.map((level) => (
            <LevelRow
              key={`${level.scope}:${level.id ?? ""}`}
              setting={setting}
              level={level}
              appName={appName}
              onDraft={(mode) => setDraft(draftOf(level, mode, false))}
            />
          ))}
        </RowList>
        {elsewhere.map(({ heading, rows }) => (
          <Fragment key={heading}>
            <Text size="xs" fw={600} c="dimmed">
              {heading}
            </Text>
            <RowList bordered>
              {rows.map((level) => (
                <LevelRow
                  key={`${level.scope}:${level.id ?? ""}`}
                  setting={setting}
                  level={level}
                  appName={appName}
                  onDraft={null}
                />
              ))}
            </RowList>
          </Fragment>
        ))}
        {draft && (
          <LevelForm
            setting={setting}
            draft={draft}
            onPick={(scope) => {
              const existing = eachLevel(scope);
              const info = scopes.find((candidate) => candidate.scope === scope);
              setDraft(
                existing
                  ? draftOf(existing, "change", true)
                  : {
                      scope,
                      id: "*",
                      name: info?.each ?? scope,
                      value: newLevelValue(definitions[setting.key], setting),
                      expected: null,
                      endsAt: null,
                      mode: "change",
                      pick: true,
                    },
              );
            }}
            onClose={() => setDraft(null)}
          />
        )}
      </Stack>
    </Section>
  );
}

/**
 * One level: its mark, name and value, who set it and when, its note, Everyone's use, and how it
 * stands against its limit or that it changes nothing. A level set on its own page links there.
 */
function LevelRow({
  setting,
  level,
  appName,
  onDraft,
}: {
  setting: AdminSetting;
  level: AdminSettingLevel;
  appName: string;
  /** Opens the form for it; null where it's set on its own page. */
  onDraft: ((mode: LevelDraft["mode"]) => void) | null;
}): ReactElement {
  const { historyHref, definitions, editors, person } = useSettingsPanel();
  const everyone = isWide(level);
  const worst = everyone ? null : worstMeter(level.meters);
  const formats = numberFormats(useTimeClock().region);
  const stored = level.setByEmail !== null;
  const actions = (): ReadonlyArray<Action> => [
    ...(onDraft
      ? [
          {
            label:
              setting.tier === "two-admin" && (everyone || level.id === "*")
                ? "Propose a change"
                : "Change",
            icon: PencilSimpleIcon,
            group: "primary",
            asks: true,
            onSelect: () => onDraft("change"),
          } satisfies Action,
        ]
      : []),
    ...(historyHref
      ? [
          {
            label: "History",
            icon: ClockCounterClockwiseIcon,
            group: "open",
            href: historyHref(setting.key),
          } satisfies Action,
        ]
      : []),
    ...(onDraft && stored
      ? [
          {
            label: everyone ? "Reset to default" : "Remove override",
            icon: ArrowCounterClockwiseIcon,
            group: "other",
            asks: true,
            onSelect: () => onDraft("reset"),
          } satisfies Action,
        ]
      : []),
  ];
  const badges = (
    <>
      {worst && (
        <Badge size="sm" tone="warning" icon={<GaugeIcon size={11} />}>
          {amountText(formats, worst.unit, worst.used)} of{" "}
          {amountText(formats, worst.unit, worst.limit)}
        </Badge>
      )}
      {level.noEffect && (
        <Badge
          size="sm"
          tone="neutral"
          tip="A wider level is already as tight, so this changes nothing."
        >
          No effect
        </Badge>
      )}
    </>
  );
  return (
    <ListRow
      href={level.href ?? undefined}
      mark={<SettingLevelMark source={level} size="md" />}
      label={level.name}
      title={
        <Group component="span" gap={8} wrap="nowrap">
          <span>{level.name}</span>
          <Text span inherit c="dimmed" fw={400}>
            <LevelValue
              value={level.value}
              definition={definitions[setting.key]}
              custom={editors?.[setting.key]}
            />
          </Text>
        </Group>
      }
      summary={
        <SettingSetBy
          setBy={
            level.setByEmail === null
              ? { kind: "code" }
              : { kind: "admin", email: level.setByEmail }
          }
          setAt={level.setAt}
          appName={appName}
          person={person}
        />
      }
      detail={levelDetail({
        value: level.value,
        note: level.note,
        custom: editors?.[setting.key],
        children:
          everyone && level.meters.length > 0 ? <LevelMeters meters={level.meters} /> : null,
      })}
      end={
        level.href ? (
          <Group component="span" gap={6} wrap="nowrap">
            {badges}
            <Text span size="xs" c="dimmed" visibleFrom="sm">
              In its settings
            </Text>
            <ArrowRightIcon size={12} />
          </Group>
        ) : (
          badges
        )
      }
      time={
        level.expiresAt === null ? undefined : <RelativeTime at={level.expiresAt} verb="Ends" />
      }
      actions={onDraft ? actions : undefined}
    />
  );
}

/**
 * Adds a level or changes one: For (an each row, while adding), the value, how long it lasts,
 * and the note everyone it limits reads. Everyone and each rows of a two-admin setting are
 * proposed; any narrower level needs a note.
 */
function LevelForm({
  setting,
  draft,
  onPick,
  onClose,
}: {
  setting: AdminSetting;
  draft: LevelDraft;
  onPick: (scope: string) => void;
  onClose: () => void;
}): ReactElement {
  const { actions, definitions, editors } = useSettingsPanel();
  const definition = definitions[setting.key];
  const custom = editors?.[setting.key];
  const kind = definition ? editorKind(definition.schema) : "json";
  const fields = definition ? editorFields(definition.schema, definition.usage) : null;
  const choices = expiryChoices(setting.maxExpiryMs, useSettingEnd(draft.endsAt));
  const [text, setText] = useState(() => editorText(kind, draft.value));
  const [expiry, setExpiry] = useState(choices[0]?.value ?? "none");
  const [note, setNote] = useState("");
  const [shown, setShown] = useState(draft);
  if (shown !== draft) {
    // A different level was picked: start from its value.
    setShown(draft);
    setText(editorText(kind, draft.value));
    setExpiry(choices[0]?.value ?? "none");
  }
  const specific = !isWide(draft) && draft.id !== "*";
  const tier = specific ? "careful" : setting.tier;
  const parsed = parseEditorText(kind, text);
  const problem = draftProblem(definition, parsed);
  const reset = draft.mode === "reset";
  const save = usePendingAction(async () => {
    if (!reset && problem !== null) {
      return problem;
    }
    const value = parsed.ok ? parsed.value : null;
    const level = levelInput(draft);
    const lastsMs = lastsMsOf(choices, expiry, 1, Date.now());
    const trimmed = note.trim();
    const error =
      tier === "two-admin"
        ? await actions.propose({
            key: setting.key,
            ...level,
            value: reset ? null : value,
            reset,
            lastsMs: reset ? null : lastsMs,
            reason: trimmed,
          })
        : reset
          ? await actions.reset({
              key: setting.key,
              ...level,
              note: trimmed || null,
              expected: draft.expected,
            })
          : await actions.change({
              key: setting.key,
              ...level,
              value,
              lastsMs,
              note: trimmed || null,
              expected: draft.expected,
            });
    if (error) {
      return error;
    }
    onClose();
    return null;
  });
  const noteNeeded = tier !== "standard";
  const scopes = setting.scopes ?? [];
  return (
    <Card padding="var(--graffiti-card-padding)">
      <Stack gap="sm">
        <Text fw={600} size="sm">
          {draft.pick
            ? "Add override"
            : reset
              ? isWide(draft)
                ? "Reset to default"
                : `Remove ${draft.name}’s override`
              : draft.name}
        </Text>
        {!reset && custom ? <custom.Editor text={text} onChange={setText} error={problem} /> : null}
        {!reset && (
          <SimpleGrid cols={{ base: 1, sm: 4 }} spacing="sm">
            {draft.pick ? (
              <Select
                size="xs"
                label="For"
                data={scopes.map((scope) => ({ value: scope.scope, label: scope.each }))}
                value={draft.scope}
                allowDeselect={false}
                onChange={(scope) => scope && onPick(scope)}
              />
            ) : null}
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
            loadingLabel={tier === "two-admin" ? "Proposing…" : reset ? "Removing…" : "Saving…"}
            disabled={(noteNeeded && note.trim() === "") || (!reset && problem !== null)}
            onClick={() => void save.run()}
          >
            {tier === "two-admin" ? "Propose" : reset ? "Remove" : "Save"}
          </LoadingButton>
        </Group>
      </Stack>
    </Card>
  );
}
