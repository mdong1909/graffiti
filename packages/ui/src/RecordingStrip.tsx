import { SHOWN_LEVELS } from "@graffiti/client/audio/useDictation.ts";
import type { Dictation } from "@graffiti/client/audio/useDictation.ts";
import { ActionIcon, Button, Loader, Text } from "@mantine/core";
import { XIcon } from "@phosphor-icons/react";

import classes from "./RecordingStrip.module.css";

type RecordingStripProps = {
  dictation: Dictation;
  /** For a dialog that is only about recording, and has its own way out. */
  isLarge?: boolean;
};

/**
 * Takes the place of a field while someone speaks (`useDictation`): how long, how loud, and a way to throw it away,
 * then that it's being written down. When that fails it says why, and Try again sends the same recording.
 */
export const RecordingStrip = ({ dictation, isLarge = false }: RecordingStripProps) => {
  const { state, error, seconds, secondsLeft, levels, discard, retry } = dictation;
  const isRecording = state === "recording";

  return (
    <div className={classes.strip} data-large={isLarge || undefined}>
      {!isLarge && (
        <ActionIcon
          size={24}
          variant="subtle"
          color="gray"
          aria-label="Discard the recording"
          onClick={discard}
        >
          <XIcon size={14} />
        </ActionIcon>
      )}
      {isRecording && (
        <>
          <span className={classes.dot} />
          <Text size="sm" className={classes.time} role="timer" aria-label="Recorded">
            {formatSeconds(seconds)}
          </Text>
          <div className={classes.levels} aria-hidden>
            {Array.from({ length: SHOWN_LEVELS }, (_, bar) => (
              <span
                key={bar}
                style={{ height: `${(levels.at(bar - SHOWN_LEVELS) ?? 0) * 100}%` }}
              />
            ))}
          </div>
          {secondsLeft <= WARNED_SECONDS && (
            <Text size="xs" c="dimmed" className={classes.time}>
              {`${secondsLeft}s left`}
            </Text>
          )}
        </>
      )}
      {(state === "starting" || state === "writing") && (
        <>
          <Loader size={16} />
          <Text size="sm" c="dimmed" role="status">
            {state === "writing" ? "Writing it down…" : "Starting the microphone…"}
          </Text>
        </>
      )}
      {state === "failed" && (
        <>
          <Text size="sm" c="red" className={classes.message} role="alert">
            {error}
          </Text>
          <Button size="compact-sm" variant="default" onClick={retry}>
            Try again
          </Button>
        </>
      )}
    </div>
  );
};

const formatSeconds = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

const WARNED_SECONDS = 15;
