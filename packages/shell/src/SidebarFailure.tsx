import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import { Loader } from "@mantine/core";
import { ArrowClockwiseIcon, WarningIcon, XIcon } from "@phosphor-icons/react";
import { fbs } from "fbtee";

import { SidebarButton } from "./Sidebar.tsx";

import classes from "./SidebarEntries.module.css";

/**
 * What went wrong in the sidebar, as one entry in its place: a warning mark, the words, and a click
 * that reads a missing part again (`onRetry`) or puts away a change that couldn't be saved
 * (`onDismiss`). The rail shows the mark, with the words in its tip.
 */
export function SidebarFailure({
  name,
  expanded,
  onRetry,
  onDismiss,
}: {
  /** What went wrong, as a sentence with no period: "Couldn’t load pins". */
  name: string;
  expanded: boolean;
} & (
  | { onRetry: () => Promise<void>; onDismiss?: never }
  | { onDismiss: () => void; onRetry?: never }
)) {
  const act = usePendingAction(async () => (onRetry ?? onDismiss)());
  const label = onRetry
    ? fbs(
        [fbs.param("failure", name), ". Try again"],
        "Label of the row in the sidebar for a part that couldn't be read, which reads it again; failure is a sentence like Couldn’t load pins",
      )
    : fbs(
        [fbs.param("failure", name), ". Dismiss"],
        "Label of the row in the sidebar for a change that couldn't be saved, which puts the row away; failure is a sentence like Couldn’t save the sidebar",
      );
  const Mark = onRetry ? ArrowClockwiseIcon : XIcon;
  return (
    <div role="alert">
      <SidebarButton
        name={name}
        aria-label={label}
        tip={label}
        icon={<WarningIcon size={18} weight="fill" className={classes.failure} />}
        expanded={expanded}
        end={act.pending ? <Loader size={14} /> : <Mark size={14} />}
        onClick={() => act.run()}
      />
    </div>
  );
}

/**
 * Why the sidebar looks as it did before an edit: it couldn't be saved, so it's gone. Nothing while
 * every edit is saved, and gone with a click or the next edit.
 */
export function SidebarUnsaved({
  state,
  expanded,
}: {
  /** What `useArrangement` returned. */
  state: { error: string | null; clearError: () => void };
  expanded: boolean;
}) {
  return state.error === null ? null : (
    <SidebarFailure
      name={fbs(
        "Couldn’t save the sidebar",
        "Row in the sidebar after a change to it couldn't be saved",
      )}
      expanded={expanded}
      onDismiss={state.clearError}
    />
  );
}
