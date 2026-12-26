import type { MenuHelp } from "@graffiti/client/markdown/islandPicker.ts";
import { EXTERNAL_LINK } from "@graffiti/shared/links.ts";
import { Anchor, Group, Loader, Paper, Text, UnstyledButton } from "@mantine/core";
import { QuestionIcon } from "@phosphor-icons/react";
import { Fragment, useEffect, useRef } from "react";

import { Mark } from "../Mark.tsx";
import { ResultRow } from "../ResultRow.tsx";
import type { ResultRowProps } from "../ResultRow.tsx";
import { SearchHighlight } from "../SearchHighlight.tsx";
import type { EditorBlock } from "./editorBlocks.ts";

import classes from "./editor.module.css";

export interface SuggestionMenuRow extends ResultRowProps {
  key: string;
  /**
   * The heading of the group it's in ("People", "Files"), drawn over the first row of each run of
   * rows that share one. Rows without one have no heading.
   */
  group?: string | undefined;
}

/** The id of the option at `index` in the menu called `menuId`, for the field's `aria-activedescendant`. */
export const suggestionId = (menuId: string, index: number) => `${menuId}-${index}`;

/** A block as a row of the `/` menu: its icon, its name, and the Markdown that makes it. */
export function blockRow(block: EditorBlock): SuggestionMenuRow {
  return {
    key: block.id,
    icon: <Mark color="gray" icon={block.icon} />,
    title: block.title,
    label: block.markdown && <span className={classes.menuHint}>{block.markdown}</span>,
  };
}

/**
 * The list a typed `/` or `@` opens, drawn with the search box's `ResultRow` and its match
 * highlighting: one row per choice, the highlighted one followed by the arrow keys and the
 * pointer. It only draws; `EditorSuggestionPopover` places it at the caret and wires it to the
 * editor. Rows that name a `group` are headed by it, so one list can hold several kinds.
 */
export function SuggestionMenu({
  id,
  label,
  query,
  rows,
  selected,
  loading = false,
  empty,
  help,
  onPick,
  onSelect,
}: {
  /** The list's, for the field it belongs to. Each option's is this and its place, by `suggestionId`. */
  id?: string | undefined;
  /** What the list holds, for screen readers ("Blocks", "People"). */
  label: string;
  /** What's been typed after the trigger, marked in each row. */
  query: string;
  rows: ReadonlyArray<SuggestionMenuRow>;
  selected: number;
  /** True while rows for `query` are on their way; the last rows stay until they land. */
  loading?: boolean | undefined;
  /** Shown when nothing matches. */
  empty: string;
  /** A link under the list, kept in view as it scrolls. */
  help?: MenuHelp | undefined;
  onPick: (index: number) => void;
  onSelect: (index: number) => void;
}) {
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    list.current?.querySelector(`[data-index="${selected}"]`)?.scrollIntoView({ block: "nearest" });
  }, [selected]);
  return (
    <Paper
      ref={list}
      id={id}
      className={classes.menu}
      radius="md"
      shadow="md"
      withBorder
      role="listbox"
      aria-label={label}
      aria-busy={loading}
    >
      {rows.length === 0 ? (
        <Group gap="xs" px="sm" py={8} wrap="nowrap">
          {loading && <Loader size={14} />}
          <Text size="sm" c="dimmed">
            {loading ? "Searching…" : empty}
          </Text>
        </Group>
      ) : (
        <SearchHighlight query={query}>
          {rows.map(({ key, group, ...row }, index) => (
            <Fragment key={key}>
              {group !== undefined && group !== rows[index - 1]?.group && (
                <Text
                  className={classes.menuGroup}
                  size="xs"
                  c="dimmed"
                  fw={600}
                  role="presentation"
                >
                  {group}
                </Text>
              )}
              <UnstyledButton
                id={id && suggestionId(id, index)}
                className={classes.menuRow}
                data-index={index}
                data-selected={index === selected || undefined}
                role="option"
                aria-selected={index === selected}
                // The editor keeps focus while the pointer picks a row.
                onMouseDown={(event) => event.preventDefault()}
                onMouseEnter={() => onSelect(index)}
                onClick={() => onPick(index)}
              >
                <ResultRow {...row} />
              </UnstyledButton>
            </Fragment>
          ))}
        </SearchHighlight>
      )}
      {help && (
        <Anchor
          className={classes.menuHelp}
          href={help.href}
          {...(help.open ? null : EXTERNAL_LINK)}
          size="xs"
          c="dimmed"
          // The editor keeps focus, so the menu stays open behind the new tab.
          onMouseDown={(event) => event.preventDefault()}
          onClick={(event) => {
            // A modified click still opens the page in a new tab.
            if (help.open && !event.metaKey && !event.ctrlKey && !event.shiftKey) {
              event.preventDefault();
              help.open();
            }
          }}
        >
          <QuestionIcon size={14} />
          {help.label}
        </Anchor>
      )}
    </Paper>
  );
}
