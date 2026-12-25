import { isNewWhatsNew } from "@graffiti/shared/whats-new/entries.ts";
import type { WhatsNewEntry } from "@graffiti/shared/whats-new/entries.ts";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { Paper, Stack } from "@mantine/core";
import { SparkleIcon } from "@phosphor-icons/react";
import { fbs } from "fbtee";
import type { ReactElement, ReactNode } from "react";

import { useWhatsNewSeen } from "./useWhatsNewSeen.ts";
import { WhatsNewRow } from "./WhatsNewRow.tsx";
import type { WhatsNewLook } from "./WhatsNewRow.tsx";

/**
 * Every entry, newest first, in one card: Help's What's new topic and an app's What's new page.
 * Showing it marks them seen (`onSeen`). `card={false}` draws the rows alone, inside a panel that's
 * already a card.
 */
export function WhatsNewList({
  entries,
  look,
  since,
  onSeen,
  beside,
  card = true,
}: {
  entries: ReadonlyArray<WhatsNewEntry>;
  look: WhatsNewLook;
  /**
   * From `whatsNewSince`, or null while it loads: no dots and nothing marked seen. Dots follow the
   * value the list first showed with, so they stay until the next visit.
   */
  since: number | null;
  onSeen: (at: number) => void;
  /** What follows an entry's title, as `WhatsNewRow` takes it. */
  beside?: ((entry: WhatsNewEntry) => ReactNode) | undefined;
  card?: boolean | undefined;
}): ReactElement {
  const shownSince = useWhatsNewSeen(entries, since, onSeen);
  if (entries.length === 0) {
    return (
      <EmptyNote icon={SparkleIcon}>
        {fbs("Appears when the first change is announced.", "Empty note in What's new")}
      </EmptyNote>
    );
  }
  const rows = (
    <Stack gap={4}>
      {entries.map((entry) => (
        <WhatsNewRow
          key={entry.id}
          entry={entry}
          look={look}
          isNew={shownSince !== null && isNewWhatsNew(entry, shownSince)}
          beside={beside?.(entry)}
          anchor
        />
      ))}
    </Stack>
  );
  return card ? (
    <Paper withBorder radius="md" p="var(--graffiti-card-padding)" maw={720}>
      {rows}
    </Paper>
  ) : (
    rows
  );
}
