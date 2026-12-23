import { isNewWhatsNew } from "@graffiti/shared/whats-new/entries.ts";
import type { WhatsNewEntry } from "@graffiti/shared/whats-new/entries.ts";
import { Button } from "@mantine/core";
import { Link } from "@void/react";
import { fbs } from "fbtee";
import type { ReactElement } from "react";

import { HelpSection } from "../help/index.ts";
import { useWhatsNewSeen } from "./useWhatsNewSeen.ts";
import { WhatsNewRow } from "./WhatsNewRow.tsx";
import type { WhatsNewLook } from "./WhatsNewRow.tsx";

/** How many entries Help's home shows. */
const HELP_ENTRIES = 3;

/**
 * The top of Help's home: the newest entries, each with a dot while it's new, and View all, which
 * is the full list's page or what opens it in the panel. Showing it marks them seen (`onSeen`).
 * Nothing before the app's first entry.
 */
export function WhatsNewSection({
  entries,
  look,
  since,
  onSeen,
  all,
}: {
  entries: ReadonlyArray<WhatsNewEntry>;
  look: WhatsNewLook;
  /**
   * From `whatsNewSince`, or null while it loads: no dots and nothing marked seen. Dots follow the
   * value the list first showed with, so they stay until the next visit.
   */
  since: number | null;
  onSeen: (at: number) => void;
  all: string | (() => void);
}): ReactElement | null {
  const shownSince = useWhatsNewSeen(entries, since, onSeen);
  if (entries.length === 0) {
    return null;
  }
  const label = fbs("View all", "Link at the top right of What's new in Help, to every entry");
  return (
    <HelpSection
      label={fbs("What’s new", "Heading of the newest changes to the app, at the top of Help")}
      gap={2}
      action={
        typeof all === "string" ? (
          <Button component={Link} href={all} size="compact-xs" variant="subtle">
            {label}
          </Button>
        ) : (
          <Button size="compact-xs" variant="subtle" onClick={all}>
            {label}
          </Button>
        )
      }
    >
      {entries.slice(0, HELP_ENTRIES).map((entry) => (
        <WhatsNewRow
          key={entry.id}
          entry={entry}
          look={look}
          isNew={shownSince !== null && isNewWhatsNew(entry, shownSince)}
        />
      ))}
    </HelpSection>
  );
}
