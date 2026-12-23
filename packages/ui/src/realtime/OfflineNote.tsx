import { connectionStatus, useConnectionStatus } from "@graffiti/client/realtime/status.ts";
import type { ConnectionStatusStore, ConnectionSummary } from "@graffiti/client/realtime/status.ts";
import { Button, Text } from "@mantine/core";
import { ArrowsClockwiseIcon, PlugsIcon, WifiSlashIcon } from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

import classes from "./OfflineNote.module.css";

/** A connection coming back quietly within this long never shows the note. */
export const RECONNECTING_NOTE_AFTER_MS = 3000;

/**
 * Which note the window shows about its connections, or `null` for none: offline and refused at
 * once, reconnecting only once it has lasted a few seconds.
 */
export function useConnectionNote(
  store: ConnectionStatusStore = connectionStatus,
): Exclude<ConnectionSummary, "connected"> | null {
  const { summary, since } = useConnectionStatus(store);
  // The `since` of the reconnect that has lasted long enough to mention.
  const [lasted, setLasted] = useState<number | null>(null);
  useEffect(() => {
    if (summary !== "reconnecting") {
      return;
    }
    const timer = setTimeout(() => setLasted(since), RECONNECTING_NOTE_AFTER_MS);
    return () => clearTimeout(timer);
  }, [summary, since]);
  if (summary === "connected" || (summary === "reconnecting" && lasted !== since)) {
    return null;
  }
  return summary;
}

const NOTES = {
  offline: {
    icon: WifiSlashIcon,
    text: "You’re offline. Live updates resume when you’re back online.",
  },
  reconnecting: { icon: ArrowsClockwiseIcon, text: "Reconnecting…" },
  refused: { icon: PlugsIcon, text: "Disconnected." },
} as const;

/**
 * A small note pinned to the bottom of the window while live updates aren't arriving: offline,
 * reconnecting, or turned away (with Reload, which signs in again). It takes the long-wait note's
 * place, which hides itself meanwhile. The shell's `AppFrame` draws it.
 */
export function OfflineNote({ store }: { store?: ConnectionStatusStore | undefined }) {
  const note = useConnectionNote(store);
  if (!note) {
    return null;
  }
  const { icon: Icon, text } = NOTES[note];
  return createPortal(
    <Text size="xs" c="dimmed" className={classes.note} role="status" data-note={note}>
      <Icon size={14} aria-hidden="true" />
      {text}
      {note === "refused" && (
        <Button size="compact-xs" variant="subtle" onClick={() => window.location.reload()}>
          Reload
        </Button>
      )}
    </Text>,
    document.body,
  );
}
