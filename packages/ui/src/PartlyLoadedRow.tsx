import type { PartRetry } from "@graffiti/client/errors/usePartRetry.ts";
/// <reference types="fbtee/ReactTypes.d.ts" />
import { Group, Stack, Text } from "@mantine/core";
import { ArrowClockwiseIcon, CaretDownIcon, CaretRightIcon } from "@phosphor-icons/react";
import { fbs } from "fbtee";
import { useState } from "react";
import type { ReactNode } from "react";

import { ListRow } from "./ListRow.tsx";
import { LoadingButton } from "./LoadingButton.tsx";
import { WarnedMark } from "./WarnedMark.tsx";

import classes from "./PartlyLoadedRow.module.css";

/** One thing a list is missing: an account, a source. */
export interface MissingFromList {
  id: string;
  /** Its own mark at 20px (`xs`), when it has one the others don't share. */
  mark?: ReactNode | undefined;
  name: string;
  why: string;
  /** Whether asking again could bring it, as it can't for what the viewer may not read. */
  again?: boolean | undefined;
}

/**
 * First in a list that's here only in part: how much of it loaded ("7 of 9 sources loaded"), then
 * what didn't and why, with Retry for what asking again can bring. One row however many are missing,
 * so nobody reads to the end of the list before learning it's short. For a list with nothing in
 * it because one service is down, use `UnreachableServiceRow`.
 *
 * ```tsx
 * <RowList>
 *   <PartlyLoadedRow
 *     mark={<Mark color={tool.color} icon={tool.icon} />}
 *     title={SOURCES_LOADED(7, 9)}
 *     reading={READING_SOURCES(2)}
 *     missing={[{ id: "jira", mark: JIRA_MARK, name: "Jira", why: "Didn’t answer" }]}
 *     retry={usePartRetry(refetch)}
 *   />
 *   {rows}
 * </RowList>
 * ```
 */
export function PartlyLoadedRow({
  mark,
  title,
  reading,
  missing,
  retry: { retry, retrying },
}: {
  /** The list's own mark at 28px. */
  mark: ReactNode;
  /** How much loaded: "7 of 9 sources loaded". */
  title: string;
  /** The same while Retry reads the rest: "Reading 2 more sources". */
  reading: string;
  missing: ReadonlyArray<MissingFromList>;
  retry: PartRetry;
}) {
  const [open, setOpen] = useState(true);
  const again = missing.filter((each) => each.again !== false).length;
  const Caret = open ? CaretDownIcon : CaretRightIcon;
  return (
    <ListRow
      tint="orange"
      mark={<WarnedMark>{mark}</WarnedMark>}
      title={retrying ? reading : title}
      summary={
        <button
          type="button"
          className={classes.toggle}
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          <Caret size={12} aria-hidden />
          {fbs(
            [
              fbs.plural("is missing here", missing.length, {
                many: "are missing here",
                showCount: "yes",
              }),
            ],
            "Button on a row saying a list loaded in part, showing or hiding what's missing: 2 are missing here",
          )}
        </button>
      }
      end={
        again > 0 && (
          <LoadingButton
            size="compact-sm"
            variant="default"
            leftSection={<ArrowClockwiseIcon size={14} />}
            loading={retrying}
            loadingLabel="Retrying…"
            onClick={() => void retry()}
          >
            {fbs(
              ["Retry ", fbs.param("count", again)],
              "Button on a row saying a list loaded in part, asking again for as many as can still load: Retry 2",
            )}
          </LoadingButton>
        )
      }
      label={title}
      detail={
        open ? (
          <Stack gap={4} className={classes.missing}>
            {missing.map(({ id, mark: own, name, why }) => (
              <Group key={id} gap={8} justify="space-between" wrap="nowrap">
                <Group gap={8} wrap="nowrap" miw={0}>
                  {own}
                  <Text fz="sm" truncate>
                    {name}
                  </Text>
                </Group>
                <Text fz="sm" c="dimmed" style={{ whiteSpace: "nowrap" }}>
                  {why}
                </Text>
              </Group>
            ))}
          </Stack>
        ) : undefined
      }
    />
  );
}
