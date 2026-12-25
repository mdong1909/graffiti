import type { Shortcut } from "@graffiti/shared/shortcuts/define.ts";
import { layOutShortcuts } from "@graffiti/shared/shortcuts/list.ts";
import type { ShortcutListGroup } from "@graffiti/shared/shortcuts/list.ts";
import { Group, Stack, Text } from "@mantine/core";
import { CaretDownIcon, CaretRightIcon, KeyboardIcon } from "@phosphor-icons/react";
import { useState } from "react";
import type { ReactNode } from "react";

import { AnchorHeading } from "./AnchorHeading.tsx";
import { ListRow } from "./ListRow.tsx";
import { Mark } from "./Mark.tsx";
import { RowList } from "./RowList.tsx";
import { ShortcutKeys } from "./ShortcutKeys.tsx";
import { useShortcutBoundCheck } from "./shortcuts/react.tsx";
import { StatusDot } from "./StatusDot.tsx";

import classes from "./ShortcutList.module.css";

/**
 * Every shortcut an app declares, as the `?` pane lists them: the places whose shortcuts are bound
 * right now first, marked Works now, then the ones that work anywhere, then one row per other
 * place that opens to its keys. On a device with no keyboard, keys sit under each line and a note
 * says they need one. `SingleKeyShortcutsSwitch` goes under it where the app saves the person’s
 * choice.
 */
export function ShortcutList({ shortcuts }: { shortcuts: ReadonlyArray<Shortcut> }) {
  const isBound = useShortcutBoundCheck();
  const { here, anywhere, elsewhere } = layOutShortcuts(shortcuts, isBound);
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set());
  const toggle = (id: string) =>
    setOpen((current) => {
      const next = new Set(current);
      if (!next.delete(id)) {
        next.add(id);
      }
      return next;
    });
  return (
    <Stack gap="lg">
      <Group gap={6} wrap="nowrap" className={classes.touchNote}>
        <KeyboardIcon size={14} className={classes.noteIcon} />
        <Text size="xs" c="dimmed">
          These work with a keyboard connected.
        </Text>
      </Group>
      {here.map((entry) => (
        <ListSection key={entry.group.id} title={entry.group.label} live>
          <ShortcutRows level shortcuts={entry.shortcuts} />
        </ListSection>
      ))}
      {anywhere.map((entry) => (
        <ListSection key={entry.group.id} title={entry.group.label}>
          <ShortcutRows level shortcuts={entry.shortcuts} />
        </ListSection>
      ))}
      {elsewhere.length > 0 && (
        <ListSection title="Elsewhere">
          <RowList level>
            {elsewhere.map((entry) => (
              <PlaceRow
                key={entry.group.id}
                entry={entry}
                open={open.has(entry.group.id)}
                onToggle={toggle}
              />
            ))}
          </RowList>
        </ListSection>
      )}
    </Stack>
  );
}

function ListSection({
  title,
  live = false,
  children,
}: {
  title: string;
  live?: boolean | undefined;
  children: ReactNode;
}) {
  return (
    <Stack component="section" gap={10}>
      <Group gap={8} justify="space-between" wrap="nowrap">
        <AnchorHeading order={3} size="xs" fw={600} c="dimmed" lh="md">
          {title}
        </AnchorHeading>
        {live && (
          <Group gap={6} wrap="nowrap">
            <StatusDot state="operational" size={7} />
            <Text size="xs" c="dimmed">
              Works now
            </Text>
          </Group>
        )}
      </Group>
      {children}
    </Stack>
  );
}

function ShortcutRows({
  shortcuts,
  level,
}: {
  shortcuts: ReadonlyArray<Shortcut>;
  level?: boolean | undefined;
}) {
  return (
    <RowList level={level}>
      {shortcuts.map((shortcut) => (
        <ListRow
          key={shortcut.id}
          title={shortcut.does}
          summary={
            <span className={classes.keysBelow}>
              <ShortcutKeys shortcut={shortcut} />
            </span>
          }
          end={
            <span className={classes.keysEnd}>
              <ShortcutKeys shortcut={shortcut} />
            </span>
          }
        />
      ))}
    </RowList>
  );
}

function PlaceRow({
  entry,
  open,
  onToggle,
}: {
  entry: ShortcutListGroup;
  open: boolean;
  onToggle: (id: string) => void;
}) {
  const { group, shortcuts } = entry;
  const Caret = open ? CaretDownIcon : CaretRightIcon;
  return (
    <ListRow
      onClick={() => onToggle(group.id)}
      mark={<Mark color={group.color} icon={group.icon} />}
      title={group.label}
      summary={shortcuts
        .slice(0, 2)
        .map((shortcut) => shortcut.does)
        .join(", ")}
      end={
        <Group gap={6} wrap="nowrap">
          <Text size="xs" c="dimmed">
            {shortcuts.length}
          </Text>
          <Caret size={12} className={classes.noteIcon} />
        </Group>
      }
      detail={open ? <ShortcutRows shortcuts={shortcuts} level /> : undefined}
    />
  );
}
